import { afterEach, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { cpSync, readFileSync, rmdirSync, symlinkSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { packGeometry } from "../../../services/world-xmu/source-code/frontend-web-ux/src/shared/geometry-transfer";
import { works } from "../../../services/world-xmu/source-code/development-automation/recordings";
import { requireLocalBuild } from "../local-build";
import { checkRevision, checkSimingFileCount } from "../package-release";
import { checkArchiveSize, writeArchive } from "../release-archive";
import {
  cleanup,
  commit,
  epoch,
  service,
  runtime,
  client,
  source,
  transitSource,
  modelNames,
  osm,
  glb,
  originals,
  modelPath,
  fixture,
} from "./package-release-fixture";

afterEach(cleanup);

test("the shared archive ceiling applies to the compressed file, inclusive", () => {
  for (const size of [1, 33_554_431, 33_554_432, 33_554_433, 134_217_728])
    expect(() => checkArchiveSize(size)).not.toThrow();
  for (const size of [-1, 0, NaN, 134_217_729])
    expect(() => checkArchiveSize(size)).toThrow("128 MiB");
});

function createTestLink(target: string, link: string) {
  try {
    symlinkSync(target, link);
    return () => unlinkSync(link);
  } catch (error) {
    if (process.platform !== "win32" || (error as NodeJS.ErrnoException).code !== "EPERM")
      throw error;
    // Directory junctions are available without the file symlink privilege.
    symlinkSync(dirname(target), link, "junction");
    return () => rmdirSync(link);
  }
}

test("the hashed wardrobe atlas must be the original, with no modified copy accepted", () => {
  const { put, contents } = fixture();
  const path = "assets/roster-portraits-zX_78bY0.webp";
  put(service + "source-code/frontend-web-ux/src/pages/home/roster-portraits.webp", "original");
  put(client + path, "original");
  expect(contents().get("release/dist/client/" + path)!().toString()).toBe("original");
  put(client + path, "different");
  expect(() => contents().get("release/dist/client/" + path)!()).toThrow(
    "Changed wardrobe portrait atlas",
  );
});

test("only reviewed shared campus modules are collected for Bun without workspace dependencies", () => {
  const { put, contents } = fixture();
  put(runtime + "social-hub.ts", 'export * from "@libraries/xmu-multiplayer/hub";');
  put(
    "services-libraries/xmu-multiplayer/src/social-hub.ts",
    'import { Campus } from "./social-room";',
  );
  expect(
    contents().get("release/source-code/backend-service/social-hub.ts")!().toString(),
  ).toContain("./social-room");
  put("services-libraries/xmu-multiplayer/src/social-hub.ts", 'import "./unshipped";');
  expect(contents).toThrow("Unexpected API dependency");
});

test("release output is deterministic, checksummed and contains only the static client, API and deploy files", async () => {
  const { root, contents } = fixture();
  const a = await writeArchive(contents(), epoch, join(root, "a"), commit);
  const b = await writeArchive(contents(), epoch, join(root, "b"), commit);
  expect(a.sha256).toBe(b.sha256);
  const bytes = readFileSync(a.archive);
  expect(createHash("sha256").update(bytes).digest("hex")).toBe(a.sha256);
  expect(readFileSync(a.archive + ".sha256", "utf8")).toBe(
    a.sha256 + "  world-xmu-" + commit + ".tar.gz\n",
  );
  const files = await new Bun.Archive(bytes).files();
  const sums = await files.get("SHA256SUMS")!.text();
  files.delete("SHA256SUMS");
  expect(files.size).toBe(57 + modelNames.length + 3 * works.length);
  expect(files.has("deploy/world-xmu-social.service")).toBe(true);
  expect(await files.get("release/source-code/backend-service/social-table.ts")!.text()).toBe(
    "export const table={rows:[]};",
  );
  for (const module of [
    "accounts",
    "characters",
    "issues",
    "issue-types",
    "issue-images",
    "social-server",
    "social-room",
    "social-pressure",
    "social-sites",
    "social-presence",
    "social-hub",
    "social-protocol",
    "social-store",
  ])
    expect(files.has("release/source-code/backend-service/" + module + ".ts")).toBe(true);
  for (const encoding of ["", ".br", ".gz"])
    expect(files.has("release/dist/client/issues.html" + encoding)).toBe(true);
  for (const model of modelNames)
    expect(files.has("release/dist/client/" + modelPath(model))).toBe(true);
  expect(files.has("release/dist/client/" + osm + ".gz")).toBe(true);
  expect(files.has("release/dist/client/" + osm)).toBe(false);
  for (const original of originals)
    expect(files.has("release/dist/client/" + original)).toBe(false);
  for (const path of files.keys())
    expect(path).not.toMatch(/\.glb$|\.(?:part|bin)\.(?:gz|br)$|\/(?:models|images)\.json$/);
  expect([...files.keys()].filter((path) => path.endsWith(".ts"))).toHaveLength(20);
  expect(files.has("release/source-code/backend-service/pages.ts")).toBe(false);
  expect(await files.get("release/version.json")!.json()).toEqual({
    version: commit.slice(0, 12),
    commitId: commit,
    githubLink: "https://github.com/leikunx/world/commit/" + commit,
    buildTime: "2027-01-15T08:00:00Z",
    timestampSource: "git-commit",
  });
  let manifest = "";
  for (const name of [...files.keys()].sort()) {
    const payload = Buffer.from(await files.get(name)!.arrayBuffer());
    expect(payload.includes("excluded")).toBe(false);
    manifest += createHash("sha256").update(payload).digest("hex") + "  " + name + "\n";
  }
  expect(sums).toBe(manifest);
  await expect(writeArchive(contents(), epoch, join(root, "a"), commit)).rejects.toThrow();
  expect(readFileSync(a.archive).equals(bytes)).toBe(true);
});

test("Siming reserves an entry for the manifest or reuse list in a split release", () => {
  expect(() => checkSimingFileCount(1029)).not.toThrow();
  expect(() => checkSimingFileCount(2047)).not.toThrow();
  expect(() => checkSimingFileCount(2048)).toThrow("exceeds 2,047 files");
});

test("requires one transit manifest and restores the packed bus kit byte-for-byte", () => {
  const { root, put, contents, models, manifests, split } = fixture();
  const key = "/assets/transit.bin";
  delete models.paths[key];
  manifests();
  expect(contents).toThrow("Unexpected model manifest");
  unlinkSync(join(root, client + modelPath("transit")));

  const model = readFileSync(join(import.meta.dir, "../../..", transitSource));
  const packed = new Uint8Array(packGeometry(Uint8Array.from(model).buffer));
  expect(model.equals(packed)).toBe(false);
  const parts = split("assets/transit", Bun.zstdCompressSync(packed, { level: 19 }), ".bin");
  models.paths[key] = { ...parts, raw: model.length };
  manifests();
  put(transitSource, model);
  const release = contents();
  for (const file of parts.files) expect(release.has("release/dist/client" + file)).toBe(true);

  model[model.length - 1] = model[model.length - 1]! ^ 1;
  put(transitSource, model);
  expect(contents).toThrow("Transit model changed");
});

test("rejects private, unexpected or linked output and non-API imports", () => {
  const { root, put, contents } = fixture();
  for (const name of [
    ".env",
    "assets/saves.json",
    "assets/debug.js.map",
    "assets/server.ts",
    "assets/transit.glb",
    "assets/transit-9_aB-q02.glb",
    "assets/unrelated-9_aB-q02.glb",
    "assets/transit-0123456789abcdef.bin",
    "assets/transit.bin",
    "assets/campus-site-unknown.bin",
    "assets/other-0123456789abcdef.bin",
    "assets/hero.bin",
    "assets/hero-0123456789abcde.bin",
    "assets/hero-0123456789ABCDEF.bin",
    "assets/hero-0123456789abcdef.bin.br.gz",
    "assets/hero-v1.bin",
    "assets/egret.bin",
    "assets/egret.glb",
    "assets/egret-0123456789abcde.bin",
    "assets/egret-0123456789ABCDEF.bin",
    modelPath("egret") + ".br",
    "assets/changfeng.glb",
    "assets/changfeng.bin",
    "assets/changfeng-0123456789ABCDEF.bin",
    modelPath("changfeng") + ".br",
    "assets/siming-v3.bin.gz",
    "assets/campus-site.glb",
    "assets/watersports.glb.br",
    "assets/other-0123456789abcdef.part",
    "assets/rec-beethoven-0123456789abcdef.part",
    "assets/materials/atlas-v1-0123456789abcdef.part.gz",
    "assets/materials/raw.part",
    "assets/osm-siming.json",
    "assets/osm-siming.json.br",
    "assets/siming-20261221.json.gz",
    modelPath("hero") + ".gz",
    modelPath("campus-site") + ".br",
    "robots.txt.br",
    "favicon.ico.gz",
    "privkey.pem",
  ]) {
    put(client + name, "unwanted");
    expect(contents).toThrow("Unexpected client file");
    unlinkSync(join(root, client + name));
  }
  const removeLink = createTestLink(
    join(root, service + ".env"),
    join(root, client + "assets/leak.glb"),
  );
  expect(contents).toThrow("Unexpected static entry");
  removeLink();
  put(runtime + "app.ts", 'import "./pages";');
  expect(contents).toThrow("Unexpected API dependency");
});

test("fails closed on missing, malformed, changed or mismatched assets and a development origin", () => {
  const { root, put, contents } = fixture();
  const target = "assets/small.webp";
  put(client + target, "bad");
  expect(contents().get("release/dist/client/" + target)!).toThrow("Public asset changed");
  unlinkSync(join(root, client + target));
  expect(contents).toThrow("Missing client file");
  put(client + target, "image");
  put(client + "index.html", '<link rel="canonical" href="http://localhost/"/>');
  expect(contents).toThrow("Invalid origin");
  put(
    client + "index.html",
    '<link rel="canonical" href="https://world-xmu.leikunx.com/"><div id="world">',
  );
  expect(contents).toThrow("Expected a static entry");
});

test("requires the production issue board with a working script and all feedback API modules", () => {
  const { root, contents, put, putPacked } = fixture();
  for (const path of [
    client + "issues.html",
    runtime + "issues.ts",
    runtime + "issue-types.ts",
    runtime + "issue-images.ts",
  ]) {
    const data = readFileSync(join(root, path));
    unlinkSync(join(root, path));
    expect(contents).toThrow();
    put(path, data);
  }
  const page = readFileSync(join(root, client + "issues.html"), "utf8");
  putPacked("issues.html", page.replace("world-issues", "world-xmu"));
  expect(contents).toThrow("Invalid board origin");
  putPacked("issues.html", page.replace("game-01234567.js", "gone-01234567.js"));
  expect(contents).toThrow("Broken asset reference in issues.html");
  putPacked("issues.html", page.padEnd(99_999));
  expect(contents).not.toThrow();
});

test("rejects stale HTML and a mismatched verification file", () => {
  const { put, contents } = fixture();
  const name = "a535fc15ff8fc233661c047ea66cac62.txt";
  put(client + name, "x".repeat(40));
  expect(contents).toThrow("Unexpected client file");
  put(source + name, "x".repeat(40));
  const read = () => contents().get("release/dist/client/" + name)!();
  expect(read().length).toBe(40);
  put(client + name, "y".repeat(40));
  expect(read).toThrow("Public asset changed");
  put(client + name, "short");
  put(source + name, "short");
  expect(read).toThrow("Invalid verification file");
  put(client + "campus.html", '<script src="/assets/other-12345678.js"></script>');
  expect(contents).toThrow("Broken asset reference");
});

test("rejects abbreviated IDs, production host aliases and production worktrees before building", () => {
  expect(() => checkRevision(".", "abc1234")).toThrow("full commit ID");
  for (const machine of ["vm-world-leikunx", "VM-WORLD-LEIKUNX.local"])
    expect(() => requireLocalBuild("/tmp/checkout", machine, "linux")).toThrow("workstation");
  for (const path of ["/srv/world", "/srv/world/source", "/tmp/../srv/world/releases"])
    expect(() => requireLocalBuild(path, "builder", "linux")).toThrow("workstation");
  expect(() => requireLocalBuild("/srv/world-copy", "builder", "linux")).not.toThrow();
  expect(() => requireLocalBuild("/Users/user/world", "builder", "darwin")).not.toThrow();
});

test("delta lists only identical same-path client assets and keeps checksums for the full tree", async () => {
  const { root, contents, put } = fixture();
  const previous = join(root, "previous");
  const entry = "assets/game-01234567.js";
  const prefix = "release/dist/client/";
  cpSync(join(root, client), join(previous, "dist/client"), { recursive: true });
  put("previous/dist/client/" + entry, "export []"); // Same size, different bytes.
  unlinkSync(join(previous, "dist/client/" + entry + ".gz"));
  const full = await writeArchive(contents(), epoch, join(root, "full"), commit);
  const delta = await writeArchive(contents(), epoch, join(root, "delta"), commit, previous);
  const initial = await new Bun.Archive(readFileSync(full.archive)).files();
  const changed = await new Bun.Archive(readFileSync(delta.archive)).files();
  const reuse = await changed.get("REUSE")!.text();
  const skipped = reuse.trimEnd().split("\n");
  expect(skipped).toEqual(
    [...initial.keys()]
      .filter(
        (name) =>
          name.startsWith(prefix + "assets/") &&
          name !== prefix + entry &&
          name !== prefix + entry + ".gz",
      )
      .sort(),
  );
  expect(initial.has("REUSE")).toBe(false);
  for (const name of initial.keys()) expect(changed.has(name)).toBe(!skipped.includes(name));
  const checksum = createHash("sha256").update(reuse).digest("hex");
  expect(await changed.get("SHA256SUMS")!.text()).toBe(
    checksum + "  REUSE\n" + (await initial.get("SHA256SUMS")!.text()),
  );
  createTestLink(
    join(root, client + entry + ".gz"),
    join(previous, "dist/client/" + entry + ".gz"),
  );
  await expect(
    writeArchive(contents(), epoch, join(root, "linked"), commit, previous),
  ).rejects.toThrow("previous asset");
});
