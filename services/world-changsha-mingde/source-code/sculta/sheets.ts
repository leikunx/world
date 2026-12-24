// Produce browser derivatives of the approved presentation sheets. Source PNGs
// are kept unchanged and outside the web root, including the creator mark.
import { resolve } from "node:path";
import sharp from "sharp";
import index from "../../data/survey/seedream/index.json";

export async function sheet(id: string) {
  const spec = index.images.find((i) => i.id === id);
  if (!spec) throw Error("Unknown reference " + id);
  const bytes = await Bun.file(
    resolve(import.meta.dir, "../../data/survey/seedream", spec.file),
  ).bytes();
  if (new Bun.CryptoHasher("sha256").update(bytes).digest("hex") !== spec.sha256)
    throw Error("Review the new image and provenance for " + id);
  const out = await sharp(bytes)
    .webp({ quality: 90, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  if (out.info.width !== spec.pixels[0] || out.info.height !== spec.pixels[1])
    throw Error("Changed framing for " + id);
  return out.data;
}
if (import.meta.main)
  for (const { id } of index.images) {
    const bytes = await sheet(id);
    await Bun.write(resolve(import.meta.dir, "../frontend-web-ux/src/assets", id + ".webp"), bytes);
    console.log(id, bytes.length, "bytes");
  }
