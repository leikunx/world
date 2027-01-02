import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { brotliCompressSync, gzipSync } from "node:zlib";
import {
  splitRecording,
  works,
} from "../../../services/world-xmu/source-code/development-automation/recordings";
import { releaseContents } from "../package-release";

export const commit = "6".repeat(40);
export const epoch = 1_800_000_000;
export const service = "services/world-xmu/";
export const runtime = service + "source-code/backend-service/";
export const client = service + "dist/client/";
export const source = service + "source-code/frontend-web-ux/public/";
export const transitSource = service + "source-code/frontend-web-ux/src/pages/home/transit.glb";
const previewCharacters = [
  "lanyu",
  "qingxian",
  "linling",
  "lingchuan",
  "tingxue",
  "yanfei",
  "qitang",
  "chenzhou",
  "yelan",
  "linyu",
  "zhiqing",
];
export const roster = [...previewCharacters.flatMap((name) => [name, name + "-lite"]), "ironman"];
export const modelNames = [
  "campus-site",
  "campus-overview",
  "siming-gate",
  "siming-detail",
  "hero",
  "egret",
  "changfeng",
  ...roster,
  "campus-white",
  "watersports",
  "kayak",
  "sup",
  "transit",
  "luxun",
  "chen-jiageng",
  "library-letters",
  "jiannan-letters",
  "haiyun-gables",
  "jiannan-eaves",
  "qunxian-carvings",
  "songen-bays",
  "furong-arcade",
  "jiannan-hall",
  "ziqin-centre",
  "danan-plaque",
  "qunxian-plaque",
  "baicheng-plaque",
  "south-plaque",
  "luxun-plaque",
];
export const osm = "assets/osm-siming.json";
export const localMap = "assets/siming-20261221.json";
// Match the four-byte content-size field expected by the browser decoder.
export const glb = Buffer.alloc(70_000);
glb.write("glTF");
glb.writeUInt32LE(2, 4);
glb.writeUInt32LE(glb.length, 8);
glb.writeUInt32LE(16, 12);
glb.write('JSON{"meshes":[]}   ', 16);
glb.writeUInt32LE(glb.length - 44, 36);
glb.write("BIN\0", 40);
export const compressed = Bun.zstdCompressSync(glb);
export const largeImage = Buffer.concat([Buffer.alloc(98_000, 1), Buffer.alloc(2_000, 2)]);
const recordingFrame = Buffer.alloc(384);
recordingFrame.set([0xff, 0xfb, 0x94, 0x44]);
export const recording = Buffer.concat(Array(201).fill(recordingFrame));
export const originals = ["assets/materials/atlas-v1.webp", "assets/photo.webp"];
function partPath(stem: string, data: Buffer, extension: string) {
  const id = createHash("sha256").update(data).digest("hex").slice(0, 16);
  return stem + "-" + id + extension;
}
export function modelPath(model: string) {
  return partPath("assets/" + model, compressed, ".bin");
}
const scratch: string[] = [];

export function cleanup() {
  for (const path of scratch.splice(0)) rmSync(path, { recursive: true, force: true });
}

