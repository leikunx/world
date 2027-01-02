import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";
import { brotliDecompressSync, gunzipSync } from "node:zlib";

const byteLimit = 256 * 1024 * 1024;
const checksumBytes = 32;
const runtime = [Bun.version, Bun.revision, process.platform, process.arch].join("/");

// gzip uses Bun with a stable Unix header. node-gzip preserves the native header.
type Encoding = "zstd" | "gzip" | "node-gzip" | "br";
export type CompressionHandler = (
  encoding: Encoding,
  level: number,
  data: Uint8Array,
  encode: () => Uint8Array,
) => Uint8Array;

function directories() {
  if (process.env.WORLD_COMPRESSION_CACHE === "0") return [];
  try {
    const base =
      process.env.XDG_CACHE_HOME || (process.platform === "win32" && process.env.LOCALAPPDATA);
    const root =
      base && isAbsolute(base)
        ? base
        : join(homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache");
    const directory = join(root, "world-services", "compression");
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    if (!lstatSync(directory).isDirectory()) return [];
    // Reuse Siming's existing records in place and count them against the same limit.
    const result = [directory];
    for (const group of ["models", "assets"]) {
      const previous = join(root, "world-xmu", group);
      if (lstatSync(previous, { throwIfNoEntry: false })?.isDirectory()) result.push(previous);
    }
    return result;
  } catch {
    // An inaccessible cache must not prevent a build.
    return [];
  }
}

function checksum(key: string, frame: Uint8Array) {
  return new Bun.CryptoHasher("sha256").update(key).update(frame).digest();
}

function matches(encoding: Encoding, frame: Uint8Array, data: Uint8Array) {
  const options = { maxOutputLength: Math.max(1, data.byteLength) };
  const restored =
    encoding === "zstd"
      ? Bun.zstdDecompressSync(frame)
      : encoding === "br"
        ? brotliDecompressSync(frame, options)
        : gunzipSync(frame, options);
  return Buffer.compare(restored, data) === 0;
}

function readFrame(file: string, key: string, encoding: Encoding, data: Uint8Array) {
  try {
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size <= checksumBytes || stat.size > byteLimit) return;
    const record = readFileSync(file);
    const frame = record.subarray(checksumBytes);
    // Check the compressed bytes before letting the decoder read the frame header.
    if (!record.subarray(0, checksumBytes).equals(checksum(key, frame))) return;
    if (matches(encoding, frame, data)) return frame;
  } catch {
    // Corrupt entries and concurrent eviction are cache misses.
  }
}

function writeFrame(file: string, key: string, frame: Uint8Array) {
  if (frame.byteLength + checksumBytes > byteLimit) return;
  const temp = file + "." + crypto.randomUUID() + ".tmp";
  try {
    writeFileSync(temp, Buffer.concat([checksum(key, frame), frame]), { flag: "wx", mode: 0o600 });
    renameSync(temp, file);
  } catch {
    try {
      rmSync(temp, { force: true });
    } catch {
      // Best effort if the cache became inaccessible.
    }
  }
}

function records(directory: string, used: Set<string>) {
  const entries = [];
  for (const name of readdirSync(directory)) {
    if (!/^[a-f0-9]{64}\.frame(?:\.[a-f0-9-]{36}\.tmp)?$/.test(name)) continue;
    const file = join(directory, name);
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile()) continue;
    if (name.endsWith(".tmp")) {
      if (Date.now() - stat.mtimeMs > 3_600_000) rmSync(file, { force: true });
      continue;
    }
    const bytes = Math.max(stat.size, (stat.blocks || 0) * 512);
    entries.push({ file, bytes, current: Number(used.has(file)), time: stat.mtimeMs });
  }
  return entries;
}

function trim(directories: string[], used: Set<string>) {
  const entries = directories.flatMap((directory) => records(directory, used));
  let total = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  if (total <= byteLimit) return;
  // Prefer the current build's frames without touching every hit on disk.
  entries.sort((a, b) => a.current - b.current || a.time - b.time);
  for (const entry of entries) {
    rmSync(entry.file, { force: true });
    total -= entry.bytes;
    if (total <= byteLimit) break;
  }
}

export class CompressionCache {
  private readonly paths: string[];
  private readonly used = new Set<string>();
  private readonly models = { hits: 0, misses: 0 };
  private readonly assets = { hits: 0, misses: 0 };

  constructor(enabled = true) {
    this.paths = enabled ? directories() : [];
  }

  readonly model = this.handler(this.models);
  readonly asset = this.handler(this.assets);

  private handler(stats: { hits: number; misses: number }): CompressionHandler {
    return (encoding, level, data, encode) => {
      const directory = this.paths[0];
      // Keep the original zstd-v1, gzip-v1 and br-v1 keys. The path and site
      // do not affect the encoded bytes, so identical inputs can share a record.
      const key =
        directory &&
        new Bun.CryptoHasher("sha256")
          .update(encoding + "-v1/" + runtime + "/" + level + "/")
          .update(data)
          .digest("hex");
      if (key) {
        for (const path of this.paths) {
          const file = join(path, key + ".frame");
          const cached = readFrame(file, key, encoding, data);
          if (!cached) continue;
          stats.hits++;
          this.used.add(file);
          return cached;
        }
      }
      stats.misses++;
      const frame = encode();
      if (!matches(encoding, frame, data))
        throw Error("Lossless compression failed for " + encoding);
      if (directory && key) {
        const file = join(directory, key + ".frame");
        this.used.add(file);
        writeFrame(file, key, frame);
      }
      return frame;
    };
  }

  finish() {
    if (!this.paths.length) return;
    for (const [label, group] of [
      ["Model", this.models],
      ["Asset", this.assets],
    ] as const) {
      if (group.hits || group.misses)
        console.log(`${label} cache reused ${group.hits} frames, compressed ${group.misses}`);
    }
    try {
      trim(this.paths, this.used);
    } catch {
      console.warn("Could not trim the local compression cache");
    }
  }
}
