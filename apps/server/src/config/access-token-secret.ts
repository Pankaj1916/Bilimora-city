import { randomBytes } from "node:crypto";

type NodeEnvironment = "development" | "test" | "production";

export function resolveAccessTokenSecret(
  configuredSecret: string | undefined,
  nodeEnvironment: NodeEnvironment,
): string {
  if (configuredSecret && /^(development-only-|replace_with_)/i.test(configuredSecret)) {
    throw new Error("ACCESS_TOKEN_SECRET must be replaced with a secure value");
  }
  if (configuredSecret) return configuredSecret;
  if (nodeEnvironment === "production") {
    throw new Error("ACCESS_TOKEN_SECRET is required in production");
  }
  return randomBytes(32).toString("base64url");
}
