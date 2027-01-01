import { describe, expect, it } from "vitest";
import { detectImageExtension } from "./player.controller.js";

describe("avatar image content validation", () => {
  it("accepts supported image signatures and rejects spoofed or unsupported content", () => {
    expect(detectImageExtension(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))).toBe("png");
    expect(detectImageExtension(Buffer.from([0xff, 0xd8, 0xff, 0x00]))).toBe("jpg");
    expect(detectImageExtension(Buffer.from("RIFFxxxxWEBP", "ascii"))).toBe("webp");
    expect(detectImageExtension(Buffer.from("<svg/>", "utf8"))).toBeNull();
    expect(detectImageExtension(Buffer.from("not an image", "utf8"))).toBeNull();
  });
});
