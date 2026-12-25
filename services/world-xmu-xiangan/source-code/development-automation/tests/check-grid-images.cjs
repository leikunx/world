const sharp = require("sharp");
const fs = require("node:fs");
const path = require("node:path");
sharp.cache(false);
sharp.concurrency(1);
(async () => {
  const dir = process.argv[2], valid = [];
  for (const name of fs.readdirSync(dir)) {
    if (!/^\d+-\d+\.png$/.test(name)) continue;
    try {
      const image = sharp(path.join(dir, name), {failOn:"warning",limitInputPixels:1024*1024});
      const metadata = await image.metadata();
      if (metadata.format !== "png" || metadata.width !== 1024 || metadata.height !== 1024) continue;
      await image.raw().toBuffer();
      valid.push(name);
    } catch {
      console.warn("Recapturing damaged batch", name);
    }
  }
  process.stdout.write(JSON.stringify(valid));
})();
