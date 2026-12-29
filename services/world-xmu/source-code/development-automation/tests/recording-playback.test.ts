import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { nextFrame, playbackPart } from "../../frontend-web-ux/src/shared/recital-parts";
import { splitRecording, works } from "../recordings";

for (const id of works) {
  test(id + " restores every original decoder window, including retries after detachment", () => {
    const source = readFileSync(
      new URL("../../frontend-web-ux/recordings/" + id + ".mp3", import.meta.url),
    );
    const offsets = [0];
    while (offsets.at(-1)! < source.length) offsets.push(nextFrame(source, offsets.at(-1)!));
    const { files, parts } = splitRecording(id, source);
    const prefixes = new Map<number, Uint8Array>();
    let reused = 0;
    for (const [i, path] of parts.entries()) {
      const part = files.get(path.slice(1))!;
      const start = i ? 200 + (i - 1) * 240 : 0;
      const end = Math.min(200 + i * 240, offsets.length - 1);
      const expected = source.subarray(offsets[Math.max(0, start - 8)], offsets[end]);
      if (i < 6 || i === parts.length - 1) expect(expected.equals(part)).toBe(true);
      if (i && end % 200 === 0 && source.subarray(offsets[end - 208], offsets[end]).equals(part))
        reused++;
      const restore = () => playbackPart(Uint8Array.from(part), i, parts.length, prefixes);
      const input = restore();
      expect(expected.equals(input)).toBe(true);
      structuredClone(input.buffer, { transfer: [input.buffer] });
      expect(expected.equals(restore())).toBe(true);
      prefixes.delete(i);
    }
    expect(prefixes.size).toBe(0);
    expect(reused).toBeGreaterThan(0);
  });
}

test("missing or truncated history never produces a partial decoder window", () => {
  const prefixes = new Map<number, Uint8Array>();
  expect(() => playbackPart(new Uint8Array(32), 6, 12, prefixes)).toThrow("Missing recording");
  expect(() => playbackPart(new Uint8Array([255, 251, 148]), 5, 12, prefixes)).toThrow(
    "Truncated recording",
  );
  expect(prefixes.size).toBe(0);
});
