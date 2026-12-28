import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import { Mesh, Raycaster, Scene, Vector3 } from "three";
import { avenues } from "../src/pages/home/avenues";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { map } from "../src/pages/home/geography";
import { crossesRoad } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";

const roadId = 479151597;
const [, roadWidth, , [start, end]] = map.roads.find(([id]) => id === roadId)!;
const [x, z] = start!,
  [endX, endZ] = end!;
const length = Math.hypot(endX - x, endZ - z);
const dx = (endX - x) / length,
  dz = (endZ - z) / length;
const border = roadWidth / 2 + 0.06;
const count = Math.ceil(length / 2.16);
const step = length / count;

function point(along: number, across: number): [number, number] {
  return [x + dx * along - dz * across, z + dz * along + dx * across];
}

function district(high: boolean, archive = false) {
  const c = new Campus(new Scene(), new Game(), high);
  if (archive) c.scene.userData.recordLot = () => {};
  c.sign = () => {};
  avenues(c);
  return c;
}

function fieldSideCurb(c: Campus) {
  return c.scene.children.find((object): object is Mesh => {
    if (!(object instanceof Mesh) || !object.userData.ground) return false;
    object.geometry.computeBoundingBox();
    const { min, max } = object.geometry.boundingBox!;
    return min.x > 1170 && max.x < 1320 && min.z > -725 && max.z < -560 && max.x - min.x > 100;
  });
}

test("the Haiyun field-side curb keeps its footprint and follows the terrain triangles", () => {
  const c = district(true);
  const mesh = fieldSideCurb(c)!;
  expect(mesh).toBeDefined();
  const position = mesh.geometry.getAttribute("position");
  let buried = 0;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) - terrainHeight(position.getX(i), position.getZ(i));
    expect(Math.min(Math.abs(y - 0.107), Math.abs(y + 0.06))).toBeLessThan(0.001);
    if (y < 0) buried++;
  }
  expect(buried).toBeGreaterThan(count * 4);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 2);
  const castStatic = staticRays([mesh]);
  const hit = (x: number, z: number) => {
    ray.ray.origin.set(x, terrainHeight(x, z) + 1, z);
    return castStatic(ray)[0]?.point;
  };
  let paved = 0;
  for (let i = 0; i < count; i++) {
    const centre = (i + 0.5) * step;
    const middle = point(centre, border);
    if (crossesRoad(...middle, roadId, 1.1)) {
      expect(hit(...middle)).toBeUndefined();
      continue;
    }
    for (const along of [centre - step / 2 + 0.025, centre, centre + step / 2 - 0.025]) {
      for (const across of [border - 0.064, border, border + 0.064]) {
        const p = point(along, across);
        const contact = hit(...p);
        expect(contact).toBeDefined();
        expect(Math.abs(contact!.y - terrainHeight(...p) - 0.107)).toBeLessThan(0.001);
      }
    }
    expect(hit(...point(i * step, border))).toBeUndefined();
    expect(hit(...point(centre, border - 0.101))).toBeUndefined();
    expect(hit(...point(centre, border + 0.101))).toBeUndefined();
    paved++;
  }
  expect(paved).toBeGreaterThan(60);
});

test("the opposite curb and archive retain their boxes and low graphics retain their mesh count", () => {
  const high = district(true);
  const archive = district(true, true);
  const low = district(false);
  const curbBox = (c: Campus, [x, z]: [number, number]) =>
    c.bins.get(cube)?.some(({ matrix }) => {
      const p = matrix.elements;
      return Math.abs(p[5]! - 0.122) < 0.001 && Math.hypot(p[12]! - x, p[14]! - z) < 0.002;
    });
  for (const i of [14, 20, 30, 40]) {
    const along = (i + 0.5) * step;
    expect(curbBox(high, point(along, -border))).toBe(true);
    expect(curbBox(high, point(along, border))).toBe(false);
    expect(curbBox(archive, point(along, border))).toBe(true);
    expect(curbBox(low, point(along, border))).not.toBe(true);
  }
  expect(fieldSideCurb(low)).toBeUndefined();
  expect(fieldSideCurb(archive)).toBeUndefined();
});
