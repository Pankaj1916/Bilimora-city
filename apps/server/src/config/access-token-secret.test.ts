import { describe, expect, it } from "vitest";
import { resolveAccessTokenSecret } from "./access-token-secret.js";

describe("resolveAccessTokenSecret", () => {
  it("generates process-local secret material for development and tests", () => {
    const first = resolveAccessTokenSecret(undefined, "development");
    const second = resolveAccessTokenSecret(undefined, "test");

    expect(first).toHaveLength(43);
    expect(second).toHaveLength(43);
    expect(first).not.toBe(second);
  });

  it("requires a configured secret in production", () => {
    expect(() => resolveAccessTokenSecret(undefined, "production")).toThrow(
      "ACCESS_TOKEN_SECRET is required in production",
    );
  });

  it("rejects known placeholder values in every environment", () => {
    for (const nodeEnvironment of ["development", "test", "production"] as const) {
      expect(() =>
        resolveAccessTokenSecret(
          "replace_with_random_secret_at_least_32_characters",
          nodeEnvironment,
        ),
      ).toThrow("ACCESS_TOKEN_SECRET must be replaced with a secure value");
    }
  });

  it("keeps explicitly configured secrets", () => {
    const configuredSecret = "x".repeat(32);

    expect(resolveAccessTokenSecret(configuredSecret, "development")).toBe(configuredSecret);
  });
});
