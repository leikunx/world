import { expect, test } from "bun:test";
import { mkdtemp, rm, symlink, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { verifyClientFiles } from "../src/verify-client-files";

// Keep the fixture independent of all build and compression plugins.
async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), "client-files-"));
  const path = (file: string) => join(dir, file);
  const write = (name: string, data: string | Uint8Array) => Bun.write(path(name), data);
  const script = "assets/page-Bu_ld-01.js";
  const image = "assets/photo-Bu_ld-02.webp";
  const source = "export const answer = 42";
  const shell = ["index.html", "other.html"];
  for (const page of shell) await write(page, "<title>example</title>");
  await write(script, source);
  await write(script + ".br", brotliCompressSync(source));
  await write(script + ".gz", gzipSync(source));
  await write(image, new Uint8Array(99_999));
  return {
    path,
    write,
    script,
    image,
    source,
    verify: () => verifyClientFiles(dir, shell, /\.js$/),
    cleanup: () => rm(dir, { recursive: true, force: true }),
  };
}

test("testing one path cannot change which encodings the next path requires", async () => {
  for (const pattern of [/\.js$/g, /\.js$/y])
    await expect(verifyClientFiles("unused", [], pattern)).rejects.toThrow("stateless");
});

test("inventory excludes shell and compressed copies and belongs to a single audit", async () => {
  const { verify, script, image, source, cleanup } = await fixture();
  try {
    const first = await verify();
    expect(first.files).toBe(6);
    expect(first.compressed).toBe(2);
    expect(first.largest).toBe(99_999);
    expect(first.assets).toEqual(new Set([script, image]));
    expect(first.read(script).toString()).toBe(source);
    expect(() => first.read("unknown")).toThrow("Missing unknown");
    first.assets.clear();
    expect((await verify()).assets).toEqual(new Set([script, image]));
  } finally {
    await cleanup();
  }
});

test("a missing or stale encoding fails independently for both formats", async () => {
  for (const suffix of [".br", ".gz"]) {
    const { verify, path, script, write, cleanup } = await fixture();
    try {
      const name = script + suffix;
      await write(name, suffix === ".br" ? brotliCompressSync("old") : gzipSync("old"));
      await expect(verify()).rejects.toThrow("Invalid compressed contents " + name);
      await unlink(path(name));
      await expect(verify()).rejects.toThrow("Missing " + name);
    } finally {
      await cleanup();
    }
  }
});

test("shell, paths, size and compression policy are checked before consuming the inventory", async () => {
  const { verify, write, path, image, cleanup } = await fixture();
  try {
    for (const size of [0, 100_000]) {
      await write(image, new Uint8Array(size));
      await expect(verify()).rejects.toThrow("Size violation " + image);
    }
    await write(image, "image");
    await write(image + ".gz", gzipSync("image"));
    await expect(verify()).rejects.toThrow("Unexpected encoding " + image + ".gz");
    await unlink(path(image + ".gz"));
    await write("assets/old.js", "old");
    await expect(verify()).rejects.toThrow("Unexpected or unversioned assets/old.js");
    await unlink(path("assets/old.js"));
    await symlink("index.html", path("alias.html"));
    await expect(verify()).rejects.toThrow("Unexpected output alias.html");
    await unlink(path("alias.html"));
    await unlink(path("other.html"));
    await expect(verify()).rejects.toThrow("Missing other.html");
  } finally {
    await cleanup();
  }
});
