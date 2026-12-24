import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { cityContents, cityPackageOptions } from "../package-city";
import { buildPlan, root } from "../inventory";
import { xianganPreview } from "../package-release";
import { writeArchive } from "../release-archive";

const revision = "a".repeat(40);
const scratch: string[] = [];
afterEach(() => {
  for (const path of scratch.splice(0)) rmSync(path, { recursive: true, force: true });
});

test("coordinated builds stay full and a baseline requires exactly one explicit service", () => {
  const dir = mkdtempSync(join(tmpdir(), "city-options-"));
  scratch.push(dir);
  const name = "world-suzhou";
  const other = "world-changsha";
  const flag = "--previous-service";
  const plan = (...args: string[]) => cityPackageOptions([revision, dir, ...args]);
  expect(plan(name, other).cities).toEqual([name, other]);
  expect(plan(name, other).previousRoot).toBeUndefined();
  for (const args of [
    [flag, dir],
    [name, other, flag, dir],
    [name, flag],
    [name, flag, ""],
    [name, flag, dir, other],
    [name, flag, dir, flag, dir],
    [name, name],
    ["world-xmu", flag, dir],
  ])
    expect(() => plan(...args)).toThrow(/Usage/);

  const service = join(dir, "services", name);
  const assets = join(service, "dist/client/assets");
  mkdirSync(assets, { recursive: true });
  writeFileSync(join(service, "package.json"), JSON.stringify({ name }));
  expect(plan(name, flag, service).previousRoot).toBe(realpathSync(service));
  expect(() => plan(other, flag, service)).toThrow(/Wrong previous service/);
  expect(() => plan(name, flag, assets)).toThrow();
  const linked = join(dir, "linked");
  symlinkSync(service, linked, "junction");
  expect(() => plan(name, flag, linked)).toThrow(/previous service directory/);
  rmSync(assets, { recursive: true });
  expect(() => plan(name, flag, service)).toThrow();
  symlinkSync(dir, assets, "junction");
  expect(() => plan(name, flag, service)).toThrow(/previous service assets/);
});

async function checkDelta(dir: string, name: Parameters<typeof cityContents>[1]) {
  const previous = join(dir, "old", "services", name);
  const service = join(dir, "services", name);
  const assets = join(previous, "dist/client/assets");
  mkdirSync(assets, { recursive: true });
  cpSync(join(service, "package.json"), join(previous, "package.json"));
  cpSync(join(service, "dist/client/assets"), assets, { recursive: true });
  const files = cityContents(dir, name, revision, 1_800_000_000);
  const prefix = "release/dist/client/assets/";
  const entry = [...files.keys()].find((key) => key.endsWith(".js"))!;
  const script = join(assets, entry.slice(prefix.length));
  // A changed or missing representation must be sent independently of its siblings.
  writeFileSync(script, Buffer.alloc(files.get(entry)!().length));
  unlinkSync(script + ".br");
  const { cities, previousRoot, output } = cityPackageOptions([
    revision,
    join(dir, "delta"),
    name,
    "--previous-service",
    previous,
  ]);
  const delta = await writeArchive(
    files,
    1_800_000_000,
    output,
    revision,
    previousRoot,
    cities[0]!,
  );
  const packed = await new Bun.Archive(readFileSync(delta.archive)).files();
  const reused = [...files.keys()]
    .filter((key) => key.startsWith(prefix) && key !== entry && key !== entry + ".br")
    .sort();
  expect(reused).toContain(entry + ".gz");
  expect(await packed.get("REUSE")!.text()).toBe(reused.join("\n") + "\n");
  for (const [key, data] of files) {
    if (reused.includes(key)) expect(packed.has(key)).toBeFalse();
    else expect(data().equals(Buffer.from(await packed.get(key)!.arrayBuffer()))).toBeTrue();
  }
  const sums = await packed.get("SHA256SUMS")!.text();
  for (const key of reused)
    expect(sums).toContain(
      createHash("sha256").update(files.get(key)!()).digest("hex") + "  " + key + "\n",
    );
}

