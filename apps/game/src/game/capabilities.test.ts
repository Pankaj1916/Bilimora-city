import { afterEach, describe, expect, it, vi } from "vitest";
import { supportsWebGL } from "./capabilities";

describe("WebGL capability check", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns false when no browser document is available", () => {
    vi.stubGlobal("document", undefined);
    expect(supportsWebGL()).toBe(false);
  });

  it("returns true when a WebGL context can be created", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      {} as WebGL2RenderingContext,
    );
    expect(supportsWebGL()).toBe(true);
  });

  it("returns false when WebGL is unavailable", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(supportsWebGL()).toBe(false);
  });
});
