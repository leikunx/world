import { openingAvatars } from "./models";
import { bounds } from "../backend-service/landmarks";
import { verifyRecordings } from "./recordings";
import { unpackRegion } from "../frontend-web-ux/src/pages/home/vicinity";
import { gridHeights, grid } from "../frontend-web-ux/src/pages/home/heightmap";
import {
  areaKey,
  areaWidth,
  areaMargin,
  cells,
  type AreaIndex,
} from "../frontend-web-ux/src/pages/home/opening-area";
import { landmarkFiles } from "./landmark-files";
import { characters } from "../backend-service/characters";
import { avatarLod, liteAvatars } from "./avatar-lod";
import { unpackSite } from "../frontend-web-ux/src/campus/site-transfer";
import {
  partBytes,
  type ModelParts,
  type ResourceParts,
} from "../frontend-web-ux/src/shared/parts";
import { lanyuGameModel, nearbyLimit } from "../frontend-web-ux/src/pages/home/model-transfer";
import { expandModel } from "../frontend-web-ux/src/shared/expand-model";
import { mapFile } from "../frontend-web-ux/maps";
import assert from "node:assert/strict";
import { resolve, sep } from "node:path";
import { gameTitle, siteOrigin } from "../frontend-web-ux/src/shared/site";
import { output, root } from "./config";

const client = resolve(output, "client");
const read = (name: string) => Bun.file(resolve(client, name)).text();
const { origin } = new URL(process.env.WORLD_XMU_ORIGIN || siteOrigin);
const html = await read("index.html");
const missing = await read("404.html");
const board = await read("issues.html");
assert(board.includes('<link rel="canonical" href="https://world-issues.leikunx.com/"'));
assert(board.includes("<title>玩家反馈 · 厦大漫游</title>"));
assert.doesNotMatch(board, /\/src\/|\.(glb|bin)\b|\/api\/save|_telemetry/);
assert.equal([...board.matchAll(/<script\b[^>]*src="\/assets\/[^"]+\.js"/g)].length, 1);
for (const match of board.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)) {
  assert(await Bun.file(resolve(client, match[1]!)).exists(), "Missing " + match[1]);
}
assert.doesNotMatch(board, /\/assets\/(?:launch|App|three|save|feedback)-/);
const campus = await read("campus.html");
const offlineOnly = /seedream|jimeng|即梦原图|not-code\/|data\/survey\/seedream/i;
assert.doesNotMatch(campus, offlineOnly);
for (const page of [html, campus])
  assert.doesNotMatch(page, /\/assets\/(?:issues|issue-types|feedback)-/);

assert(!html.includes("import.meta"), "Inline welcome script must work as a classic script");
for (const page of [html, missing]) {
  assert(page.includes('<html lang="zh-CN">'));
  assert(page.includes('<link rel="canonical" href="' + origin + '/"'));
  assert(page.includes('<meta property="og:url" content="' + origin + '/"'));
  assert.doesNotMatch(page, /\/src\/|<!--app-|page-state|id="(?:world|hud|save)"|\.glb\b/);
}
for (const page of [html, campus, missing]) {
  for (const match of page.matchAll(/(?:src|href)="(\/[^"]+)"/g)) {
    const target = new URL(match[1]!, origin);
    assert.equal(target.origin, origin, "Unexpected cross-origin reference");
    // Query strings such as /?feedback=1 select a game view within the root page.
    const path = target.pathname === "/" ? "/index.html" : target.pathname;
    const file = path === "/assets/osm-siming.json" ? path + ".gz" : path;
    assert(await Bun.file(resolve(client, "." + file)).exists(), "Missing " + match[1]);
  }
}
assert(html.includes("<title>" + gameTitle + "</title>"));
assert(html.includes('<meta property="og:title" content="' + gameTitle + '"'));
assert(html.includes('id="startup" role="status"'));
const data = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
assert(data, "Missing structured data");
const details = JSON.parse(data[1]!);
assert.equal(details["@type"], "VideoGame");
assert.equal(details.name, gameTitle);
assert.equal(details.inLanguage, "zh-CN");
assert.equal(details.url, origin + "/");
assert.equal(details.description, html.match(/<meta name="description" content="([^"]+)"/)?.[1]);

