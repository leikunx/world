import { brotliCompressSync, constants, gzipSync } from "node:zlib";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import type { CompressionHandler } from "./compression-cache";

export { CompressionCache, type CompressionHandler } from "./compression-cache";

export function zstdModel(bytes: Uint8Array, level: number, cache?: CompressionHandler) {
  const compress = () => Bun.zstdCompressSync(bytes, { level });
  return cache ? cache("zstd", level, bytes, compress) : compress();
}

// Preserve the original node:zlib header for streams hashed before splitting.
export function gzipModel(bytes: Uint8Array, cache?: CompressionHandler) {
  const level = 9;
  const compress = () => gzipSync(bytes, { level });
  return cache ? cache("node-gzip", level, bytes, compress) : compress();
}

export function gzipAsset(bytes: Uint8Array<ArrayBuffer>, cache?: CompressionHandler) {
  const level = 9;
  const compress = () => {
    const gzip = Bun.gzipSync(bytes, { level });
    // RFC 1952 OS byte. Use Unix across workstations for reproducible archives.
    gzip[9] = 3;
    return gzip;
  };
  return cache ? cache("gzip", level, bytes, compress) : compress();
}

function brotliAsset(bytes: Uint8Array, cache?: CompressionHandler) {
  const quality = bytes.length > 32 * 1024 * 1024 ? 7 : 11;
  const compress = () =>
    brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: quality } });
  return cache ? cache("br", quality, bytes, compress) : compress();
}

// Compress sequentially so large meshes never have to coexist in memory.
export async function compressAssets(directory: string, cache?: CompressionHandler) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(js|css|glb|bin|html|svg)$/.test(entry.name)) continue;
    const file = resolve(directory, entry.name);
    const bytes = await Bun.file(file).bytes();
    await Bun.write(file + ".gz", gzipAsset(bytes, cache));
    await Bun.write(file + ".br", brotliAsset(bytes, cache));
  }
}
