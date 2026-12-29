import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { splitRecording, works } from "../recordings";

function frame(h: number, bytes: number) {
  const buffer = Buffer.alloc(bytes);
  buffer.set([255, 251, h, 68]);
  return buffer;
}

test("variable frame lengths preserve eight frames of decoder history and the exact tail", () => {
  const frames = Array.from({ length: 447 }, (_, i) =>
    i % 3 ? frame(0x94, 384) : frame(0x54, 192),
  );
  const original = Buffer.concat(frames);
  const { files, manifest, parts, prerollBytes } = splitRecording("test", original);
  const programme = JSON.parse(files.get(manifest)!.toString());
  expect(parts).toHaveLength(3);
  expect(programme.parts).toEqual(parts);
  expect(programme.seconds).toBeCloseTo(447 * 0.024, 6);
  const buffers = parts.map((path) => files.get(path.slice(1))!);
  expect(programme.sizes).toEqual(buffers.map((b) => b.length));
  expect(buffers[0]!).toEqual(Buffer.concat(frames.slice(0, 200)));
  expect(buffers[1]!).toEqual(Buffer.concat(frames.slice(192, 440)));
  expect(buffers[2]!).toEqual(Buffer.concat(frames.slice(432)));
  expect(Buffer.concat(buffers.map((b, i) => b.subarray(prerollBytes[i])))).toEqual(original);
});

test("a programme ends exactly once on either side of each playback boundary", () => {
  for (const n of [1, 199, 200, 201, 439, 440, 441, 679, 680, 681]) {
    const source = Buffer.concat(Array(n).fill(frame(0x94, 384)));
    const { files, manifest, parts, prerollBytes } = splitRecording("tail", source);
    const { seconds, sizes } = JSON.parse(files.get(manifest)!.toString());
    expect(seconds).toBeCloseTo(n * 0.024, 8);
    expect(parts.length).toBe(1 + Math.ceil(Math.max(0, n - 200) / 240));
    expect(sizes[0]).toBe(Math.min(n, 200) * 384);
    expect(prerollBytes).toEqual(parts.map((_, i) => (i ? 8 * 384 : 0)));
    const restored = Buffer.concat(
      parts.map((p, i) => files.get(p.slice(1))!.subarray(prerollBytes[i])),
    );
    expect(restored.equals(source)).toBe(true);
  }
});

test("reject non-48kHz, reserved bitrate, partial headers, truncated or oversized audio", () => {
  for (const bytes of [
    Buffer.alloc(0),
    frame(0x90, 384),
    frame(0xf4, 384),
    frame(4, 384),
    Buffer.from([255, 251]),
    frame(0x94, 383),
    Buffer.concat(Array(200).fill(frame(0xe4, 960))),
  ])
    expect(() => splitRecording("bad", bytes)).toThrow();
});

test("all three programmes fit the transport and reassemble byte-for-byte", () => {
  for (const id of works) {
    const source = readFileSync(
      new URL("../../frontend-web-ux/recordings/" + id + ".mp3", import.meta.url),
    );
    const { files, manifest, parts, prerollBytes } = splitRecording(id, source);
    const { seconds, sizes } = JSON.parse(files.get(manifest)!.toString());
    expect(parts.length).toBe(1 + Math.ceil((Math.round(seconds / 0.024) - 200) / 240));
    expect(sizes.length).toBe(parts.length);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(98_000);
    const restored = Buffer.concat(
      parts.map((p, i) => files.get(p.slice(1))!.subarray(prerollBytes[i])),
    );
    expect(restored.equals(source)).toBe(true);
  }
});