for (const [name, port] of [
  ["world-suzhou", 3032],
  ["world-changsha", 3030],
] as const) {
  const host = name + ".leikunx.com";
  const origin = "https://" + host + "/";
  const folder = "services/" + name;
  const client = folder + "/dist/client/";
  const api = folder + "/source-code/backend-service/index.ts";
  test(
    name + " maps the game, atlas and model viewer to static files and only its API to Bun",
    () => {
      const [route] = buildPlan(name);
      expect(route).toMatchObject({
        hostname: host,
        mode: "api",
        port,
        health: "/api/health",
        data: "/var/lib/" + name,
        unit: name + ".service",
        staticRoot: "/srv/world/services/" + name + "/dist/client",
      });
      const site = readFileSync(join(root, "nginx-routing/nginx/sites-available/", host), "utf8");
      expect(site).toContain("root " + route!.staticRoot + ";");
      expect(site).toContain("location = /map { try_files /index.html =404; }");
      expect(site).toContain("location = /sky-view { try_files /white.html =404; }");
      expect(site).toContain("location = /sky-view/ { return 308 /sky-view$is_args$args; }");
      expect(site).toContain("location = /white.html { try_files $uri =404; }");
      expect(site).toContain("location ^~ /api/");
      expect(site.match(/proxy_pass /g)).toHaveLength(2);
      expect(site).toContain("location / { return 404; }");
      expect(site).toContain("gzip off;");
      expect(site).toContain("max-age=31536000, immutable");
      expect(site).not.toContain("mingde");
    },
  );

  test(name + " keeps both entry points, lazy modules and verified model pieces only", async () => {
    const dir = mkdtempSync(join(tmpdir(), "city-archive-"));
    scratch.push(dir);
    function put(path: string, data: Buffer | string) {
      const full = join(dir, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, data);
    }
    function compress(path: string, data: string) {
      put(path, data);
      put(path + ".br", brotliCompressSync(data));
      put(path + ".gz", gzipSync(data));
    }
    for (const file of [
      "nginx-routing/production.json",
      "nginx-routing/nginx/sites-available/" + host,
      "nginx-routing/systemd/" + name + ".service",
      "deployment/scripts/reload-city.sh",
      "deployment/scripts/activate-zhangzhou.sh",
    ])
      put(file, readFileSync(join(root, file)));
    put(folder + "/package.json", JSON.stringify({ name }));
    put(folder + "/.env", "private");
    put(folder + "/not-code/runtime/game.sqlite", "private");
    put(api, 'import { resolve } from "node:path";');
    put(
      client + "index.html",
      '<link rel="canonical" href="' +
        origin +
        '"><script src="/assets/main-12345678.js"></script>',
    );
    const skyPage = `<link rel="canonical" href="${origin}sky-view"><script src="/assets/white-ABCDEFGH.js"></script>`;
    const sitemap = `<loc>${origin}</loc><loc>${origin}sky-view</loc>`;
    put(client + "white.html", skyPage);
    put(client + "robots.txt", origin + "sitemap.xml");
    put(client + "sitemap.xml", sitemap);
    put(client + "favicon.svg", "<svg/>");
    const part =
      "assets/pavilion-" + createHash("sha256").update(name).digest("hex").slice(0, 8) + ".glb";
    compress(client + "assets/main-12345678.js", 'import("./map-ABCDabcd.js")');
    compress(client + "assets/map-ABCDabcd.js", "export {}");
    compress(client + "assets/white-ABCDEFGH.js", 'export default "/' + part + '"');
    compress(client + part, name);
    const collect = () => cityContents(dir, name, revision, 1800000000);
    const files = collect();
    await checkDelta(dir, name);
    expect(files.size).toBe(24);
    expect(files.has("deploy/activate-" + name + ".sh")).toBe(true);
    expect(files.has("deploy/" + host)).toBe(true);
    expect([...files.keys()].some((file) => /sqlite|\.env|node_modules/.test(file))).toBe(false);
    put(client + "leak.json", "forbidden");
    expect(collect).toThrow(/Unexpected or unreferenced/);
    unlinkSync(join(dir, client + "leak.json"));
    put(client + part + ".gz", gzipSync("changed"));
    expect(collect).toThrow(/encoding/);
    compress(client + part, "changed");
    expect(collect).toThrow(/digest/);
    compress(client + part, name);
    put(client + "favicon.svg", Buffer.alloc(100_000));
    expect(collect).toThrow(/size limit/);
    put(client + "favicon.svg", "<svg/>");
    put(client + "white.html", skyPage.replace("sky-view", "white.html"));
    expect(collect).toThrow(/origin/);
    put(client + "white.html", skyPage);
    put(client + "sitemap.xml", `<loc>${origin}</loc>`);
    expect(collect).toThrow(/origin/);
    put(client + "sitemap.xml", "https://other.example/");
    expect(collect).toThrow(/origin/);
    put(client + "sitemap.xml", sitemap);
    put(api, 'import "./test";');
    expect(collect).toThrow(/API dependency/);
    put("nginx-routing/production.json", '{"services":{}}');
    expect(collect).toThrow(/inventory/);
  });
}

