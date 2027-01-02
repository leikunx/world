import { zstdModel, type CompressionHandler } from "@libraries/development-automation";
import { digest, partSize, splitAsset } from "@libraries/development-automation/asset-parts";
import { basename, dirname, resolve } from "node:path";
import { readFile, writeFile } from "node:fs/promises";
import type { Plugin } from "vite";
import { packGeometry } from "@libraries/xmu-traveler/geometry-transfer";
import { skyPreload } from "./sky-preload";

export const limit = 100000;
export { digest, partSize };

// Fingerprint the original export in parts.json. Only the network representation
// uses Siming's lossless geometry transform and a single Zstandard frame.
export function split(original: Buffer, name: string, cache?: CompressionHandler) {
  const data =
    name === "changfeng.glb"
      ? Buffer.from(
          zstdModel(new Uint8Array(packGeometry(new Uint8Array(original).buffer)), 19, cache),
        )
      : original;
  return splitAsset(data, name).map(({ url, data }) => ({ file: url, data }));
}
export type Asset = { source: string; length: number; sha256: string; files: string[] };
export function partsPlugin(web: string, cache?: CompressionHandler): Plugin {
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
      const parts = split(bytes, source, cache);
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
