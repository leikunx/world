import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { fileURLToPath } from "node:url";
import {
  historyFrames,
  partFrame,
  secondsPerFrame,
} from "../frontend-web-ux/src/shared/recital-parts";

export const works = ["beethoven", "brahms", "dvorak"] as const;
const name = (data: Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 16);
const folder = fileURLToPath(new URL("../frontend-web-ux/recordings/", import.meta.url));

// 48 kHz MPEG-1 layer III. With variable bitrate, duration is a count
// of 1,152-sample frames and cannot be inferred from the file size.
const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const partLimit = 98_000;
export function splitRecording(id: string, source: Buffer) {
  if (!source.length) throw Error("Empty recording: " + id);
  const offsets = [0];
  for (let i = 0; i < source.length; ) {
    const header = source[i + 2] ?? 0;
    // 144 * bit rate / sample rate, without padding at 48 kHz.
    const bytes = kbps[header >> 4]! * 3;
    if (source[i] !== 255 || source[i + 1] !== 251 || (header & 15) !== 4 || !bytes)
      throw Error("Expected a 48 kHz MP3 frame at " + id + " " + i);
    i += bytes;
    if (i > source.length) throw Error("Truncated recording: " + id);
    offsets.push(i);
  }
  const frames = offsets.length - 1;
  const files = new Map<string, Buffer>();
  const parts: string[] = [];
  const sizes: number[] = [];
  const prerollBytes: number[] = [];
  const prefix = "assets/rec-" + id + "-";
  for (let part = 0; partFrame(part) < frames; part++) {
    const i = partFrame(part);
    const from = offsets[Math.max(0, i - historyFrames)]!;
    const bytes = source.subarray(from, offsets[Math.min(frames, partFrame(part + 1))]!);
    if (bytes.length > partLimit) throw Error("Oversized recording part: " + id);
    const path = prefix + name(bytes) + ".part";
    files.set(path, bytes);
    parts.push("/" + path);
    sizes.push(bytes.length);
    prerollBytes.push(offsets[i]! - from);
  }
  const index = Buffer.from(JSON.stringify({ parts, sizes, seconds: frames * secondsPerFrame }));
  const manifest = prefix + name(index) + ".part";
  files.set(manifest, index);
  if (index.length > partLimit) throw Error("Oversized programme: " + id);
  return { files, manifest, parts, prerollBytes };
}
export function verifyRecordings(client: string, referenced: Set<string>) {
  for (const id of works) {
    const original = readFileSync(resolve(folder, id + ".mp3"));
    const { files, manifest, prerollBytes } = splitRecording(id, original);
    for (const path of files.keys()) referenced.add("/" + path);
    const index = readFileSync(resolve(client, manifest));
    if (!index.equals(files.get(manifest)!)) throw Error("Wrong playlist: " + id);
    const { parts } = JSON.parse(index.toString()) as { parts: string[] };
    const data = parts.map((path, i) => {
      const bytes = readFileSync(resolve(client, "." + path));
      if (bytes.length > partLimit || !bytes.equals(files.get(path.slice(1))!))
        throw Error("Wrong media part: " + path);
      return bytes.subarray(prerollBytes[i]);
    });
    if (!Buffer.concat(data).equals(original)) throw Error("Recording changed: " + id);
  }
}
export function recordings(): Plugin {
  const index: Record<string, { url: string; bytes: number }> = {};
  const files = new Map<string, Buffer>();
  return {
    name: "concert-recordings",
    config() {
      for (const id of works) {
        const work = splitRecording(id, readFileSync(resolve(folder, id + ".mp3")));
        index[id] = { url: "/" + work.manifest, bytes: work.files.get(work.manifest)!.length };
        for (const [key, data] of work.files) files.set(key, data);
      }
      return { define: { __RECITAL__: JSON.stringify(index) } };
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const key = req.url?.split("?")[0]?.slice(1) ?? "";
        const data = files.get(key);
        if (!data) return next();
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        res.end(data);
      });
    },
    generateBundle() {
      for (const [fileName, source] of files) this.emitFile({ type: "asset", fileName, source });
    },
  };
}
