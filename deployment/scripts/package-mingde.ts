// Workstation only. The clean checkout verifies the original models and textures
// against dist/parts.json. Only the runtime files may enter the archive.
import { unpackGeometry } from "../../services-libraries/xmu-traveler/src/geometry-transfer";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";
import {
  packageRelease,
  readReleaseFile as read,
  releaseVersion,
  staticNames,
} from "./package-release";
import type { Contents } from "./release-archive";

const name = "world-changsha-mingde";
const host = name + ".leikunx.com";
const origin = "https://" + host + "/";
const api = "source-code/backend-service/index.ts";
const top = new Set([
  "index.html",
  "white.html",
  "map-data.json",
  "favicon.svg",
  "robots.txt",
  "sitemap.xml",
]);
const controls = [
  "nginx-routing/nginx/sites-available/" + host,
  "nginx-routing/systemd/" + name + ".service",
  "deployment/scripts/activate-mingde.sh",
  "deployment/scripts/reload-mingde.sh",
];
const originals = [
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
  ...["gate", "clock", "gym", "library"].flatMap((n) => [n + ".webp", "ortho-" + n + ".webp"]),
];
const asset = /^assets\/[\w-]+-([\w-]{8})\.(js|css|glb|bin|webp)$/;
const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("base64url");

function clientFiles(service: string, contents: Contents) {
  const client = join(service, "dist/client");
  const files = new Map<string, Buffer>();
  for (const file of staticNames(client)) {
    const bytes = read(client, file);
    assert(bytes.length > 0 && bytes.length < 100_000, "Client size limit: " + file);
    files.set(file, bytes);
    contents.set("release/dist/client/" + file, () => bytes);
  }
  for (const entry of top) assert(files.has(entry), "Missing client file: " + entry);
  const html = files.get("index.html")!.toString();
  const white = files.get("white.html")!.toString();
  const maps = JSON.parse(files.get("map-data.json")!.toString());
  for (const [key, source] of [
    ["coordinates", "osm-ways"],
    ["projected", "grounds"],
    ["district", "district"],
  ] as const)
    assert.deepEqual(
      maps[key],
      JSON.parse(read(service, "data/survey/" + source + ".json").toString()),
      "Map data mismatch",
    );
  assert(
    html.includes('<link rel="canonical" href="' + origin + '"') &&
      /<script\s[^>]*src="\/assets\/[^"]+\.js"/.test(html) &&
      /<script\s[^>]*src="\/assets\/white-[\w-]{8}\.js"/.test(white) &&
      [html, white].every(
        (doc) =>
          doc.includes("three.js authors") &&
          doc.includes("Vite contributors") &&
          doc.includes("Arjun Barrett") &&
          !/%ORIGIN%|\/src\/|inspect\.html/.test(doc),
      ) &&
      files.get("sitemap.xml")!.includes(origin + "sky-view</loc>") &&
      files.get("robots.txt")!.includes(origin + "sitemap.xml"),
    "Expected the production Mingde entry",
  );
  // Traverse the entry and lazy imports. A stray script with a plausible
  // hashed name must not become a public asset.
  const reachable = new Set<string>();
  for (const [, ref] of (html + white).matchAll(/(?:src|href)=["']\/([^"'?#]+)["']/g)) {
    if (ref === "") continue;
    assert(files.has(ref!), "Missing asset: " + ref);
    reachable.add(ref!);
  }
  const parser = new Bun.Transpiler({ loader: "js" });
  for (const file of reachable) {
    if (!file.endsWith(".js")) continue;
    const source = files.get(file)!.toString();
    // Vite moves styles for lazy routes into an indexed preload table.
    // Follow only entries used by the current module. JavaScript still
    // has to be reachable via a real import or an entry page.
    const table = /^const __vite__mapDeps=.*?m\.f=(\[[^\]]+\])/.exec(source);
    if (table) {
      const deps: string[] = JSON.parse(table[1]!);
      for (const [, used] of source.matchAll(/__vite__mapDeps\(\[([\d,]+)\]\)/g)) {
        for (const index of used!.split(",")) {
          const ref = deps[Number(index)];
          assert(ref && files.has(ref), "Missing preload file: " + ref);
          if (ref.endsWith(".css")) reachable.add(ref);
        }
      }
    }
    for (const { path } of parser.scanImports(source)) {
      assert(/^\.\/[\w-]+\.js$/.test(path), "Unexpected client import: " + path);
      const target = "assets/" + path.slice(2);
      assert(files.has(target), "Missing client module: " + target);
      reachable.add(target);
    }
  }

  const parts = new Set<string>();
  for (const [file, bytes] of files) {
    if (top.has(file)) continue;
    const base = file.replace(/\.(gz|br)$/, "");
    const match = asset.exec(base);
    assert(match, "Unexpected client file: " + file);
    if (file !== base) {
      const original = files.get(base);
      assert(original && match[2] !== "webp", "Unexpected sidecar: " + file);
      const expand = file.endsWith(".br") ? brotliDecompressSync : gunzipSync;
      assert(
        expand(bytes, { maxOutputLength: original.length }).equals(original),
        "Mismatched compression: " + file,
      );
      continue;
    }
    if (match[2] !== "webp")
      assert(files.has(base + ".gz") && files.has(base + ".br"), "Missing encoding: " + file);
    if (match[2] === "css" || match[2] === "js") {
      assert(reachable.has(file), "Unreferenced client module: " + file);
    } else {
      assert(
        bytes.length <= 96_000 && digest(bytes).startsWith(match[1]!),
        "Invalid resource part: " + file,
      );
      parts.add(file);
    }
  }
  const manifest: { source: string; files: string[]; length: number; sha256: string }[] =
    JSON.parse(read(service, "dist/parts.json").toString());
  assert.deepEqual(
    manifest.map((m) => m.source).sort(),
    [...originals].sort(),
    "Wrong campus sources",
  );
  for (const entry of manifest) {
    if (entry.source === "gallery-cast.glb") {
      // The gallery is loaded on approach. The study page and the loader
      // must refer to the very same numbered pieces, in export order.
      const plan = /const photos = (\{[^<]+?\});/.exec(html);
      assert(plan, "Missing gallery preload plan");
      const cast: string[] = JSON.parse(plan[1]!).cast;
      assert.deepEqual(
        cast.filter((path) => path.endsWith(".bin")),
        entry.files,
        "Incorrect gallery part order",
      );
      assert(
        entry.files.length >= 2 &&
          entry.files.every(
            (file, i) => file.startsWith("assets/gallery-cast-" + i + "-") && file.endsWith(".bin"),
          ),
        "Incorrect gallery part order",
      );
    }
    const payload = Buffer.concat(
      entry.files.map((file) => {
        assert(parts.delete(file), "Missing or duplicate part: " + file);
        return files.get(file)!;
      }),
    );
    const raw = read(service, "source-code/frontend-web-ux/src/assets/" + entry.source);
    if (entry.source === "gallery-cast.glb") {
      assert(
        raw.length >= 12 &&
          raw.toString("ascii", 0, 4) === "glTF" &&
          raw.readUInt32LE(4) === 2 &&
          raw.readUInt32LE(8) === raw.length,
        "Incorrect gallery GLB header",
      );
    }
    // The service also checks the browser decoder. Here recover the original
    // export independently with Bun's native implementation on the workstation.
    let recovered = payload;
    if (entry.source === "changfeng.glb") {
      assert(
        payload.length >= 9 &&
          payload.readUInt32LE(0) === 0xfd2fb528 &&
          payload[4] === 0xa0 &&
          payload.readUInt32LE(5) === raw.length,
        "Invalid Changfeng frame",
      );
      const geometry = new Uint8Array(Bun.zstdDecompressSync(payload));
      recovered = Buffer.from(unpackGeometry(geometry.buffer));
    }
    assert(
      recovered.length === entry.length &&
        digest(recovered) === entry.sha256 &&
        recovered.equals(raw),
      "Resource mismatch: " + entry.source,
    );
  }
  assert(!parts.size, "Unlisted client resource");
}

