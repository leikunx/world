import { test, expect } from "bun:test";
import { createSurface, nearbyFooting, side, rows } from "../surface";
import { readdir, readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { resolve } from "node:path";

const files = Array.from({ length: side / rows }, (_, i) => "land-" + i);
const raw = new Uint8Array(side * rows).fill(52);

test("地面按需加载，跨带边缘共享同一份在途请求", async () => {
  const log: string[] = [];
  const latch = Promise.withResolvers<Uint8Array>();
  const surface = createSurface(files, async ([name]) => {
    log.push(name);
    return name === files[0] ? raw : latch.promise;
  });
  expect(surface.ready(-761)).toBe(false);
  await surface.prepare(-761);
  expect(surface.ready(-761)).toBe(true);
  expect(log).toEqual([files[0]]);
  expect(surface.ready(-740.51)).toBe(true);
  expect(surface.ready(-740.5)).toBe(false);
  const p = surface.prepare(-740.5);
  const q = surface.prepare(-729);
  expect(log).toEqual(files.slice(0, 2));
  expect(surface.data[side * rows]).toBe(0);
  latch.resolve(new Uint8Array(raw.length).fill(41));
  await Promise.all([p, q]);
  expect(surface.ready(-740.5)).toBe(true);
  expect(surface.ready(-729)).toBe(true);
  expect(surface.data[side * rows - 1]).toBe(52);
  expect(surface.data[side * rows]).toBe(41);
  await surface.prepare(-730);
  expect(log).toEqual(files.slice(0, 2));
});

test("请求中断、截断和错误长度不会覆盖地面，随后可重试", async () => {
  let calls = 0;
  const surface = createSurface(files, async () => {
    calls++;
    if (calls === 1) throw Error("offline");
    if (calls === 2) return raw.subarray(1);
    if (calls === 3) return new Uint8Array(raw.length + 1);
    return raw;
  });
  for (let i = 0; i < 3; i++) {
    await expect(surface.prepare(935)).rejects.toThrow();
    expect(surface.ready(935)).toBe(false);
    expect(surface.data[side * side - 1]).toBe(0);
  }
  await surface.prepare(935);
  expect(surface.data[side * side - 1]).toBe(52);
  await expect(surface.prepare(NaN)).rejects.toThrow();
  expect(() => createSurface(files.slice(1), async () => raw)).toThrow();
  expect(() => createSurface(files.map(() => files[0]), async () => raw)).toThrow();
});

test("南北双向加载的每一个格点与原始碰撞网格逐字节一致", async () => {
  const root = resolve(import.meta.dir, "../../..");
  const dir = resolve(root, "dist/client/assets");
  const name = (await readdir(dir)).find(n => n.startsWith("atlas-"))!;
  const atlas = JSON.parse(await readFile(resolve(dir, name), "utf8"));
  const expected = gunzipSync(await readFile(resolve(root, "models/ground.bin.gz")));
  const log: string[] = [];
  const surface = createSurface(atlas.surface, async ([part]) => {
    log.push(part);
    return gunzipSync(await readFile(resolve(dir, part)));
  });
  for (const sign of [1, -1]) {
    for (let i = 0; i < side; i += 3) {
      const y = (sign === 1 ? i : side - 1 - i) - 850;
      if (!surface.ready(y)) await surface.prepare(y);
      expect(surface.ready(y)).toBe(true);
    }
  }
  expect(log).toEqual(atlas.surface);
  expect(expected.equals(surface.data)).toBe(true);
});

test("旧存档被墙挡住时选最近的连续干地，避开边缘和陡坎", async () => {
  const surface = createSurface(files, async () => new Uint8Array(raw.length));
  await surface.prepare(-730);
  const cross = (x:number, y:number, height:number) => {
    const k=(y+850)*side+x+900;
    for (const offset of [0,-1,1,-side,side]) surface.data[k+offset]=height;
    return k;
  };
  const bad = cross(-1,-732,65);
  surface.data[bad-1] = 58;
  cross(3,-733,35);
  const good = cross(3,-729,35);
  surface.data[good+1] = 41;
  expect(await nearbyFooting(surface,-.1,-730)).toEqual([3,-729]);
  expect(await nearbyFooting(surface,40,-730)).toBeNull();
  expect(await nearbyFooting(surface,900,-730)).toBeNull();
  expect(await nearbyFooting(surface,NaN,-730)).toBeNull();
});
