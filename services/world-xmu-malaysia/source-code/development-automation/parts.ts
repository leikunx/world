import { digest as hash, splitAsset } from "@libraries/development-automation/asset-parts";
import { readFile, writeFile } from "node:fs/promises";
import { basename, dirname, extname, resolve } from "node:path";
import type { Plugin } from "vite";
import { plate, plateName } from "./plates";
import { compact } from "./compact";

export const limit = 100_000;
export { hash };
export type Entry = { name: string; preview: boolean; hash: string; urls: string[] };

export function split(name: string, data: Buffer) {
  if (!data.length) throw Error("Empty resource " + name);
  // Leave room for lossless sidecars that grow slightly on compressed data.
  if (data.length < limit - 500) {
    const ext = extname(name);
    const fileName = "assets/" + basename(name, ext) + "-" + hash(data).slice(0, 8) + ext;
    return [{ fileName, bytes: data }];
  }
  return splitAsset(data, name).map(({ url, data }) => ({ fileName: url, bytes: data }));
}

// In dev Vite's ?url returns the original file. In production the import
// carries ordered byte ranges. Only the chosen level is actually requested.
export function campusAssets(web: string): Plugin {
  const folder = resolve(web, "src/assets");
  const inventory: Entry[] = [];
  const prefix = "\0xmum:";
  return {
    name: "malaysia-resources",
    enforce: "pre",
    apply: "build",
    buildStart() {
      // The same Vite config can serve several successive builds.
      inventory.length = 0;
    },
    resolveId(id, importer) {
      if (importer && id.endsWith(".webp?url&campus")) {
        const file = resolve(dirname(importer), id.split("?")[0]!);
        if (plateName(file)) return prefix + file;
      }
      if (importer && /^\.\/assets\/[\w-]+\.(bin|webp|glb)\?url&campus$/.test(id)) {
        const file = resolve(dirname(importer), id.split("?")[0]!);
        if (dirname(file) !== folder) throw Error("Unknown source directory");
        return prefix + file;
      }
    },
    async load(id) {
      if (!id.startsWith(prefix)) return;
      const file = id.slice(prefix.length);
      this.addWatchFile(file);
      const sheet = plateName(file);
      const name = sheet ?? basename(file),
        data = sheet ? await plate(file) : await readFile(file);
      const emit = (buffer: Buffer, preview: boolean) => {
        const parts = split(preview ? name.replace(/(\.\w+)$/, "-compact$1") : name, buffer);
        for (const { fileName, bytes } of parts)
          this.emitFile({ type: "asset", fileName, source: bytes });
        inventory.push({ name, preview, hash: hash(buffer), urls: parts.map((p) => p.fileName) });
        return parts.map((p) => ["/" + p.fileName, p.bytes.length]);
      };
      const preview = await compact(name, data);
      return (
        "export default " +
        JSON.stringify({
          full: emit(data, false),
          compact: preview && emit(preview, true),
        }) +
        ";"
      );
    },
    async writeBundle({ dir }) {
      inventory.sort(
        (a, b) => a.name.localeCompare(b.name) || Number(a.preview) - Number(b.preview),
      );
      await writeFile(
        resolve(dir!, "../resources.json"),
        JSON.stringify(inventory, null, 2) + "\n",
      );
    },
  };
}
