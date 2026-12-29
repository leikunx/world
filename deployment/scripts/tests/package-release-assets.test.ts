import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { splitRecording } from "../../../services/world-xmu/source-code/development-automation/recordings";
import {
  cleanup,
  client,
  source,
  roster,
  modelNames,
  osm,
  localMap,
  glb,
  compressed,
  largeImage,
  recording,
  originals,
  modelPath,
  fixture,
} from "./package-release-fixture";

afterEach(cleanup);

test("checks Brotli and gzip for pages, scripts, styles and SVG", () => {
  const { root, put, contents } = fixture();
  for (const name of [
    "index.html",
    "campus.html",
    "issues.html",
    "404.html",
    "favicon.svg",
    "assets/game-01234567.js",
    "assets/game-01234567.css",
  ]) {
    for (const ext of [".gz", ".br"]) {
      const file = client + name + ext;
      const original = readFileSync(join(root, file));
      unlinkSync(join(root, file));
      expect(contents).toThrow("Missing compressed file");
      put(file, ext === ".gz" ? gzipSync("x") : brotliCompressSync("x"));
      expect(contents().get("release/dist/client/" + name + ext)!).toThrow(
        "Mismatched compression",
      );
      put(file, original);
    }
  }
});

test("requires all model parts and correct names, digests, frame lengths and GLB headers", () => {
  const { root, put, contents, models, manifests, split } = fixture();
  for (const name of modelNames) {
    const file = client + modelPath(name);
    put(file, "stale bytes");
    expect(contents).toThrow("Incorrect part name or digest");
    unlinkSync(join(root, file));
    expect(contents).toThrow("Missing part");
    put(file, compressed);
  }
  models.site.raw += 4;
  manifests();
  expect(contents).toThrow("Invalid GLB");
  models.site.raw -= 4;
  models.site.bytes++;
  manifests();
  expect(contents).toThrow("Incorrect part size");
  models.site.bytes--;
  // The gate is preloaded. The local save can select any of these rigs.
  for (const key of [
    "/assets/hero.bin",
    "/assets/egret.bin",
    "/assets/changfeng.bin",
    ...roster.map((id) => "/assets/" + id + ".bin"),
  ]) {
    const avatar = models.paths[key]!;
    delete models.paths[key];
    manifests();
    expect(contents).toThrow("Unexpected model manifest");
    models.paths[key] = avatar;
  }
  const egret = models.paths["/assets/egret.bin"]!;
  models.paths["/assets/egret.bin"] = models.paths["/assets/hero.bin"]!;
  manifests();
  expect(contents).toThrow("Incorrect part name or digest");
  models.paths["/assets/egret.bin"] = egret;
  const badGLB = Bun.zstdCompressSync(Buffer.alloc(glb.length));
  models.site = { ...split("assets/campus-site", badGLB, ".bin"), raw: glb.length };
  manifests();
  expect(contents).toThrow("Invalid GLB");
  models.site = { ...split("assets/campus-site", glb, ".bin"), raw: glb.length };
  manifests();
  expect(contents).toThrow();
});

test("reconstructs split WebPs byte-for-byte and rejects stale or misplaced manifest entries", () => {
  const { root, put, images, manifests, contents } = fixture();
  for (const name of originals) {
    const key = "/" + name;
    const image = images[key]!;
    const first = image.files[0]!.slice(1);
    put(client + first, "different");
    expect(contents).toThrow("Incorrect part name or digest");
    put(client + first, largeImage.subarray(0, 98_000));
    image.files.reverse();
    manifests();
    expect(contents).toThrow("Incorrect part size");
    image.files.reverse();
    manifests();
    put(source + name, Buffer.alloc(largeImage.length));
    expect(contents).toThrow("Split image changed");
    put(source + name, largeImage);
    delete images[key];
    manifests();
    expect(contents).toThrow("Unexpected image manifest");
    images[key] = image;
    manifests();
    put(client + name, largeImage);
    expect(contents).toThrow("Client size limit");
    unlinkSync(join(root, client + name));
    put(client + first + ".gz", "unexpected");
    expect(contents).toThrow("Unexpected client file");
    unlinkSync(join(root, client + first + ".gz"));
  }
  images["/assets/small.webp"] = images["/assets/photo.webp"]!;
  manifests();
  expect(contents).toThrow("Unexpected image manifest");
});