export function mingdeContents(directory: string, commitId: string, epoch: number) {
  // Mingde omits the public source link. The release controller still checks
  // the full commit against GitHub main before promotion.
  const metadata = JSON.parse(releaseVersion(commitId, epoch).toString());
  const version = Buffer.from(JSON.stringify({ ...metadata, githubLink: "" }) + "\n");
  const root = realpathSync(directory);
  const service = join(root, "services", name);
  const inventory = JSON.parse(read(root, "nginx-routing/production.json").toString());
  const route = inventory.services[name];
  const runtime = "/srv/world/services/" + name;
  assert(
    inventory.root === "/srv/world" &&
      route?.mode === "api" &&
      route.hostname === host &&
      route.port === 3028 &&
      route.unit === name + ".service" &&
      route.staticRoot === runtime + "/dist/client" &&
      route.data === "/var/lib/" + name &&
      route.health === "/api/health" &&
      route.originVariable === "WORLD_CHANGSHA_MINGDE_ORIGIN",
    "Wrong Mingde inventory",
  );
  const contents: Contents = new Map();
  contents.set("release/version.json", () => version);
  const pkg = read(service, "package.json");
  assert(JSON.parse(pkg.toString()).name === name, "Wrong service");
  contents.set("release/package.json", () => pkg);
  const backend = read(service, api);
  const parser = new Bun.Transpiler({ loader: "ts" });
  for (const dependency of parser.scanImports(backend))
    assert(dependency.path.startsWith("node:"), "Unexpected API dependency: " + dependency.path);
  contents.set("release/" + api, () => backend);
  for (const path of controls) {
    const data = read(root, path);
    assert(data.length > 0, "Missing deployment file: " + path);
    contents.set("deploy/" + basename(path), () => data);
  }
  clientFiles(service, contents);
  return contents;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  if (![2, 3].includes(args.length) || !args[1] || args[2] === "")
    throw new Error(
      "Usage: bun deployment/scripts/package-mingde.ts <full-commit-id> <output-directory> [previous-release-root]",
    );
  console.log(
    JSON.stringify(
      await packageRelease(args[0]!, resolve(args[1]!), args[2], {
        name,
        collect: mingdeContents,
      }),
    ),
  );
}
