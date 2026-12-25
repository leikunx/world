import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { poolFit } from "./pool-camera.mjs";
const dir = process.argv[2];
const browser = await chromium.launch({
  channel: process.env.XIANGAN_HEADLESS_SHELL === "1" ? undefined : "msedge",
  args: [
    "--disable-extensions",
    "--disable-component-update",
    "--js-flags=--optimize-for-size --max-semi-space-size=1",
    "--enable-unsafe-swiftshader", "--disable-background-networking"],
});
let data;
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.addScriptTag({ path: join(dir, "review.js") });
  const eye = 2.24995;
  data = await page.evaluate(({ source, pose }) => window.PoolReview.review(source, pose), {
    source: readFileSync("models/pool-facade.glb").toString("base64"),
    pose: { eye, ...poolFit(eye) },
  });
  if (errors.length) throw Error(errors.join("\n"));
} finally {
  await browser.close();
}
const { default: sharp } = await import("sharp");
if (data.length !== 16) throw Error("Missing tiles");
for (const [index, tile] of data.entries()) {
  if (tile.left !== (index % 4) * 480 || tile.top !== Math.floor(index / 4) * 270)
    throw Error("Unexpected tile placement " + index);
  const info = await sharp(Buffer.from(tile.url.split(",")[1], "base64")).metadata();
  if (info.format !== "png" || info.width !== 480 || info.height !== 270)
    throw Error("Invalid tile dimensions or format " + index);
}
await sharp({ create: { width: 1920, height: 1080, channels: 3, background: "white" } })
  .composite(
    data.map(({ left, top, url }) => ({
      left,
      top,
      input: Buffer.from(url.split(",")[1], "base64"),
    })),
  )
  .toFile(join(dir, "isolated.png"));
