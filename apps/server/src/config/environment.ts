import { resolve } from "node:path";
import { config as loadDotenv } from "dotenv";
import { z } from "zod";

loadDotenv({ path: resolve(process.cwd(), "../../.env") });

const environmentSchema = z.object({
  DATABASE_URL: z.string().url(),
  SERVER_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  GAME_CLIENT_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  API_BASE_URL: z.string().url().default("http://localhost:3000/api/v1"),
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

export const environment = {
  ...parsedEnvironment.data,
  corsOrigins: origins,
};