const entries = [...html.matchAll(/<script\b[^>]*\bsrc="(\/assets\/[^"]+\.js)"/g)];
assert.equal(entries.length, 1, "Expected one static module entry");
assert(
  missing.includes("noindex") && missing.includes("<title>页面未找到 · " + gameTitle + "</title>"),
);
assert(missing.includes('href="/"') && !missing.includes("<script"));
assert((await read("robots.txt")).includes("Sitemap: " + origin + "/sitemap.xml"));
assert((await read("sitemap.xml")).includes("<loc>" + origin + "/</loc>"));

// The renderer and game-only data must be discoverable before the tiny
// launcher executes. The viewer has no dependency on the driving grid.
const hints = html.match(/<template id="game-entry-hints">([\s\S]*?)<\/template>/)?.[1];
assert(
  hints && hints.includes('href="/assets/App-'),
  "Game entry hints must be isolated from the studio",
);
assert(!html.replace(hints, "").includes('href="/assets/App-'), "Unconditional game download");
assert(!html.includes('href="/assets/showroom-'), "Unconditional studio download");
const preloads = [
  ...html.matchAll(/<link rel="modulepreload"[^>]+href="\/assets\/([^"]+\.js)"/g),
].map((match) => match[1]!);
for (const prefix of ["App", "three"])
  assert(
    preloads.some((file) => file.startsWith(prefix + "-")),
    "Missing startup module " + prefix,
  );