test("enforces decimal size limits on model slices and all other client files", () => {
  const { root, put, contents, models, manifests, split } = fixture();
  const raw = Buffer.alloc(120_000);
  glb.copy(raw);
  raw.writeUInt32LE(raw.length, 8);
  raw.writeUInt32LE(raw.length - 44, 36);
  for (let i = 44; i < raw.length; i += 32)
    createHash("sha256").update(String(i)).digest().copy(raw, i);
  unlinkSync(join(root, client + modelPath("campus-site")));
  models.site = {
    ...split("assets/campus-site", Bun.zstdCompressSync(raw), ".bin"),
    raw: raw.length,
  };
  manifests();
  expect(models.site.files).toHaveLength(2);
  const file = client + models.site.files[0]!.slice(1);
  const bytes = readFileSync(join(root, file));
  expect(bytes.length).toBe(98_000);
  put(client + "assets/small.webp", Buffer.alloc(99_999));
  put(source + "assets/small.webp", Buffer.alloc(99_999));
  expect(contents).not.toThrow();
  put(file, Buffer.alloc(98_001));
  expect(contents).toThrow("Client size limit");
  put(file, bytes);
  for (const name of [
    "robots.txt",
    "issues.html",
    "issues.html.gz",
    "issues.html.br",
    "assets/small.webp",
    "assets/game-01234567.js.br",
    "assets/game-01234567.js",
    "favicon.svg.gz",
  ]) {
    const original = readFileSync(join(root, client + name));
    put(client + name, Buffer.alloc(100_000));
    expect(contents).toThrow("Client size limit");
    put(client + name, original);
  }
});

test("allows only the precompressed OSM download and requires valid JSON maps", () => {
  const { root, put, contents } = fixture();
  unlinkSync(join(root, client + osm + ".gz"));
  expect(contents).toThrow("Missing client file");
  for (const bad of [
    Buffer.from("raw"),
    gzipSync("invalid json"),
    gzipSync(Buffer.alloc(1024 * 1024 + 1, 32)),
  ]) {
    put(client + osm + ".gz", bad);
    expect(contents).toThrow();
  }
  put(client + osm + ".gz", gzipSync("{}"));
  put(client + localMap, "invalid json");
  expect(contents).toThrow();
  put(client + localMap, "{}");
  put(
    client + "campus.html",
    '<script src="/assets/game-01234567.js"></script><a href="/assets/osm-siming.json.gz">Map</a>',
  );
  expect(contents).toThrow("Broken asset reference");
});

test("concert parts and playback order must match the reviewed recording", () => {
  const { root, put, contents } = fixture();
  const { files, manifest, parts } = splitRecording("beethoven", recording);
  const first = client + parts[0]!.slice(1);
  const index = JSON.parse(files.get(manifest)!.toString());
  expect(index.parts).toHaveLength(2);
  index.parts.reverse();
  put(client + manifest, JSON.stringify(index));
  expect(contents).toThrow("Incorrect recording part");
  put(client + manifest, files.get(manifest)!);
  put(first, Buffer.alloc(384 * 200));
  expect(contents).toThrow("Incorrect recording part");
  unlinkSync(join(root, first));
  expect(contents).toThrow("Missing recording part");
});

test("only the indexed, intact surface for each location enters a Siming release", () => {
  const { root, split, contents, putPacked, put } = fixture();
  const before = readFileSync(join(root, client + "index.html"), "utf8");
  const frame = Buffer.alloc(20);
  frame.writeUInt32LE(frame.length);
  const region = {
    key: "-3,-2",
    tile: { i: 1, j: 2, dx: 1, dz: 1 },
    items: [],
    crowns: [],
    areas: [],
    walls: [],
    obstacles: [],
    walks: { decks: { rows: [] }, rooms: { rows: [] }, barriers: { rows: [] } },
  };
  const payload = Bun.zstdCompressSync(Buffer.concat([frame, Buffer.from(JSON.stringify(region))]));
  const part = split("assets/area", payload, ".part");
  const file = part.files[0]!.slice(1);
  expect(contents).toThrow("Unexpected client file");
  function index(key: string) {
    putPacked(
      "index.html",
      before + '<meta name="xmu-areas" content=\'' + JSON.stringify({ [key]: part }) + "'>",
    );
  }
  index("-2,-2");
  expect(contents).toThrow("附近地形数据不完整");
  index(region.key);
  expect(contents().get("release/dist/client/" + file)!()).toEqual(payload);
  put(client + file, "unrelated");
  expect(contents).toThrow("Incorrect part name or digest");
});