export function fixture() {
  const root = mkdtempSync(join(tmpdir(), "release-test-"));
  scratch.push(root);
  const put = (file: string, bytes: string | Buffer) => {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
  };
  const putPacked = (name: string, data: string | Buffer) => {
    put(client + name, data);
    put(client + name + ".br", brotliCompressSync(data));
    put(client + name + ".gz", gzipSync(data));
  };
  put(service + "package.json", '{"name":"world-xmu","private":true}');
  for (const key of [
    "accounts",
    "app",
    "index",
    "store",
    "save",
    "characters",
    "version",
    "landmarks",
    "issue-types",
    "issue-images",
    "social-hub",
    "social-protocol",
    "social-presence",
    "social-pressure",
    "social-room",
    "social-server",
    "social-sites",
    "social-store",
    "social-table",
    "issues",
  ])
    put(
      ([
        "social-hub",
        "social-protocol",
        "social-presence",
        "social-pressure",
        "social-room",
        "social-store",
      ].includes(key)
        ? "services-libraries/xmu-multiplayer/src/"
        : runtime) +
        key +
        ".ts",
      "export {}",
    );
  put("deployment/scripts/activate-release.sh", "#!/bin/bash\n");
  put("deployment/scripts/reload-certificate.sh", "#!/bin/bash\n");
  put("nginx-routing/nginx/sites-available/world-xmu.leikunx.com", "server {}");
  put("nginx-routing/systemd/world-xmu.service", "[Service]");
  put("nginx-routing/systemd/world-xmu-social.service", "[Service]");
  put(runtime + "social-table.ts", 'import "../development-automation/stamp-catalog";');
  put(service + "dist/social-table.ts", "export const table={rows:[]};");
  const script = '<script type="module" src="/assets/game-01234567.js"></script>';
  putPacked(
    "index.html",
    '<link rel="canonical" href="https://world-xmu.leikunx.com/"/>' +
      '<link rel="preload" as="fetch" href="/' +
      modelPath("siming-gate") +
      '" crossorigin>' +
      script,
  );
  putPacked(
    "campus.html",
    '<link rel="preload" as="fetch" href="/' +
      modelPath("campus-overview") +
      '" crossorigin>' +
      '<a href="/assets/osm-siming.json">Map</a>' +
      script,
  );
  putPacked(
    "issues.html",
    '<link rel="canonical" href="https://world-issues.leikunx.com/"/>' + script,
  );
  putPacked("404.html", "404.html");
  put(source + "favicon.svg", "<svg/>");
  putPacked("favicon.svg", "<svg/>");
  putPacked("assets/game-01234567.js", "export {}");
  putPacked("assets/game-01234567.css", "body{}");
  for (const name of ["sitemap.xml", "robots.txt"]) put(client + name, name);
  for (const name of ["assets/watersports.glb", "assets/campus-site.glb"]) put(source + name, glb);
  put(transitSource, glb);
  for (const id of works) {
    put(service + "source-code/frontend-web-ux/recordings/" + id + ".mp3", recording);
    for (const [file, data] of splitRecording(id, recording).files) put(client + file, data);
  }
  const models = {
    paths: {} as Record<string, { bytes: number; raw: number; files: string[] }>,
    site: { bytes: 0, raw: 0, files: [] as string[] },
  };
  const images: Record<string, { bytes: number; files: string[] }> = {};
  const manifests = () => {
    put(service + "dist/models.json", JSON.stringify(models));
    put(service + "dist/images.json", JSON.stringify(images));
  };
  const split = (stem: string, data: Buffer, extension: string) => {
    const files = [];
    for (let i = 0; i < data.length; i += 98_000) {
      const part = data.subarray(i, i + 98_000);
      const file = partPath(stem, part, extension);
      put(client + file, part);
      files.push("/" + file);
    }
    return { bytes: data.length, files };
  };
  for (const model of modelNames) {
    const entry = { ...split("assets/" + model, compressed, ".bin"), raw: glb.length };
    if (model === "campus-site") models.site = entry;
    else models.paths["/assets/" + model + ".bin"] = entry;
  }
  for (const name of originals) {
    put(source + name, largeImage);
    images["/" + name] = split(name.slice(0, -5), largeImage, ".part");
  }
  put(source + "assets/small.webp", "image");
  put(client + "assets/small.webp", "image");
  manifests();
  put(client + osm + ".gz", gzipSync('{"land":[]}'));
  put(client + localMap, '{"buildings":[]}');
  for (const path of [
    runtime + "pages.ts",
    service + ".env",
    service + "dist/server/entry-server.js",
    service + "not-code/runtime/save.sqlite",
    "nginx-routing/tls/privkey.pem",
    service + "node_modules/secret.js",
  ])
    put(path, "excluded");
  return {
    root,
    put,
    putPacked,
    models,
    images,
    manifests,
    split,
    contents: () => releaseContents(root, commit, epoch),
  };
}