assert.equal(new Set(preloads).size, preloads.length, "Duplicate module preloads");
const extras = html.match(/<meta name="xmu-extras" content="([^"]+)"/)?.[1]?.split(" ");
assert(extras, "Missing opening background downloads");
for (const prefix of ["pedestrians", "switcher", "haibin-rows"]) {
  assert(extras.some((path) => path.startsWith("/assets/" + prefix + "-") && path.endsWith(".js")));
}
assert(
  extras.some((path) => path.endsWith(".css")),
  "Missing switcher styles",
);
for (const url of extras) assert(!html.includes('href="' + url + '"'), "Blocking preload " + url);
assert(
  !preloads.some((file) =>
    /^(vicinity|district-shaders|field-grades|hall-shell|ground|terrain\d+|slope-map|viewpoints|scenery|seafront|gardens|reservoir-bank|colleges|east|haibin-residences|kindergarten|danan-kindergarten|jiannan-seating|desktop|scene-guide|bird-view|aerial-forest|images|model-worker|monuments|landmark-models|furong-plan|siming-details|moto|surf|paddling|flight-kit|transit|changfeng)-/.test(
      file,
    ),
  ),
  "Only preload the entrance",
);
const renderer = preloads.find((file) => file.startsWith("three-"))!;
assert(
  campus.includes('href="/assets/' + renderer + '"'),
  "The sandbox must reuse the game renderer",
);
assert.doesNotMatch(
  await read("assets/" + renderer),
  /from["']\.\/(?:App|model-transfer|reference-views)-/,
  "Renderer depends on game data",
);
for (const page of [html, campus]) {
  assert(page.includes('rel="apple-touch-icon"'));
  assert.equal(
    [...page.matchAll(/rel="icon"/g)].length,
    1,
    "Avoid downloading the same crest twice",
  );
}
assert(await Bun.file(resolve(client, "favicon.ico")).exists(), "Missing legacy icon fallback");
assert.doesNotMatch(
  campus,
  /\/assets\/(?:App|gates|actors|rigging|save|paving|streets|ground|scenery|seafront|reservoir-bank|slope-map)-[\w-]+\.js/,
  "Keep character animation, gate geometry and the driving map out of the viewer",
);
for (const file of new Bun.Glob("assets/*.js").scanSync(client)) {
  const source = await read(file);
  assert.doesNotMatch(source, offlineOnly, "Offline modeling reference in " + file);
  for (const ref of source.matchAll(/["'](?:\.\/|\/assets\/|assets\/)([\w-]+\.(?:js|css))["']/g)) {
    assert(await Bun.file(resolve(client, "assets", ref[1]!)).exists(), "Missing module " + ref[1]);
  }
}
for (const pattern of ["*.html", "*.svg", "assets/*.js", "assets/*.css"])
  for (const file of new Bun.Glob(pattern).scanSync(client))
    for (const suffix of [".br", ".gz"])
      assert(Bun.file(resolve(client, file + suffix)).size > 0, "Missing " + file + suffix);

const source = resolve(root, "source-code/frontend-web-ux/public");
const { paths, site }: { paths: Record<string, ModelParts>; site: ModelParts } = await Bun.file(
  resolve(output, "models.json"),
).json();
const images: Record<string, ResourceParts> = await Bun.file(resolve(output, "images.json")).json();
const referenced = new Set<string>();
const avatars = ["hero", "egret", ...Object.keys(characters), ...liteAvatars];
async function assemble(stem: string, extension: string, entry: ResourceParts) {
  assert(entry && entry.bytes > 0, "No payload for " + stem);
  assert.equal(entry.files.length, Math.ceil(entry.bytes / partBytes));
  const frame = new Uint8Array(entry.bytes);
  for (const [index, path] of entry.files.entries()) {
    const bytes = await Bun.file(resolve(client, "." + path)).bytes();
    const id = new Bun.CryptoHasher("sha256").update(bytes).digest("hex").slice(0, 16);
    assert.equal(path, stem + "-" + id + extension, "Incorrect part digest " + path);
    const offset = index * partBytes;
    assert.equal(bytes.length, Math.min(partBytes, entry.bytes - offset));
    frame.set(bytes, offset);
    referenced.add(path);
  }
  return frame;
}
const areas: AreaIndex = JSON.parse(html.match(/<meta name="xmu-areas" content='([^']+)'/)![1]!);
const expected = new Set<string>();
for (let x = Math.floor(bounds.west / areaWidth) * areaWidth; x <= bounds.east; x += areaWidth)
  for (let z = Math.floor(bounds.north / areaWidth) * areaWidth; z <= bounds.south; z += areaWidth)
    expected.add(areaKey({ x, z }));
assert.deepEqual(new Set(Object.keys(areas)), expected, "Incomplete local surface index");
for (const [id, part] of Object.entries(areas)) {
  if (part.restricted) assert.equal(atob(part.restricted).length, Math.ceil((cells * cells) / 8));

  const { region, heights } = unpackRegion(id, await assemble("/assets/area", ".part", part));
  const { i, j, dx, dz } = region.tile;
  const [x, z] = id.split(",").map((n) => Number(n) * areaWidth) as [number, number];
  assert.equal(grid.x + i * grid.step, Math.max(grid.x, x - areaMargin));
  assert.equal(grid.z + j * grid.step, Math.max(grid.z, z - areaMargin));
  assert.equal(i + dx, Math.min(grid.cols, (x + areaWidth + areaMargin - grid.x) / grid.step));
  assert.equal(j + dz, Math.min(grid.rows, (z + areaWidth + areaMargin - grid.z) / grid.step));
  for (let row = 0; row <= dz; row++) {
    const first = (j + row) * (grid.cols + 1) + i;
    assert.deepEqual(
      heights.subarray(row * (dx + 1), (row + 1) * (dx + 1)),
      gridHeights.subarray(first, first + dx + 1),
    );
  }
}
for (const name of [
  ...avatars,
  "siming-gate",
  "siming-detail",
  "transit",
  "watersports",
  "kayak",
  "sup",
  "campus-white",
  "luxun",
  "chen-jiageng",
  ...landmarkFiles,
  "campus-overview",
  "campus-site",
]) {
  const stem = "/assets/" + name;
  const entry = name === "campus-site" ? site : paths[stem + ".bin"]!;
  const { buffer } = await assemble(stem, ".bin", entry);
  const siming = name.startsWith("siming-");
  const encoding = siming
    ? "siming"
    : name === "campus-site"
      ? "site"
      : name === "hero" || name === "egret"
        ? "hero"
        : name === lanyuGameModel
          ? "lanyu-lite"
          : name === "changfeng"
            ? "changfeng"
            : "geometry";
  const glb = expandModel({ buffer, raw: entry.raw, encoding }, unpackSite);
  if (!siming && name !== "campus-overview") {
    const lite = liteAvatars.includes(name);
    const path =
      name === "transit"
        ? resolve(source, "../src/pages/home/transit.glb")
        : resolve(source, "." + (lite ? stem.slice(0, -5) : stem) + ".glb");
    const original = lite
      ? new Uint8Array(
          await avatarLod(
            await Bun.file(path).arrayBuffer(),
            name === lanyuGameModel ? "game" : "preview",
          ),
        )
      : await Bun.file(path).bytes();
    if (lite) assert(entry.bytes < 150_000, "Oversized preview " + name);
    assert(Buffer.from(glb).equals(original), "Decoded geometry changed " + stem);
  }
  for (const part of entry.files) {
    // A preload plus a fetch causes double transfers in Safari. The
    // welcome script selects and starts the same files from the index.
    assert(!html.includes('href="' + part + '"'), "Duplicate fetch hint " + part);
    if ([...openingAvatars, "siming-gate", "siming-detail", "watersports"].includes(name)) {
      const hint = html.match(
        new RegExp('<meta name="xmu-model-' + name + '" content="([^"]*)"'),
      )?.[1];
      assert(hint?.split(" ").includes(part), "Missing opening manifest entry " + part);
    }
    if (avatars.includes(name) && !openingAvatars.includes(name))
      assert(!html.includes(part), "Unexpected opening model " + name);
    assert.equal(campus.includes('href="' + part + '"'), name === "campus-overview");
  }
}
for (const [url, data] of Object.entries(images)) {
  const original = await Bun.file(resolve(source, "." + url)).bytes();
  const bytes = await assemble(url.slice(0, -5), ".part", data);
  assert(Buffer.from(bytes).equals(original), "Image changed " + url);
}
const osm = await Bun.file(resolve(client, "assets/osm-siming.json.gz")).bytes();
assert(Buffer.from(Bun.gunzipSync(osm)).equals(Buffer.from(mapFile("osm-siming.json"))));

// Verify the worst combination the nearby cache can retain at once.
const nearbyBytes = ["watersports", "chen-jiageng", "luxun", ...landmarkFiles]
  .map((name) => paths["/assets/" + name + ".bin"]!.bytes)
  .sort((a, b) => b - a)
  .slice(0, nearbyLimit)
  .reduce((total, size) => total + size, 0);
assert(nearbyBytes < 4_000_000, "Nearby model cache exceeds 4 MB");
verifyRecordings(client, referenced);
let files = 0,
  largest = 0;
for (const file of new Bun.Glob("**/*").scanSync({ cwd: client, onlyFiles: true, dot: true })) {
  assert.doesNotMatch(file, offlineOnly);
  const bytes = Bun.file(resolve(client, file)).size;
  assert(bytes > 0 && bytes < 100_000, file + " is " + bytes + " bytes");
  if (/\.(bin|part)$/.test(file))
    assert(referenced.has("/" + file.split(sep).join("/")), "Unused part " + file);
  assert(!file.includes(".glb"), "Unsplit model " + file);
  files++;
  largest = Math.max(largest, bytes);
}
console.log(
  "Verified",
  files,
  "client files, largest",
  largest,
  "bytes,",
  referenced.size,
  "model, image and music parts",
);
