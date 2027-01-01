import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";
import { z } from "zod";
import { resolveAccessTokenSecret } from "./access-token-secret.js";

loadDotenv({ path: resolve(process.cwd(), "../../.env") });
loadDotenv({ path: resolve(process.cwd(), ".env") });

const environmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  SERVER_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  GAME_CLIENT_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  API_BASE_URL: z.string().url().default("http://localhost:3000/api/v1"),
  ACCESS_TOKEN_SECRET: z.string().min(32).optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().email().default("noreply@example.com"),
  AVATAR_STORAGE_DIR: z.string().default("uploads/avatars"),
});

const parsedEnvironment = environmentSchema.safeParse(process.env);
if (!parsedEnvironment.success) {
  throw new Error(
    `Invalid server environment: ${parsedEnvironment.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")}`,
  );
}

const origins = parsedEnvironment.data.GAME_CLIENT_ORIGIN.split(",").map((origin) => origin.trim());
if (origins.some((origin) => origin === "*" || URL.canParse(origin) === false)) {
  throw new Error(
    "GAME_CLIENT_ORIGIN must be a comma-separated allowlist of valid origins; wildcards are not allowed",
  );
}
const accessTokenSecret = resolveAccessTokenSecret(
  parsedEnvironment.data.ACCESS_TOKEN_SECRET,
  parsedEnvironment.data.NODE_ENV,
);
if (parsedEnvironment.data.NODE_ENV === "production") {
  const { SMTP_HOST, SMTP_USER, SMTP_PASSWORD } = parsedEnvironment.data;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD) {
    throw new Error("SMTP_HOST, SMTP_USER and SMTP_PASSWORD are required in production");
  }
  if (
    origins.some((origin) => new URL(origin).protocol !== "https:") ||
    new URL(parsedEnvironment.data.API_BASE_URL).protocol !== "https:"
  ) {
    throw new Error("Production client and API URLs must use HTTPS");
  }
}

export const environment = {
  ...parsedEnvironment.data,
  ACCESS_TOKEN_SECRET: accessTokenSecret,
  corsOrigins: origins.map((origin) => new URL(origin).origin),
};
