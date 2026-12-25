const { chromium } = require("playwright"),
  fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const dir = process.argv[2];
  if (!dir) throw Error("Supply local capture directory");
  fs.mkdirSync(dir, { recursive: true });
  const resume = process.env.XIANGAN_RESUME_SAME_BUILD === "1";
  const root = path.resolve(__dirname, "../../../dist/client");
  const hash = require("node:crypto").createHash("sha256");
  for (const name of fs.readdirSync(root, { recursive: true }).sort()) {
    const f = path.join(root, name);
    if (fs.statSync(f).isFile())
      hash.update(JSON.stringify([name, fs.statSync(f).size])).update(fs.readFileSync(f));
  }
  const direct = process.env.XIANGAN_DIRECT_GRID === "1";
  const split = process.env.XIANGAN_GRID_PARTS === "4";
  if (split) hash.update("quadrants-v1");
  const compact = process.env.XIANGAN_COMPACT_GRID === "1";
  if (compact) hash.update("compact-grid-v1");
  if (direct) hash.update("direct-sandbox-v1");
  const fingerprint = hash.digest("hex");
  const stamp = path.join(dir, "build.sha256");
  if (resume && fs.existsSync(stamp) && fs.readFileSync(stamp, "utf8") !== fingerprint)
    throw Error("Build changed. Use a fresh output directory.");
  const reuse = resume && fs.existsSync(stamp);
  if (!reuse && fs.readdirSync(dir).some((name) => /^\d+-\d+\.png$/.test(name)))
    throw Error("Use a fresh directory or resume a fingerprinted build.");
  fs.writeFileSync(stamp, fingerprint);
  // Decode existing PNGs in a short-lived process. Keep libvips and its
  // working buffers out of the browser's peak working set.
  const verified = new Set();
  if (reuse) {
    const { execFileSync } = require("node:child_process");
    const stdout = execFileSync(process.execPath, [path.join(__dirname, "check-grid-images.cjs"), dir],
      {encoding:"utf8", windowsHide:true});
    for (const name of JSON.parse(stdout)) verified.add(name);
  }
  const pending = [];
  for (let y = 251257; y < 251281; y += 4)
    for (let x = 435184; x < (y < 251277 ? 435216 : 435208); x += 4) {
      const file = path.join(dir, x + "-" + y + ".png");
      if (verified.has(path.basename(file))) continue;
      pending.push([x, y]);
    }
  console.log("Remaining batches", pending.length);
  if (!pending.length) return;
  // Capture the changed area first while retaining every batch.
  if (process.env.XIANGAN_FIRST_BATCH) {
    for (const key of process.env.XIANGAN_FIRST_BATCH.split(",").reverse()) {
      const first = pending.findIndex((pair) => pair.join("-") === key);
      if (first > 0) pending.unshift(...pending.splice(first, 1));
    }
  }
  const limit = Number(process.env.XIANGAN_BATCH_LIMIT ?? pending.length);
  if (!Number.isSafeInteger(limit) || limit < 1) throw Error("Invalid capture batch limit");
  if (limit < pending.length) {
    console.log("Partial capture. Resume the same build for full scoring.");
    pending.length = limit;
    process.exitCode = 2;
  }
  const b = await chromium.launch({
    channel: process.env.XIANGAN_HEADLESS_SHELL === "1" ? undefined : "msedge",
    args: [
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-component-update",
      "--enable-unsafe-swiftshader",
      "--use-angle=swiftshader",
      "--js-flags=--optimize-for-size --max-semi-space-size=2",
    ],
  });
  try {
    const p = await b.newPage({ viewport: compact ? { width: 480, height: 320 } : { width: 960, height: 640 } });
    const cdp = direct ? await p.context().newCDPSession(p) : null;
    p.on("pageerror", console.error);
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status());
    });
    await p.goto("http://127.0.0.1:3023/" + (direct
      ? "sky_view?mode=sandsandbox&audit=1&prefetch=0"
      : "?audit=1&view=first") + (split ? "&gridParts=4" : ""));
    await p.waitForSelector("body[data-ready]", { timeout: 120000 });
    console.log("Scene ready");
    await cdp?.send("HeapProfiler.collectGarbage");
    await p.waitForFunction(() => typeof window.captureGrid === "function");
    await p.waitForSelector(direct ? 'body[data-detail="ready"]' : 'body[data-camera="first"][data-detail="ready"]');
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    if (!direct) {
      await p.screenshot({ path: path.join(dir, "walk.png") });
      await p.click("#map");
    }
    await p.waitForSelector('body[data-scene="sandbox"]');
    console.log("Sandbox ready");
    if (cdp) await cdp.send("Memory.simulatePressureNotification", {level:"moderate"});
    await cdp?.send("HeapProfiler.collectGarbage");
    for (const [x, y] of pending) {
      const data = await p.evaluate(([x, y]) => window.captureGrid(x, y), [x, y]);
      fs.writeFileSync(
        path.join(dir, x + "-" + y + ".png"),
        Buffer.from(data.split(",")[1], "base64"),
      );
      console.log(x, y);
      await cdp?.send("HeapProfiler.collectGarbage");
    }
  } finally {
    await b.close();
  }
})();
