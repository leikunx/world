import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { mingdeContents } from "../package-mingde";
import { writeArchive } from "../release-archive";

const revision = "7".repeat(40);
const epoch = 1_800_000_000;
const name = "world-changsha-mingde";
const host = name + ".leikunx.com";
const service = "services/" + name;
const api = service + "/source-code/backend-service/index.ts";
const client = service + "/dist/client/";
const index = client + "assets/main-abcdefgh.js";
const temporary: string[] = [];

afterEach(() => {
  for (const folder of temporary.splice(0)) rmSync(folder, { recursive: true, force: true });
});

function fixture() {
  const folder = mkdtempSync(join(tmpdir(), "package-mingde-"));
  temporary.push(folder);
  function put(file: string, data: string | Buffer) {
    const path = join(folder, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  }
  function packed(file: string, data: string | Buffer) {
    put(file, data);
    put(file + ".gz", gzipSync(data));
    put(file + ".br", brotliCompressSync(data));
  }
  for (const file of [
    "nginx-routing/production.json",
    "nginx-routing/systemd/" + name + ".service",
    "nginx-routing/nginx/sites-available/" + host,
    "deployment/scripts/activate-mingde.sh",
    "deployment/scripts/reload-mingde.sh",
  ])
    put(file, readFileSync(join(import.meta.dir, "../../..", file)));
  put(service + "/package.json", JSON.stringify({ name }));
  put(api, 'import { resolve } from "node:path";');
  put(service + "/not-code/runtime/session.sqlite", "private");
  put(service + "/.env", "private");
  const origin = "https://" + host + "/";
  put(
    client + "index.html",
    '<link rel="canonical" href="' +
      origin +
      '"><script src="/assets/main-abcdefgh.js"></script><!-- three.js authors, Vite contributors, Arjun Barrett -->',
  );
  const notices = "<!-- three.js authors, Vite contributors, Arjun Barrett -->";
  put(client + "white.html", '<script src="/assets/white-22334455.js"></script>' + notices);
  packed(client + "assets/white-22334455.js", "export const white = true");
  put(client + "map-data.json", '{"coordinates":{},"projected":{},"district":{}}');
  for (const source of ["grounds", "osm-ways", "district"])
    put(service + "/data/survey/" + source + ".json", "{}");
  put(client + "favicon.svg", "<svg/>");
  put(client + "robots.txt", "Sitemap: " + origin + "sitemap.xml");
  put(client + "sitemap.xml", "<loc>" + origin + "</loc><loc>" + origin + "sky-view</loc>");
  packed(index, 'import("./atlas-12345678.js")');
  packed(client + "assets/atlas-12345678.js", "export {}");
  const records = [
    "architecture.glb",
    "mingde.glb",
    "sports.glb",
    "lakeside.glb",
    "gallery-cast.glb",
    "changfeng.glb",
    "egret.glb",
    "lanyu.glb",
    "egret-lite.glb",
    "lanyu-lite.glb",
    ...["gate", "clock", "gym", "library"].flatMap((name) => [
      name + ".webp",
      "ortho-" + name + ".webp",
    ]),
  ].map((source) => {
    const mech = source === "changfeng.glb";
    const cast = source === "gallery-cast.glb";
    const raw = mech ? Buffer.alloc(1_959_000) : cast ? Buffer.alloc(288_012) : Buffer.from(source);
    if (mech || cast) {
      const json = JSON.stringify({ asset: { version: "2.0" }, meshes: [] });
      raw.write("glTF");
      raw.writeUInt32LE(2, 4);
      raw.writeUInt32LE(raw.length, 8);
      raw.writeUInt32LE(json.length, 12);
      raw.write("JSON" + json, 16);
    }
    if (cast) {
      raw.fill(1, 96_000, 192_000);
      raw.fill(2, 192_000, 288_000);
    }
    const bytes = mech ? Buffer.from(Bun.zstdCompressSync(raw)) : raw;
    const sha256 = createHash("sha256").update(raw).digest("base64url");
    const files: string[] = [];
    for (let i = 0; i < bytes.length; i += 96_000) {
      const part = bytes.subarray(i, i + 96_000);
      const tag = createHash("sha256").update(part).digest("base64url").slice(0, 8);
      const stem = source.split(".")[0] + (cast ? "-" + files.length : "");
      const file = "assets/" + stem + "-" + tag + ".bin";
      packed(client + file, part);
      files.push(file);
    }
    if (cast) {
      const page = readFileSync(join(folder, client + "index.html"), "utf8");
      put(
        client + "index.html",
        page + "<script>const photos = " + JSON.stringify({ cast: files }) + ";</script>",
      );
    }
    put(service + "/source-code/frontend-web-ux/src/assets/" + source, raw);
    return { source, files, sha256, length: raw.length };
  });
  put(service + "/dist/parts.json", JSON.stringify(records));
  return { folder, put, packed, collect: () => mingdeContents(folder, revision, epoch) };
}

test("Mingde release contains only its game, API and activation controls, supports delta archives", async () => {
  const { folder, collect } = fixture();
  const entries = collect();
  // 17 single parts and four pieces of the gallery GLB, each with two sidecars.
  expect(entries.size).toBe(22 + (17 + 4) * 3);
  expect([...entries.keys()].filter((f) => f.includes("/gallery-cast-"))).toHaveLength(12);
  for (const suit of ["egret", "lanyu"])
    expect([...entries.keys()].filter((path) => path.includes("/" + suit + "-lite-"))).toHaveLength(
      3,
    );
  expect(
    [...entries.keys()].some((file) => /\.env|sqlite|parts\.json|node_modules/.test(file)),
  ).toBe(false);
  expect(JSON.parse(entries.get("release/version.json")!().toString()).commitId).toBe(revision);
  expect(JSON.parse(entries.get("release/version.json")!().toString()).githubLink).toBe("");
  const full = await writeArchive(entries, epoch, join(folder, "full"), revision, undefined, name);
  const again = await writeArchive(
    collect(),
    epoch,
    join(folder, "again"),
    revision,
    undefined,
    name,
  );
  expect(full.sha256).toBe(again.sha256);
  expect(basename(full.archive)).toBe(name + "-" + revision + ".tar.gz");
  const delta = await writeArchive(
    entries,
    epoch,
    join(folder, "delta"),
    revision,
    join(folder, service),
    name,
  );
  expect(readFileSync(delta.archive).length).toBeLessThan(readFileSync(full.archive).length);
});

test("Mingde verifies the ordered gallery pack against the page and the Blender export", () => {
  const { folder, put, collect, packed } = fixture();
  const manifest = service + "/dist/parts.json";
  const records = JSON.parse(readFileSync(join(folder, manifest), "utf8"));
  const entry = records.find((row: { source: string }) => row.source === "gallery-cast.glb");
  const [first, second, third, last] = entry.files;
  const page = readFileSync(join(folder, client + "index.html"), "utf8");
  put(client + "index.html", page.replace(second, third));
  expect(collect).toThrow(/gallery part order/);
  put(client + "index.html", page);
  for (const files of [
    [first, third, second, last],
    [first, second, last],
    [first, second, second, last],
  ]) {
    put(
      manifest,
      JSON.stringify(records.map((row: unknown) => (row === entry ? { ...entry, files } : row))),
    );
    expect(collect).toThrow(/gallery part order|duplicate part/);
  }
  put(manifest, JSON.stringify(records));
  const original = service + "/source-code/frontend-web-ux/src/assets/gallery-cast.glb";
  const raw = readFileSync(join(folder, original));
  raw[100_000] ^= 1;
  put(original, raw);
  expect(collect).toThrow("Resource mismatch: gallery-cast.glb");
  packed(client + second, raw.subarray(96_000, 192_000));
  expect(collect).toThrow(/Invalid resource part/);
});

test("Mingde rejects private files, linked API, stale modules, sidecars, origin and inventory", () => {
  const { folder, collect, put, packed } = fixture();
  const remove = (file: string) => unlinkSync(join(folder, file));
  put(client + "player.sqlite", "save");
  expect(collect).toThrow(/Unexpected client file/);
  remove(client + "player.sqlite");
  const stray = client + "assets/stray-ABCDEFGH.js";
  packed(stray, "export {}");
  expect(collect).toThrow(/Unreferenced/);
  for (const suffix of ["", ".br", ".gz"]) remove(stray + suffix);
  put(index + ".gz", gzipSync("bad"));
  expect(collect).toThrow(/compression/);
  packed(index, 'import("./missing-22222222.js")');
  expect(collect).toThrow(/Missing client module/);
  packed(index, 'import("./atlas-12345678.js")');
  put(client + "favicon.svg", Buffer.alloc(100000));
  expect(collect).toThrow(/size limit/);
  put(client + "favicon.svg", "icon");
  put(client + "robots.txt", "localhost");
  expect(collect).toThrow(/production/);
  put(client + "robots.txt", "https://" + host + "/sitemap.xml");
  put(api, 'import "./other";');
  expect(collect).toThrow(/Unexpected API/);
  remove(api);
  symlinkSync(join(folder, index), join(folder, api));
  expect(collect).toThrow(/regular file/);
  put("nginx-routing/production.json", '{"services":{}}');
  expect(collect).toThrow(/inventory/);
});

test("Mingde preserves map data, both entry points and all Sculta drawings", () => {
  const { folder, collect, put } = fixture();
  put(client + "map-data.json", '{"coordinates":{},"projected":{"ways":{}}}');
  expect(collect).toThrow("Map data mismatch");
  put(client + "map-data.json", '{"coordinates":{},"projected":{},"district":{}}');
  const drawing = service + "/source-code/frontend-web-ux/src/assets/ortho-gate.webp";
  put(drawing, "altered");
  expect(collect).toThrow("Resource mismatch: ortho-gate.webp");
  put(drawing, "ortho-gate.webp");
  unlinkSync(join(folder, client + "white.html"));
  expect(collect).toThrow("Missing client file: white.html");
});

test("Mingde verifies the decompressed character against the source export", () => {
  const { collect, put, folder } = fixture();
  const target = service + "/source-code/frontend-web-ux/src/assets/changfeng.glb";
  const raw = readFileSync(join(folder, target));
  raw[raw.length - 1] = 42;
  put(target, raw);
  expect(collect).toThrow("Resource mismatch: changfeng.glb");
  put(target, raw.subarray(1));
  expect(collect).toThrow("Invalid Changfeng frame");
});

test("Mingde follows only CSS referenced by active Vite preload calls", () => {
  const { collect, packed, put } = fixture();
  const sheet = "assets/game-12345678.css";
  const lazy =
    'const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/atlas-12345678.js","' +
    sheet +
    '"])))=>i.map(i=>d[i]);import("./atlas-12345678.js");';
  packed(index, lazy + "__vite__mapDeps([0,1])");
  expect(collect).toThrow(/Missing preload file/);
  packed(client + sheet, "body{color:green}");
  expect(collect().has("release/dist/client/" + sheet)).toBe(true);
  packed(index, lazy + "__vite__mapDeps([0])");
  expect(collect).toThrow(/Unreferenced client module/);
  packed(index, lazy + "__vite__mapDeps([1])");
  put(service + "/data/survey/district.json", '{"ways":[]}');
  expect(collect).toThrow(/Map data mismatch/);
});
