import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeScultaModel } from "../src/sculta";

async function withTarget(run: (dir: string, target: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), "sculta-output-"));
  const dir = join(root, "models");
  try {
    await run(dir, join(dir, "scene.glb"));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("create a missing output directory and replace only the selected model", () =>
  withTarget(async (dir, target) => {
    await writeScultaModel(target, Uint8Array.of(1, 2, 3));
    expect([...(await readFile(target))]).toEqual([1, 2, 3]);
    const other = target + "." + process.pid + ".tmp";
    await writeFile(other, "another export");
    await writeScultaModel(target, Uint8Array.of(4, 5));
    expect([...(await readFile(target))]).toEqual([4, 5]);
    expect(await readFile(other, "utf8")).toBe("another export");
    expect(await readdir(dir)).toHaveLength(2);
  }));

test("overlapping writes in one process leave one whole model and no staging files", () =>
  withTarget(async (dir, target) => {
    const versions = [1, 2, 3, 4].map((value) => Buffer.alloc(131072 + value, value));
    await Promise.all(versions.map((bytes) => writeScultaModel(target, bytes)));
    const output = await readFile(target);
    expect(versions.some((bytes) => bytes.equals(output))).toBe(true);
    expect(await readdir(dir)).toEqual(["scene.glb"]);
  }));

test("a refused rename preserves the destination and removes the staged bytes", () =>
  withTarget(async (dir, target) => {
    await mkdir(target, { recursive: true });
    const existing = join(target, "keep");
    await writeFile(existing, "unchanged");
    await expect(writeScultaModel(target, Uint8Array.of(1))).rejects.toThrow();
    expect(await readFile(existing, "utf8")).toBe("unchanged");
    expect(await readdir(dir)).toEqual(["scene.glb"]);
  }));
