import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./api-client";
import { useAuthStore } from "@/store/auth-store";

afterEach(() => vi.unstubAllGlobals());

describe("cookie API session recovery", () => {
  it("coalesces simultaneous refresh attempts and retries protected requests", async () => {
    const attempts = new Map<string, number>();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      attempts.set(path, (attempts.get(path) ?? 0) + 1);
      if (path.endsWith("/auth/refresh")) {
        await new Promise((resolve) => setTimeout(resolve, 5));
        return new Response(JSON.stringify({ success: true, data: {}, timestamp: "" }), {
          status: 200,
        });
      }
      if (attempts.get(path) === 1) {
        return new Response(JSON.stringify({ success: false, error: { message: "Expired" } }), {
          status: 401,
        });
      }
      expect(init?.credentials).toBe("include");
      return new Response(JSON.stringify({ success: true, data: path, timestamp: "" }), {
        status: 200,
      });

      it("clears the in-memory player when the server rejects refresh", async () => {
        useAuthStore.getState().setPlayer({
          id: "player-id",
          email: "player@example.com",
          username: "player",
          emailVerified: true,
          createdAt: new Date().toISOString(),
          profile: null,
        });
        vi.stubGlobal(
          "fetch",
          vi.fn(
            async () =>
              new Response(JSON.stringify({ success: false, error: { message: "Expired" } }), {
                status: 401,
              }),
          ),
        );
        await expect(apiRequest("/player/profile")).rejects.toThrow("Expired");
        expect(useAuthStore.getState().status).toBe("anonymous");
        expect(useAuthStore.getState().player).toBeNull();
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const [profile, settings] = await Promise.all([
      apiRequest<string>("/player/profile"),
      apiRequest<string>("/player/settings"),
    ]);
    expect(profile).toContain("/player/profile");
    expect(settings).toContain("/player/settings");
    expect(attempts.get("/api/v1/auth/refresh")).toBe(1);
  });
});
