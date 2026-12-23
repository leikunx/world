import type { Vector3 } from "three";
import { modelBytes } from "./resources";
import { inside } from "./places";
import { width, height, clamp, col, row, walkTile, navFile, walkFile } from "./regions";

let land: Int16Array;
const navigation = new Map<number, Uint8Array>();
const navRequests = new Map<number, Promise<void>>();
const tileCells = 768 * 672;
const cells = width * height;
const support = new Map<number, Int16Array>();
const fetching = new Map<number, Promise<void>>();
export async function loadLand() {
  if (land) return;
  const bytes = await modelBytes("land.bin");
  if (bytes.byteLength !== 8 + cells / 32) throw Error("Unexpected land dimensions");
  land = new Int16Array(bytes, 8);
}
export function loadNavigation(id: number) {
  let job = navRequests.get(id);
  if (!job) {
    job = modelBytes(navFile(id))
      .then((bytes) => {
        if (bytes.byteLength !== tileCells / 2) throw Error("Unexpected navigation dimensions");
        navigation.set(id, new Uint8Array(bytes));
      })
      .catch((e) => {
        navRequests.delete(id);
        throw e;
      });
    navRequests.set(id, job);
  }
  return job;
}
let paths: Promise<Uint8Array> | undefined;
export const loadPaths = () =>
  (paths ??= modelBytes("paths.bin")
    .then((bytes) => new Uint8Array(bytes))
    .catch((e) => {
      paths = undefined;
      throw e;
    }));
const index = (x: number, z: number) => (row(z) % 672) * 768 + (col(x) % 768);
export const terrainReady = (id: number) => navigation.has(id) && support.has(id);
export function loadFloor(id: number) {
  let job = fetching.get(id);
  if (!job) {
    job = modelBytes(walkFile(id))
      .then((bytes) => {
        if (bytes.byteLength !== 768 * 672 * 2) throw Error("Unexpected surface dimensions");
        const level = new Int16Array(bytes);
        for (let i = 0; i < level.length; i += 768)
          for (let j = i + 1; j < i + 768; j++) level[j] += level[j - 1];
        support.set(id, level);
      })
      .catch((e) => {
        fetching.delete(id);
        throw e;
      });
    fetching.set(id, job);
  }
  return job;
}
export function elevation(x: number, z: number) {
  const i = col(x),
    j = row(z);
  const tile = support.get(Math.floor(i / 768) * 4 + Math.floor(j / 672));
  if (tile) return tile[(j % 672) * 768 + (i % 768)] / 32;
  if (!land) return 0;
  const u = clamp((x + 768) / 4, 382.999),
    v = clamp((z + 672) / 4, 334.999),
    n = Math.floor(v) * 384 + Math.floor(u);
  const fx = u % 1,
    fy = v % 1;
  return (
    ((land[n] * (1 - fx) + land[n + 1] * fx) * (1 - fy) +
      (land[n + 384] * (1 - fx) + land[n + 385] * fx) * fy) /
    16
  );
}
function bit(array: Uint8Array, id: number) {
  return !!(array[id >> 3] & (1 << (id & 7)));
}
export function ground(x: number, z: number) {
  const mask = navigation.get(walkTile(x, z));
  if (!mask || !inside(x, z) || bit(mask, index(x, z))) return null;
  return elevation(x, z);
}
export function onStairs(x: number, z: number) {
  const mask = navigation.get(walkTile(x, z));
  return !mask || bit(mask, tileCells + index(x, z));
}
export function roof(x: number, z: number) {
  const mask = navigation.get(walkTile(x, z));
  if (!mask) return Infinity;
  return (
    elevation(x, z) + mask[tileCells / 4 + (row(z) % 672 >> 1) * 384 + (col(x) % 768 >> 1)] / 2
  );
}
export function clearance(start: Vector3, end: Vector3) {
  const length = start.distanceTo(end);
  const dx = (end.x - start.x) / length,
    dy = (end.y - start.y) / length,
    dz = (end.z - start.z) / length;
  for (let d = 0.24; d <= length + 0.1; d += 0.16) {
    for (const off of [0, -0.18, 0.18]) {
      const x = start.x + dx * d + dz * off,
        z = start.z + dz * d - dx * off,
        y = start.y + dy * d;
      const floor = ground(x, z);
      if (y < elevation(x, z) + 0.3 || (floor === null && y < roof(x, z) + 0.35))
        return Math.max(0, d - 0.23);
    }
  }
  return length;
}
