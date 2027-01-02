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
import { decompress } from "fzstd";

const byteLimit = 256 * 1024 * 1024;
const checksumBytes = 32; // Each local record starts with a SHA-256 digest.
const format = ["zstd-v1", Bun.version, Bun.revision, process.platform, process.arch].join("/");

// Keep the frames outside both the release checkout and the client output.
function cacheDirectory() {
  if (process.env.WORLD_XMU_MODEL_CACHE === "0") return;
  try {
    const base =
      process.env.XDG_CACHE_HOME || (process.platform === "win32" && process.env.LOCALAPPDATA);
    const root =
      base && isAbsolute(base)
        ? base
        : join(homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache");
    const directory = join(root, "world-xmu", "models");
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    if (lstatSync(directory).isDirectory()) return directory;
  } catch {
    // A read-only workspace can still build from the original data.
  }
}

function checksum(key: string, frame: Uint8Array) {
  return new Bun.CryptoHasher("sha256").update(key).update(frame).digest();
}

function readFrame(file: string, key: string, data: Uint8Array) {
  try {
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile() || stat.size <= checksumBytes || stat.size > byteLimit) return;
    const record = readFileSync(file);
    const frame = record.subarray(checksumBytes);
    // Check the compressed bytes before letting the decoder read the frame header.
    if (!record.subarray(0, checksumBytes).equals(checksum(key, frame))) return;
    if (Buffer.compare(decompress(frame), data) === 0) return frame;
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

function trim(directory: string, used: Set<string>) {
  const entries = [];
  let total = 0;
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
    total += bytes;
    entries.push({ file, bytes, current: Number(used.has(file)), time: stat.mtimeMs });
  }
  if (total <= byteLimit) return;
  // Prefer the current build's frames without touching every hit on disk.
  entries.sort((a, b) => a.current - b.current || a.time - b.time);
  for (const entry of entries) {
    rmSync(entry.file, { force: true });
    total -= entry.bytes;
    if (total <= byteLimit) break;
  }
}

export class ModelCache {
  private readonly directory = cacheDirectory();
  private readonly used = new Set<string>();
  private hits = 0;
  private misses = 0;

  compress(name: string, data: Uint8Array, level: number) {
    // Hash exactly what the compressor receives, including generated area and LOD data.
    const key = new Bun.CryptoHasher("sha256")
      .update(format + "/" + level + "/")
      .update(data)
      .digest("hex");
    const file = this.directory && join(this.directory, key + ".frame");
    if (file) {
      this.used.add(file);
      const cached = readFrame(file, key, data);
      if (cached) {
        this.hits++;
        return cached;
      }
    }
    this.misses++;
    const frame = Bun.zstdCompressSync(data, { level });
    if (Buffer.compare(decompress(frame), data) !== 0)
      throw Error("Model compression changed " + name);
    if (file) writeFrame(file, key, frame);
    return frame;
  }

  finish() {
    if (!this.directory) return;
    try {
      trim(this.directory, this.used);
    } catch {
      console.warn("Could not trim the local model cache");
    }
    console.log(`Model cache reused ${this.hits} frames, compressed ${this.misses}`);
  }
}
