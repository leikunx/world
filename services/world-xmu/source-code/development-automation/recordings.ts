import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";
import { fileURLToPath } from "node:url";
import {
  carriedFrames,
  historyFrames,
  nextFrame,
  partFrame,
  secondsPerFrame,
} from "../frontend-web-ux/src/shared/recital-parts";

export const works = ["beethoven", "brahms", "dvorak"] as const;
const name = (data: Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 16);
const folder = fileURLToPath(new URL("../frontend-web-ux/recordings/", import.meta.url));

const partLimit = 98_000;
export function splitRecording(id: string, source: Buffer) {
  if (!source.length) throw Error("Empty recording: " + id);
  const offsets = [0];
  while (offsets.at(-1)! < source.length) offsets.push(nextFrame(source, offsets.at(-1)!));
  const frames = offsets.length - 1;
  const files = new Map<string, Buffer>();
  const parts: string[] = [];
  const sizes: number[] = [];
  const prerollBytes: number[] = [];
  const prefix = "assets/rec-" + id + "-";
  let count = 0;
  while (partFrame(count) < frames) count++;
  for (let part = 0; part < count; part++) {
    const i = partFrame(part);
    const from = offsets[Math.max(0, i - historyFrames + carriedFrames(part, count))]!;
    const ahead = Math.max(0, carriedFrames(part + 1, count) - historyFrames);
    const bytes = source.subarray(from, offsets[Math.min(frames, partFrame(part + 1) + ahead)]!);
    if (bytes.length > partLimit) throw Error("Oversized recording part: " + id);
    const path = prefix + name(bytes) + ".part";
    files.set(path, bytes);
    parts.push("/" + path);
    sizes.push(bytes.length);
    prerollBytes.push(Math.max(0, offsets[i]! - from));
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
