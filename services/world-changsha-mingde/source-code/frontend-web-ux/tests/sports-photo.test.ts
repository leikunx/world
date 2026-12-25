import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import index from "../../../test/实景增补/索引.json";
import frame from "../../../test/实景增补/S33-田径场树冠.json";
import base from "../../../test/dataset/版本.json";
import { photoTrees, streetTrees, trees } from "../src/plantings";
import { gap, inside, boundary, type Point } from "../src/site";
import { setStreets } from "../src/district/extent";
import { plants, spans, streetMap } from "../src/district/plan";
import { inField } from "../src/field-plan";
import { allowed, initial, readSave } from "../src/navigation";
import { pixel, sportsPhoto } from "./sports-photo";

test("photo addendum is distinct from the sealed model and retains all five original records", () => {
  expect(index.继承根摘要).toEqual(base.根摘要);
  expect(index.文件).toHaveLength(5);
  for (const item of index.文件) {
    const path = join(import.meta.dir, "../../../test/实景增补", item.路径);
    expect(createHash("sha256").update(readFileSync(path)).digest("hex")).toEqual(item.SHA256);
  }
});

test("S33 matches all individually traced crowns and registers the eight overlapping zones", () => {
  const camera = sportsPhoto();
  const size: number[] = [],
    offset: number[] = [];
  const ids = new Set<string>();
  for (const zone of frame.树冠) {
    const plants = photoTrees.filter((t) => t.plot === zone.组);
    expect(plants).toHaveLength(zone.轮廓.length);
    for (const t of plants) {
      const id = zone.组 + t.number;
      expect(ids.has(id)).toBeFalse();
      ids.add(id);
      const [u, v, r] = zone.轮廓[t.number! - 1]!;
      const y = t.y + t.h * 0.655;
      const [x, z] = pixel(camera, t.x, y, t.z);
      const p = pixel(camera, t.x - 0.68 * t.r, y, t.z - 0.73 * t.r);
      const q = pixel(camera, t.x + 0.68 * t.r, y, t.z + 0.73 * t.r);
      offset.push(Math.hypot(x - u!, z - v!));
      size.push(Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2 - r!));
    }
  }
  const order = (a: number, b: number) => a - b;
  offset.sort(order);
  size.sort(order);
  expect(ids.size).toBe(65);
  expect(offset[32]).toBeLessThanOrEqual(12);
  expect(offset[58]).toBeLessThanOrEqual(24);
  expect(size[32]).toBeLessThanOrEqual(4);
  console.log("S33 native pixels", {
    median: offset[32],
    p90: offset[58],
    max: offset.at(-1),
    radiusMedian: size[32],
  });
  expect(frame.重叠区).toHaveLength(8);
  for (const zone of frame.重叠区) {
    const region = zone.边界.map(([x, z]): Point => [x!, z!]);
    const group = photoTrees.filter((t) => t.plot === zone.组);
    const visible = group.filter((t) => {
      const [x, z] = pixel(camera, t.x, t.y + t.h * 0.655, t.z);
      return (
        inside(x, z, region) ||
        region.some((q, i) => gap(x, z, q, region[(i + 1) % region.length]!) < 6)
      );
    });
    expect(visible.length, zone.区域).toBeGreaterThan(0);
  }
});

test("both sidewalks share the campus collision grid, even when the district is loaded", () => {
  setStreets(streetMap);
  try {
    const planted = new Set();
    for (const t of photoTrees) {
      const { x, z } = t;
      const key = x + "," + z;
      expect(planted.has(key)).toBeFalse();
      planted.add(key);
      expect(trees.includes(t)).toBeTrue();
      expect(inField(x, z)).toBeFalse();
      expect(inside(x, z, boundary)).toBe(!streetTrees.includes(t));
      expect(allowed(x, z)).toBeFalse();
      if (!streetTrees.includes(t)) continue;
      expect(streetMap.clear(x, z, 0)).toBeTrue();
      for (const { a, b, road } of spans)
        if (Math.abs(x - a[0]) < 360 && Math.abs(z - a[1]) < 360)
          expect(gap(x, z, a, b), road.name).toBeGreaterThan(road.width / 2 + t.h * 0.045);
      expect(plants.some((p) => Math.hypot(x - p.x, z - p.z) < t.r + 4.6)).toBeFalse();
    }
  } finally {
    setStreets(undefined);
  }
});

test("four planter lips stop walkers, recover earlier poses and leave a full circuit", () => {
  for (const { x, z } of photoTrees.filter((t) => t.plot === "SW")) {
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16,
        dx = Math.cos(a),
        dz = Math.sin(a);
      expect(allowed(x + 1.12 * dx, z + 1.12 * dz)).toBeFalse();
      expect(allowed(x + 1.57 * dx, z + 1.57 * dz)).toBeTrue();
    }
    const old = { ...initial(), x, z, v: 1, layout: 6, dusk: true, visited: ["gate"] };
    const st = readSave(JSON.stringify(old))!;
    expect(st.visited).toEqual(old.visited);
    expect(st.dusk).toBeTrue();
    expect(allowed(st.x, st.z)).toBeTrue();
    expect(Math.hypot(x - st.x, z - st.z)).toBeLessThan(1.9);
    expect(readSave(JSON.stringify({ ...old, landscape: 1 }))).toBeUndefined();
  }
});
