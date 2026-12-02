import { describe, expect, it } from "vitest";
import sharp from "sharp";
import { MAX_LOGO_BYTES, parseGymLogo } from "./logo";

describe("gym logo validation", () => {
  it.each(["png", "jpeg", "webp"] as const)("normalizes a %s to a small PNG", async (format) => {
    const bytes = await sharp({
      create: { width: 800, height: 400, channels: 3, background: "navy" },
    }).toFormat(format).toBuffer();
    const result = await parseGymLogo(new File([new Uint8Array(bytes)], `logo.${format}`, { type: `image/${format}` }));
    expect(result).toHaveProperty("logoDataUrl");
    if (!("logoDataUrl" in result)) throw new Error("Expected a logo");
    const image = await sharp(Buffer.from(result.logoDataUrl.split(",")[1], "base64")).metadata();
    expect(image).toMatchObject({ format: "png", width: 256, height: 128 });
    expect(image.exif).toBeUndefined();
  });

  it("rejects missing and oversized files", async () => {
    for (const value of [null, "https://example.test/logo.png", new File([], "empty.png")]) {
      expect(await parseGymLogo(value)).toHaveProperty("error");
    }
    const large = new File([new Uint8Array(MAX_LOGO_BYTES + 1)], "large.png", { type: "image/png" });
    expect(await parseGymLogo(large)).toEqual({ error: "Choose a logo smaller than 512 KB." });
  });

  it("rejects SVGs, including SVGs disguised as PNGs, and corrupt images", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>';
    for (const [body, type] of [[svg, "image/svg+xml"], [svg, "image/png"], ["not an image", "image/png"]]) {
      expect(await parseGymLogo(new File([body], "logo.png", { type }))).toHaveProperty("error");
    }
  });

  it("rejects images with excessive decoded dimensions", async () => {
    const bytes = await sharp({
      create: { width: 4001, height: 4000, channels: 3, background: "navy" },
    }).png().toBuffer();
    expect(bytes.length).toBeLessThan(MAX_LOGO_BYTES);
    expect(await parseGymLogo(new File([new Uint8Array(bytes)], "logo.png", { type: "image/png" }))).toHaveProperty("error");
  });

  it("rejects animated WebP files", async () => {
    const frames = await Promise.all(["navy", "teal"].map((background) => sharp({
      create: { width: 10, height: 10, channels: 3, background },
    }).png().toBuffer()));
    const bytes = await sharp(frames, { join: { animated: true } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
    expect((await sharp(bytes).metadata()).pages).toBe(2);
    expect(await parseGymLogo(new File([new Uint8Array(bytes)], "logo.webp", { type: "image/webp" }))).toHaveProperty("error");
  });
});
