import sharp from "sharp";

export const MAX_LOGO_BYTES = 512 * 1024;
const LOGO_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const LOGO_FORMATS = new Set(["png", "jpeg", "webp"]);

export async function parseGymLogo(value: FormDataEntryValue | null): Promise<
  { logoDataUrl: string } | { error: string }
> {
  if (!(value instanceof File) || value.size === 0) {
    return { error: "Choose a PNG, JPEG or WebP logo." };
  }
  if (value.size > MAX_LOGO_BYTES) {
    return { error: "Choose a logo smaller than 512 KB." };
  }
  if (!LOGO_TYPES.has(value.type)) {
    return { error: "Use a PNG, JPEG or WebP image." };
  }
  const buffer = Buffer.from(await value.arrayBuffer());
  let png: Buffer;
  try {
    const image = sharp(buffer, { limitInputPixels: 16_000_000, failOn: "warning" });
    const metadata = await image.metadata();
    if (!metadata.format || !LOGO_FORMATS.has(metadata.format) || (metadata.pages ?? 1) > 1) {
      return { error: "Use a still PNG, JPEG or WebP image." };
    }
    png = await image.rotate().resize(256, 256, { fit: "inside", withoutEnlargement: true }).png().toBuffer();
  } catch {
    // Only image decoding is caught: database and programming errors must surface.
    return { error: "That image couldn't be read. Choose another PNG, JPEG or WebP logo." };
  }
  return { logoDataUrl: `data:image/png;base64,${png.toString("base64")}` };
}
