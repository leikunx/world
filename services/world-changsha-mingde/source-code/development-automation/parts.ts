import { createHash } from "node:crypto";
import { basename, dirname, extname, resolve } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import type { Plugin } from "vite";
import { packGeometry } from "@libraries/xmu-traveler/geometry-transfer";
import { skyPreload } from "./sky-preload";
export const limit = 100000,
  partSize = 96000;
export const digest = (b: Uint8Array) => createHash("sha256").update(b).digest("base64url");
// Fingerprint the original export in parts.json. Only the network representation
// uses Siming's lossless geometry transform and a single Zstandard frame.
export function split(original: Buffer, name: string) {
  const data =
    name === "changfeng.glb"
      ? Buffer.from(
          Bun.zstdCompressSync(new Uint8Array(packGeometry(new Uint8Array(original).buffer)), {
            level: 19,
          }),
        )
      : original;
  if (!data.length) throw Error("Empty asset " + name);
  const ext = extname(name),
    base = basename(name, ext);
  const parts: { file: string; data: Buffer }[] = [];
  for (let i = 0; i < data.byteLength; i += partSize) {
    const slice = data.subarray(i, i + partSize);
    const chunk = data.byteLength > partSize;
    const stem = chunk ? base + "-" + parts.length : base;
    const file = "assets/" + stem + "-" + digest(slice).slice(0, 8) + (chunk ? ".bin" : ext);
    parts.push({ file, data: slice });
  }
  return parts;
}
export type Asset = { source: string; length: number; sha256: string; files: string[] };
export function partsPlugin(web: string): Plugin {
  const prefix = "\0campus-part:";
  const inventory: Asset[] = [];
  return {
    name: "mingde-assets",
    apply: "build",
    enforce: "pre",
    resolveId(id, importer) {
      if (!importer || !/^\.\/assets\/[\w-]+\.(glb|webp)\?url&kit$/.test(id)) return;
      return prefix + resolve(dirname(importer), id.split("?")[0]!);
    },
    async load(id) {
      if (!id.startsWith(prefix)) return;
      const path = id.slice(prefix.length);
      if (dirname(path) !== resolve(web, "src/assets"))
        throw Error("Unexpected asset location " + path);
      this.addWatchFile(path);
      const bytes = await readFile(path);
      const source = basename(path);
      const parts = split(bytes, source);
      for (const chunk of parts)
        this.emitFile({ type: "asset", fileName: chunk.file, source: chunk.data });
      inventory.push({
        source,
        length: bytes.length,
        sha256: digest(bytes),
        files: parts.map((p) => p.file),
      });
      return (
        "export default " + JSON.stringify(parts.map((p) => ["/" + p.file, p.data.length])) + ";"
      );
    },
    transformIndexHtml: {
      order: "post",
      handler(_html, { path, bundle }) {
        if (path !== "/index.html" || !bundle) return;
        return [
          {
            tag: "script",
            // Keep the encoding and mobile viewport ahead of the generated plan.
            injectTo: "head",
            attrs: { id: "sky-preload" },
            children: skyPreload(bundle, inventory),
          },
        ];
      },
    },
    async writeBundle(options, bundle) {
      if (!options.dir) throw Error("Missing build directory");
      for (const file of Object.values(bundle)) {
        const bytes = Buffer.byteLength(file.type === "asset" ? file.source : file.code);
        if (bytes >= limit)
          throw Error("Client file too large " + file.fileName + " (" + bytes + ")");
      }
      inventory.sort((a, b) => a.source.localeCompare(b.source));
      await writeFile(
        resolve(options.dir, "../parts.json"),
        JSON.stringify(inventory, null, 2) + "\n",
      );
    },
  };
}
