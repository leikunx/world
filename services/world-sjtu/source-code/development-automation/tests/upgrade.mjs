// Run the site's static rules in a disposable, loopback-only Nginx.
// Switch local trees while a real tab still holds the preceding entry.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { once } from "node:events";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  realpath,
  rename,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { get } from "node:http";
import { createServer } from "node:net";
import { spawn, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { action, settle, visit } from "../../frontend-web-ux/tests/site.mjs";

const service = fileURLToPath(new URL("../../../", import.meta.url));
const executable = process.env.NGINX_PATH || "nginx";
assert(
  process.env.SJTU_PREVIOUS_ROOT,
  "Set SJTU_PREVIOUS_ROOT to the previous local release replay",
);
const prior = await realpath(process.env.SJTU_PREVIOUS_ROOT);
const published = JSON.parse(await readFile(join(prior, "version.json"), "utf8"));
assert.equal(JSON.parse(await readFile(join(prior, "package.json"), "utf8")).name, "world-sjtu");
assert.match(published.commitId, /^[a-f0-9]{40}$/);
const old = join(prior, "dist/client");
const current = resolve(service, "dist/client");
const site = await readFile(
  resolve(service, "../../nginx-routing/nginx/sites-available/world-sjtu.leikunx.com"),
  "utf8",
);
const oldRoot = "/srv/world/releases/world-sjtu/" + published.commitId + "/dist/client";
assert(site.includes("set $sjtu_prior " + oldRoot + ";"), "Recheck the prior release pin");
const first = site.indexOf("server {");
const root = site.indexOf("    root /srv/world/services/world-sjtu/dist/client;");
const api = site.indexOf("    location ^~ /api/");
const entries = site.indexOf("    location = / { try_files");
assert(0 < first && first < root && root < api && api < entries);
const dir = await mkdtemp(join(tmpdir(), "sjtu-upgrade-"));
const link = join(dir, "current");
const scratch = join(dir, "prior");
let nginx, browser;
try {
  assert.match(dir, /^[\w./-]+$/);
  await mkdir(join(dir, "logs"));
  await symlink(old, scratch);
  await symlink(old, link);
  const probe = createServer();
  probe.listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  await new Promise((done) => probe.close(done));
  const base = "http://127.0.0.1:" + port;
  const paths = ["client_body", "proxy", "fastcgi", "uwsgi", "scgi"]
    .map((name) => name + "_temp_path " + name + ";")
    .join("\n");
  // No TLS key, public hostname, proxy target or production path is used.
  const rules = site
    .slice(root, api)
    .replace("/srv/world/services/world-sjtu/dist/client", link)
    .replace(oldRoot, scratch);
  const config = [
    "daemon off; worker_processes 1; pid nginx.pid; error_log stderr warn;",
    "events { worker_connections 128; } http { access_log off;",
    paths,
    "types { text/html html; image/webp webp; }",
    site.slice(0, first),
    "server { listen 127.0.0.1:" + port + ";",
    rules,
    site.slice(entries),
    "}",
  ].join("\n");
  assert(!/proxy_pass|\/srv\/world\/|listen (?!127\.0\.0\.1:)/.test(config));
  await writeFile(join(dir, "local.conf"), config);
  const args = ["-p", dir + "/", "-e", "stderr", "-c", "local.conf"];
  execFileSync(executable, [...args, "-t"], { cwd: dir, stdio: "inherit" });
  nginx = spawn(executable, args, { cwd: dir, stdio: "inherit" });
  await once(nginx, "spawn");
  const request = (url, encoding = "identity") =>
    new Promise((ok, fail) => {
      get(base + url, { headers: { "Accept-Encoding": encoding } }, (r) => {
        const parts = [];
        r.on("data", (chunk) => parts.push(chunk));
        r.on("error", fail);
        r.on("end", () =>
          ok({ status: r.statusCode, headers: r.headers, bytes: Buffer.concat(parts) }),
        );
      }).on("error", fail);
    });
  browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
  const page = await browser.newPage({ viewport: { width: 1060, height: 660 } });
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.url(), r.status()]);
  });
  page.on("requestfailed", (r) => errors.push([r.url(), r.failure()?.errorText]));
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  const body = (actor, skin) =>
    page.waitForSelector('body[data-actor="' + actor + '"][data-skin="' + skin + '"]');
  assert.equal(nginx.exitCode, null);
  assert.deepEqual((await request("/")).bytes, await readFile(join(old, "index.html")));
  await visit(page, base, "/");
  await settle(page);
  await body("changfeng", "霜刃");
  assert(!requests.some((url) => /\/(egret|directions|paths)-/.test(url)));
  await symlink(current, join(dir, "next"));
  await rename(join(dir, "next"), link);
  assert.deepEqual((await request("/")).bytes, await readFile(join(current, "index.html")));
  const names = new Set(await readdir(join(current, "assets")));
  const missing = (await readdir(join(old, "assets"))).filter((file) => !names.has(file));
  for (const file of missing) {
    const original = file.replace(/\.(br|gz)$/, "");
    const coding = file.endsWith(".br") ? "br" : file.endsWith(".gz") ? "gzip" : undefined;
    const { status, headers, bytes } = await request("/assets/" + original, coding);
    assert.equal(status, 200, file);
    assert.equal(headers["content-encoding"], coding, file);
    assert.match(headers["cache-control"], /immutable/);
    assert.deepEqual(bytes, await readFile(join(old, "assets", file)), file);
  }
  for (const path of ["/version.json", "/assets/missing-00000000.js", "/assets/no-such-file.glb"])
    assert.equal((await request(path)).status, 404, path);
  console.log(
    "Matched",
    missing.length,
    "previous assets including encoded variants",
    published.commitId,
  );
  await page.keyboard.press("h");
  await action(page, "白鹭机甲");
  await body("egret", "白鹭机甲");
  await action(page, "选择地点");
  await page.getByRole("searchbox").fill("主图");
  await page.getByRole("dialog").getByRole("button", { name: "主图书馆", exact: true }).click();
  await action(page, "导航");
  await page.waitForFunction(() => window.sjtuStats().route === "library");
  for (const group of ["egret", "directions", "paths"])
    assert(
      requests.some((path) => path.startsWith("/assets/" + group + "-")),
      group,
    );
  await page.keyboard.press("h");
  await action(page, "曜金");
  await body("changfeng", "曜金");
  await page.reload({ waitUntil: "commit" });
  await settle(page);
  await body("changfeng", "曜金");
  const entry = await page.locator("script[type=module][src]").first().getAttribute("src");
  assert(names.has(entry.split("/").pop()));
  assert.deepEqual(errors, []);
  console.log(
    "Open tab loaded the other suit and planned a route. Reload kept the selected finish.",
  );
} finally {
  await browser?.close();
  if (nginx?.pid && nginx.exitCode === null && !nginx.signalCode) {
    const done = once(nginx, "exit");
    nginx.kill("SIGQUIT");
    await done;
  }
  await rm(dir, { recursive: true, force: true });
}