for (const name of ["world-xmu-malaysia", "world-xmu-xiangan", "world-suzhou-nju", "world-sjtu", "xmu-xiangan"] as const)
  test(name + " validates its entries, ordered parts, previews and WebP", async () => {
    const sjtu = name === "world-sjtu";
    const nju = name === "world-suzhou-nju";
    const independent = name === "xmu-xiangan";
    const single = independent || nju || sjtu || name === "world-xmu-xiangan";
    const host = name + ".leikunx.com";
    const origin = "https://" + host + "/";
    const dir = mkdtempSync(join(tmpdir(), name + "-archive-"));
    scratch.push(dir);
    function put(path: string, data: string | Buffer) {
      const full = join(dir, path);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, data);
    }
    const folder = "services/" + name + "/";
    const client = folder + "dist/client/";
    function asset(path: string, data: string) {
      put(client + path, data);
      if (!path.endsWith(".webp") && !((nju || sjtu || independent) && /\.(bin|glb)$/.test(path))) {
        put(client + path + ".br", brotliCompressSync(data));
        put(client + path + ".gz", gzipSync(data));
      }
    }
    for (const path of [
      "nginx-routing/production.json",
      "nginx-routing/nginx/sites-available/" + host,
      "nginx-routing/systemd/" + name + ".service",
      "deployment/scripts/reload-city.sh",
      "deployment/scripts/activate-zhangzhou.sh",
      folder + "package.json",
      folder + "source-code/backend-service/index.ts",
    ])
      put(path, readFileSync(join(root, path)));
    const pages = single
      ? { index: "" }
      : { index: "", whitebox: "sky-view", sandbox: "sky-view?mode=sandbox" };
    for (const [key, path] of Object.entries(pages))
      put(
        client + key + ".html",
        `<link rel="canonical" href="${origin}${path}"><script src="/assets/main-abcdABCD.js"></script>`,
      );
    put(
      client + "sitemap.xml",
      (sjtu || independent ? ["", "sky-view", "sky-view?mode=sandbox"] : single ? ["", "sky_view", nju ? "sky_view?mode=sandbox" : "sky_view?mode=sandsandbox"] : Object.values(pages))
        .map((path) => `<loc>${origin}${path}</loc>`)
        .join(""),
    );
    put(client + "robots.txt", origin + "sitemap.xml");
    put(client + "favicon.svg", "<svg/>");
    asset("assets/main-abcdABCD.js", "export {}");
    const digest = (value: string) => createHash("sha256").update(value).digest("base64url");
    const sources = (
      independent
        ? ["campus.glb", "bench.glb", "Dewang-v4-white.glb", "Kunluan-white.glb", "campus.js", "palm.webp", "palm.webp"]
        : sjtu
        ? [
            "overview.bin", "gate.bin", "egret.glb", "lanyu.glb", "changfeng.glb",
            "places.bin", "radar.webp", "planting.bin", "canopy.bin", "light.bin",
            "gallery.bin", "paths.bin", "walkways.bin", "guides.bin", "floor-33.bin", "area-33.bin",
            "palm.webp", "palm.webp",
          ]
        : nju
        ? ["campus.bin", "silhouette.bin", "egret.glb", "lanyu.glb", "land.bin", "radar.webp", "tour-walk.bin", "tour-flight.bin", "paths.bin", "palm.webp", "palm.webp"]
        : single
        ? ["campus.glb", "bench.glb", "egret.glb", "lanyu.glb", "palm.webp", "palm.webp"]
        : [
            "architecture.glb",
            "casting.glb",
            "cladding.bin",
            "planting.bin",
            "parcels.bin",
            "palm.webp",
            "palm.webp",
          ]
    );
    const manifest = sources.map((source, i) => {
      const preview = i === sources.length - 1;
      const parts = i === 0 ? ["part-a", "part-b"] : [source + i];
      const urls = parts.map((data, j) => {
        const path =
          "assets/resource-" +
          i +
          "-" +
          j +
          "-" +
          digest(data).slice(0, 8) +
          (source.endsWith(".webp") ? ".webp" : ".bin");
        asset(path, data);
        return path;
      });
      return { name: source, preview, hash: digest(parts.join("")), urls };
    });
    function collect() {
      put(folder + "dist/resources.json", JSON.stringify(manifest));
      return cityContents(dir, name, revision, 1800000000);
    }
    const result = collect();
    await checkDelta(dir, name);
    expect(result.has("deploy/activate-" + name + ".sh")).toBe(true);
    put(folder + ".env", "private");
    put(folder + "models/campus.blend", "private model");
    expect([...collect().keys()].some((k) => /\.env|\.blend|node_modules/.test(k))).toBe(false);
    expect(result.has("release/dist/resources.json")).toBe(false);
    expect(result.has("release/dist/client/sandbox.html")).toBe(!single);
    if (single) {
      manifest[2]!.preview = true;
      expect(collect).toThrow(independent ? /Missing resource: Dewang-v4-white.glb/ : /Missing resource: egret.glb/);
      manifest[2]!.preview = false;
      if (independent) collect();
    }
    if (independent) {
      const { files, sha256 } = await xianganPreview(dir);
      expect(JSON.parse(files.get("release/version.json")!().toString())).toEqual({ preview: true, sha256 });
      expect([...files.keys()].sort()).toEqual([...result.keys()].sort());
      const preview = await writeArchive(files, 0, join(dir, "preview"), sha256.slice(0, 40), undefined, "xmu-xiangan-preview");
      expect(preview.archive.endsWith("xmu-xiangan-preview-" + sha256.slice(0, 40) + ".tar.gz")).toBe(true);
      asset("assets/main-abcdABCD.js", "export const changed = true");
      expect((await xianganPreview(dir)).sha256).not.toBe(sha256);
      put(client + "stale.js", "old");
      await expect(xianganPreview(dir)).rejects.toThrow(/Unexpected or unreferenced/);
      unlinkSync(join(dir, client + "stale.js"));
    }
    if (sjtu) {
      const mech = manifest.find(({ name }) => name === "changfeng.glb")!;
      mech.preview = true;
      expect(collect).toThrow(/Missing resource: changfeng.glb/);
      mech.preview = false;
    }
    manifest[0]!.urls.reverse();
    expect(collect).toThrow(/Resource mismatch/);
    manifest[0]!.urls.reverse();
    unlinkSync(join(dir, client + manifest.at(-1)!.urls[0]!));
    expect(collect).toThrow(/Missing part/);
    asset(manifest.at(-1)!.urls[0]!, "palm.webp" + (sources.length - 1));
    put(client + "sandbox.html", '<link rel="canonical" href="' + origin + 'sky-view">');
    expect(collect).toThrow();
  });

