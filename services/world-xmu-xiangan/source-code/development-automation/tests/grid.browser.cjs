const { chromium } = require("@playwright/test"),
  fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const dir = process.argv[2];
  if (!dir) throw Error("Supply local capture directory");
  fs.mkdirSync(dir, { recursive: true });
  const gridOnly = process.argv.includes("--grid-only");
  const resume = process.argv.includes("--resume");
  const limit = Number(process.env.GRID_BATCH ?? 46);
  if (!Number.isInteger(limit) || limit < 1) throw Error("Invalid GRID_BATCH");
  const os = require("node:os");
  const ceiling = Number(process.env.GRID_MEMORY_PERCENT ?? 100);
  function checkMemory() {
    const used = 100 * (1 - os.freemem() / os.totalmem());
    if (used >= ceiling) throw Error("Pausing grid at " + used.toFixed(2) + "% memory");
  }
  checkMemory();
  let count = 0;
  const b = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
  });
  try {
    const p = await b.newPage({
      viewport: { width: gridOnly ? 320 : 960, height: gridOnly ? 240 : 640 },
    });
    p.on("pageerror", console.error);
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status());
    });
    const url = new URL("/campus?audit=1", process.env.XIANGAN_BASE_URL || "http://127.0.0.1:3023");
    if (url.hostname !== "127.0.0.1") throw Error("Grid review requires a local preview");
    await p.goto(url.href);
    await p.waitForFunction(() => typeof window.captureGrid === "function", null, {
      timeout: 120000,
    });
    await p.waitForSelector("body[data-ready]", { timeout: 120000 });
    if (!gridOnly) {
      await p.click("#start", { timeout: 120000 });
      await p.screenshot({ timeout: 120000, path: path.join(dir, "walk.png") });
      await p.click("#map", { timeout: 120000 });
    }
    for (let y = 251257; y < 251281; y += 4)
      for (let x = 435184; x < (y < 251277 ? 435216 : 435208); x += 4) {
        const file = path.join(dir, x + "-" + y + ".png");
        if (resume && fs.existsSync(file) && fs.statSync(file).size > 0) continue;
        checkMemory();
        const data = await p.evaluate(([x, y]) => window.captureGrid(x, y), [x, y]);
        fs.writeFileSync(file + ".tmp", Buffer.from(data.split(",")[1], "base64"));
        fs.renameSync(file + ".tmp", file);
        console.log(x, y);
        if (++count >= limit) return;
      }
  } finally {
    await b.close();
  }
})();
