import { CubicBezierCurve, Vector2 } from "three";
import { test, expect } from "bun:test";
import { southRoad } from "../south-road";
import { gameGround } from "./ground";
import { surface } from "../ground";
import { Group, Mesh } from "three";
test("gate break and lane paint follow the graded boulevard", async () => {
  const { model } = await gameGround();
  const asphalt = new Group();
  model.traverse((o) => {
    if (o instanceof Mesh && o.material.name === "839294") asphalt.add(o.clone());
  });
  const raw = surface(asphalt);
  const full = surface(model);
  const normals = (model.getObjectByName("SouthEntryShoulders") as Mesh).geometry.attributes.normal;
  for (let i = 0; i < normals.count; i++) expect(normals.getY(i)).toBeGreaterThan(0);

  for (const direction of [-1, 1]) {
    for (let lateral = 14.5; lateral <= 47; lateral += 0.5) {
      const x = -50 + direction * lateral;
      let prev = full(x, 339)!;
      for (let z = 339.25; z <= 365; z += 0.25) {
        const h = full(x, z);
        if (h == null || Math.abs(h - prev) > 0.09) throw Error(JSON.stringify({ x, z, h, prev }));
        prev = h;
      }
    }
    for (let z = 344; z <= 357; z += 0.5) {
      let last = full(-50 + 14 * direction, z)!;
      for (let i = 1; i <= 184; i++) {
        const x = -50 + direction * (14 + i * 0.25);
        const h = full(x, z);
        if (h == null || Math.abs(h - last) > 0.09) throw Error(JSON.stringify({ x, z, h, last }));
        last = h;
      }
    }
  }
  const road = southRoad();
  for (const mesh of road.children as Mesh[]) {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      expect(Math.hypot(x + 50, z - 365)).toBeGreaterThan(16.99);

      const h = raw(x, z);
      const top = full(x, z);
      if (top == null || h == null || top - h > 1) throw Error(JSON.stringify({ x, z, h, top }));
      const gap = p.getY(i) - (h ?? 0);
      if (mesh.name === "SouthRoadCurbFaces") {
        if (mesh.geometry.attributes.uv.getY(i) === 0) {
          expect(gap).toBeLessThan(0);
          expect(gap).toBeGreaterThan(-0.14);
          continue;
        }
        expect(gap).toBeGreaterThan(0.06);
      }
      if (h == null || gap < 0.002 || gap > 0.16)
        throw Error(JSON.stringify({ x, z, h, gap, name: mesh.name }));
    }
  }
}, 20000);
test("curb tops share their outer vertices with the graded sidewalls", () => {
  const road = southRoad();
  const positions = (name: string) =>
    (road.getObjectByName(name) as Mesh).geometry.attributes.position;
  const top = positions("SouthRoadCurbs"),
    side = positions("SouthRoadCurbFaces"),
    grass = positions("SouthRoadMedian");
  function seamGap(p: ReturnType<typeof positions>, i: number) {
    let min = Infinity;
    for (let j = 0; j < top.count; j++) {
      const dx = top.getX(j) - p.getX(i);
      if (Math.abs(dx) > 0.01) continue;
      min = Math.min(min, Math.hypot(dx, top.getY(j) - p.getY(i), top.getZ(j) - p.getZ(i)));
    }
    return min;
  }
  for (let i = 0; i < grass.count; i++) expect(seamGap(grass, i)).toBeLessThan(0.0001);
  const uv = (road.getObjectByName("SouthRoadCurbFaces") as Mesh).geometry.attributes.uv;
  for (let i = 0; i < side.count; i++)
    if (uv.getY(i) === 1) expect(seamGap(side, i)).toBeLessThan(0.0001);
});
import { touchesMedian, boulevard } from "../south-road";
test("both turns fit the opening, but a vehicle nose cannot cross the median", () => {
  for (const side of [-1, 1]) {
    const [x, z] = boulevard[side + 1],
      yaw = Math.atan2(x + 50, 365 - z);
    for (const mode of ["car", "bike"]) {
      // Cubic turn from the gate into the right-hand lane on each arm.
      const endX = -50 + 42 * Math.sin(yaw) + 3 * Math.cos(yaw);
      const endZ = 365 - 42 * Math.cos(yaw) + 3 * Math.sin(yaw);
      const curve = new CubicBezierCurve(
        new Vector2(-50, 345),
        new Vector2(-50, 365 + 4 * side),
        new Vector2(endX - 35 * Math.sin(yaw), endZ + 35 * Math.cos(yaw)),
        new Vector2(endX, endZ),
      );
      for (let i = 0; i <= 200; i++) {
        const point = curve.getPointAt(i / 200),
          tangent = curve.getTangentAt(i / 200);
        expect(touchesMedian(point.x, point.y, Math.atan2(tangent.x, -tangent.y), mode)).toBe(
          false,
        );
      }
      for (let d = 20; d < 300; d += 5) {
        const u = -50 + d * Math.sin(yaw),
          v = 365 - d * Math.cos(yaw);
        expect(touchesMedian(u, v, yaw, mode)).toBe(true);
        expect(touchesMedian(u, v, yaw, "walk")).toBe(false);
        for (const sign of [-1, 1]) {
          const a = u + sign * 2.05 * Math.cos(yaw),
            b = v + sign * 2.05 * Math.sin(yaw);
          expect(touchesMedian(a, b, yaw, mode)).toBe(false);
          expect(touchesMedian(a, b, yaw + Math.PI / 2, mode)).toBe(true);
        }
      }
    }
  }
});

import { onStreet } from "../streets";
test("west boulevard supports both lanes and blocks vehicle crossings", () => {
  const west = southRoad(true);
  const height = surface(west);
  for (let x = -360; x >= -1190; x -= 5) {
    const z = 430.11 - (x + 350.485) * 143.89 / 849.515;
    expect(touchesMedian(x,z,0,"car")).toBe(true);
    expect(touchesMedian(x,z,0,"walk")).toBe(false);
    for (const offset of [-8,8]) {
      expect(onStreet(x,z+offset)).toBe(true);
      expect(Number.isFinite(height(x,z+offset))).toBe(true);
      expect(touchesMedian(x,z+offset,0,"bike")).toBe(false);
    }
  }
  const paint = (west.getObjectByName("WestRoadLanePaint") as Mesh).geometry.attributes.position;
  for(let i=0;i<paint.count;i++){
    if(paint.getX(i)<-1197) continue;
    const gap=paint.getY(i)-height(paint.getX(i),paint.getZ(i))!;
    if(!(gap>0.002 && gap<0.16)) throw Error(JSON.stringify({i,gap}));
  }
});