test("UJS verifies the game entry and rejects unrelated dashboard files", () => {
  const dir = mkdtempSync(join(tmpdir(), "ujs-archive-"));
  scratch.push(dir);
  const name = "world-ujs";
  const service = join(dir, "services", name);
  const out = join(service, "dist/client");
  const client = "source-code/frontend-web-ux";
  for (const file of [
    "nginx-routing/production.json",
    "nginx-routing/nginx/sites-available/world-ujs.leikunx.com",
    "nginx-routing/systemd/world-ujs.service",
    "deployment/scripts/activate-zhangzhou.sh",
    "deployment/scripts/reload-city.sh",
    ...["package.json", "source-code/backend-service/index.ts", client + "/index.html",
        client + "/campus.webp"].map((file) => "services/" + name + "/" + file),
  ]) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    cpSync(join(root, file), join(dir, file));
  }
  const photo = readFileSync(join(service, client, "campus.webp"));
  const image = "campus-" + createHash("sha256").update(photo).digest("hex").slice(0, 8) + ".webp";
  mkdirSync(join(out, "assets"), { recursive: true });
  function asset(prefix:string,ext:string,data:string){
    const file=prefix+"-"+createHash("sha256").update(data).digest("hex").slice(0,8)+"."+ext;
    writeFileSync(join(out,"assets",file),data);
    return file;
  }
  const engine=asset("engine","bin","test");
  const script=asset("world","js",JSON.stringify([engine]));
  const atlas=asset("atlas","bin","{}");
  const html = readFileSync(join(service, client, "index.html"), "utf8").replaceAll("@image", image).replace("@script",script).replace("@config",atlas);
  writeFileSync(join(out, "index.html"), html);
  writeFileSync(join(out, "assets", image), photo);
  const collect = () => cityContents(dir, name, revision, 1800000000);
  expect(collect().get("release/dist/client/assets/" + image)!()).toEqual(photo);
  writeFileSync(join(out, "survey.html"), "unapproved");
  expect(collect).toThrow(/UJS/);
  unlinkSync(join(out, "survey.html"));
  writeFileSync(join(out, "assets", image), "changed");
  expect(collect).toThrow(/UJS/);
});
