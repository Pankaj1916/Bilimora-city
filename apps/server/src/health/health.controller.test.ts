import { describe, expect, it } from "vitest";
import { HealthController } from "./health.controller.js";

describe("HealthController", () => {
  it("returns the service health contract with a valid timestamp", () => {
    const response = new HealthController().getHealth();
    expect(response.success).toBe(true);
    expect(response.data?.status).toBe("ok");
    expect(response.data?.applicationName).toBe("Virtual Bilimora API");
    expect(Number.isNaN(Date.parse(response.data?.timestamp ?? ""))).toBe(false);
    expect(response.timestamp).toBe(response.data?.timestamp);
  });
});
