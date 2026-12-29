import { ok } from "node:assert";
import { readdir, readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";

// Audit the on-disk bytes independently of the code that emitted them.
// Consumers remove reachable paths from assets and check what remains.
export async function verifyClientFiles(
  directory: string,
  shell: readonly string[],
  encoded: RegExp,
) {
  ok(!encoded.global && !encoded.sticky, "Encoding pattern must be stateless");
  const contents = new Map<string, Buffer>();
  let largest = 0,
    compressed = 0;
  for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    ok(entry.isFile(), "Unexpected output " + entry.name);
    const file = resolve(entry.parentPath, entry.name);
    const name = relative(directory, file).replaceAll("\\", "/");
    const bytes = await readFile(file);
    ok(
      bytes.length > 0 && bytes.length < 100_000,
      "Size violation " + name + " (" + bytes.length + ")",
    );
    largest = Math.max(largest, bytes.length);
    contents.set(name, bytes);
  }

  function read(path: string) {
    const file = contents.get(path);
    ok(file, "Missing " + path);
    return file;
  }
  const assets = new Set<string>();
  for (const [name, bytes] of contents) {
    const plain = name.replace(/\.(?:br|gz)$/, "");
    if (plain !== name) {
      ok(encoded.test(plain), "Unexpected encoding " + name);
      const unpacked = name.endsWith(".br") ? brotliDecompressSync(bytes) : gunzipSync(bytes);
      ok(unpacked.equals(read(plain)), "Invalid compressed contents " + name);
      compressed++;
      continue;
    }
    if (shell.includes(name)) continue;
    ok(
      /^assets\/[\w-]+-[\w-]{8}\.(?:css|js|glb|bin|webp|png|svg|woff2)$/.test(name),
      "Unexpected or unversioned " + name,
    );
    assets.add(name);
    if (encoded.test(name)) {
      read(name + ".br");
      read(name + ".gz");
    }
  }
  for (const name of shell) read(name);
  return { assets, compressed, files: contents.size, largest, read };
}
