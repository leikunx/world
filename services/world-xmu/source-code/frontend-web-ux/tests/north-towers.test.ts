import { campusGates } from "../src/pages/home/campus-gates";
import { gatePoint } from "../src/pages/home/gates";
import entry from "../../../data/survey/inscriptions/HaiyunNorth.json" with { type: "json" };
import { expect, test } from "bun:test";
import { Scene, Vector3 } from "three";
import { Game } from "../src/pages/home/game";
import { Campus, cube } from "../src/pages/home/campus";
import {
  blockOutline,
  eastPaths,
  northGate,
  northFloors,
  northHousing,
  secondPhase,
  staffPlan,
  terraceTowers,
} from "../src/pages/home/east-plan";
import { northTowers } from "../src/pages/home/north-towers";
import { distanceToSegment, inside } from "../src/pages/home/geography";
import { perimeterLines } from "../src/pages/home/perimeter-lines";
import { terrainHeight, tunnelFloor, tunnelYaw, tunnelZ } from "../src/pages/home/relief";
import { haiyunPortal } from "../src/pages/home/furong-portal";

test("all additional roof projections stay inside their own compound and clear both drives", () => {
  const clusters = ["教工区一期", "教工区二期"].map((d) =>
    perimeterLines.filter((f) => f.district === d).flatMap((f) => f.points),
  );
  expect(staffPlan.length).toBe(6);
  expect(northHousing.length).toBe(13);
  const c = new Campus(new Scene(), new Game());
  c.place(37.1, -42, 0.6);
  c.base = 0.8;
  c.lot = "testing";
  c.rooftop = true;
  northTowers(c, terrainHeight);
  expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop]).toEqual([
    37.1,
    -42,
    0.6,
    0.8,
    "testing",
    true,
  ]);
  expect(c.game.obstacles).toHaveLength(7);
  const roofs = c.bins.get(cube)!.filter((item) => item.rooftop);
  for (let i = staffPlan.length; i < northHousing.length; i++) {
    const lot = northHousing[i]!;
    const [x, z, theta, w, d] = lot;
    expect(c.game.solid(x, z, 0.33)).toBe(true);
    expect(c.game.obstacles.find((o) => o.x === x && o.z === z)?.newFootprint).toBeTrue();
    expect(
      roofs.some(
        ({ matrix: m }) =>
          Math.abs(m.elements[12] - x) < 0.01 &&
          Math.abs(m.elements[14] - z) < 0.01 &&
          Math.abs(m.elements[13] - (terrainHeight(x, z) + northFloors(i) * 3.1 + 0.12)) < 0.01,
      ),
    ).toBeTrue();
    const side = secondPhase(i) ? 1 : 0;
    for (const [a, b] of blockOutline([x, z, theta, w + 0.64, d + 0.6])) {
      expect(inside(clusters[side]!, a, b), String(i + 1)).toBeTrue();
      for (let j = 0; j < northHousing.length; j++)
        if (j !== i) expect(inside(blockOutline(northHousing[j]!), a, b)).toBeFalse();
    }
    for (const [a, b] of blockOutline(lot)) {
      for (const way of eastPaths)
        for (let k = 1; k < way.length; k++)
          expect(
            distanceToSegment(a, b, way[k - 1]!, way[k]!),
            "Drive at N" + (i + 1),
          ).toBeGreaterThan(4.75);
    }
  }
  for (const way of eastPaths)
    for (let i = 1; i < way.length; i++) {
      const [a, b] = way[i - 1]!,
        [x, z] = way[i]!;
      const count = Math.ceil(Math.hypot(a - x, b - z) * 2);
      for (let k = 0; k <= count; k++)
        expect(c.game.solid(a + ((x - a) * k) / count, b + ((z - b) * k) / count, 4.2)).toBeFalse();
    }
});

test("the east exit shelter clears sightlines to the three distant residential roofs", () => {
  const c = new Campus(new Scene(), new Game());
  c.place(805.4, tunnelZ(805.4), tunnelYaw + Math.PI / 2);
  c.base = tunnelFloor;
  haiyunPortal(c);
  const roof = c.bins
    .get(cube)!
    .filter((p) => p.rooftop && p.matrix.elements[13] > tunnelFloor + 2.36);
  expect(roof).toHaveLength(2);
  const eye = new Vector3(805.1, tunnelFloor + 1.46, -186.279);
  const far = terraceTowers.filter(([x]) => x > 1000);
  expect(far).toHaveLength(3);
  for (const lot of far) {
    const [x, z] = lot;
    const h = terrainHeight(x, z) + northFloors(northHousing.indexOf(lot)) * 3.1;
    const target = new Vector3(x, h - 2 * 3.1, z);
    for (const { matrix } of roof) {
      const inv = matrix.clone().invert();
      const head = eye.clone().applyMatrix4(inv),
        ray = target.clone().applyMatrix4(inv).sub(head);
      // Both edges and the ridge, in coordinates of the sloping roof.
      for (const v of [-0.5, 0.5]) {
        const t = (v - head.z) / ray.z;
        if (Math.abs(head.x + ray.x * t) < 0.5) expect(head.y + ray.y * t).toBeGreaterThan(0.5);
      }
    }
  }
});

test("the two inset wickets swing inwards and leave three open lanes at the north gate", () => {
  const scene = new Scene();
  const g = new Game();
  const c = new Campus(scene, g);
  campusGates(c);
  const plate = scene.getObjectByName("HaiyunNorth")!;
  const face = gatePoint(northGate, 6.178, 0.362);
  expect(plate.position.x).toBeCloseTo(face.x, 4);
  expect(plate.position.z).toBeCloseTo(face.z, 4);
  expect(plate.rotation.y).toBeCloseTo(northGate.yaw);
  expect(entry.reading).toEqual("入口");
  const [top, bottom, hole] = entry.rings;
  expect(Math.max(...top!.map((p) => p[1]!))).toBeLessThan(Math.min(...bottom!.map((p) => p[1]!)));
  for (const [x, y] of hole!) expect(inside(bottom! as [number, number][], x!, y!)).toBeTrue();
  const blocked = (u: number, v: number, r: number) => {
    const p = gatePoint(northGate, u, v);
    return g.solid(p.x, p.z, r);
  };
  for (let v = -5; v <= 8; v += 0.12) {
    expect(blocked(0, v, 1.2)).toBeFalse();
    for (const sign of [-1, 1]) expect(blocked(sign * 4.91, v, 0.36)).toBeFalse();
  }
  for (const sign of [-1, 1]) {
    expect(blocked(sign * 5.71, -0.8, 0.08)).toBeTrue();
    expect(blocked(sign * 5.71, 0.8, 0.08)).toBeFalse();
    for (let i = 0; i <= 28; i++) {
      const t = (i * Math.PI) / 56;
      expect(
        blocked(sign * (9.38 - 2.38 * Math.cos(t)), 0.63 + 2.38 * Math.sin(t), 0.06),
      ).toBeTrue();
    }
  }
});
