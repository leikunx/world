import { expect, test } from "bun:test";
import { d6, d6Entrance, inverse, local, offset } from "../../src/survey";
import { diningBays, hostels, parked } from "../../src/districts";
import { plantSchedule } from "../../src/planting";
import { navigation } from "../../src/navigation";
import { canFollow } from "../../src/footpath";
import { findPlace } from "../../src/places";

const approach = offset(d6, 0, 0, -Math.PI / 2);
const { plants, obstacles } = plantSchedule(
  await Bun.file(new URL("../../src/assets/planting.bin", import.meta.url)).arrayBuffer(),
);

test("007 · VT004 and VT162 put the student entrance between D3 and D4, opposite the east car park", () => {
  const [d3, d4] = hostels.slice(2, 4).map((b) => inverse(d6Entrance, b.base));
  expect(d3!.x).toBeGreaterThan(0);
  expect(d4!.x).toBeLessThan(0);
  for (const room of [d3!, d4!]) expect(room.z).toBeGreaterThan(55);
  const spawn = inverse(approach, findPlace("D6")!.spawn);
  expect(spawn.x).toBeCloseTo(0, 4);
  expect(spawn.z).toBeGreaterThan(41);
});

test("056 · the brick approach crosses the outer parking strip uninterrupted", () => {
  const nav = navigation(obstacles);
  for (const x of [-3.5, 0, 3.5]) {
    const path = (z: number) => local(approach, x, z);
    expect(canFollow(nav, path(48.8), path(32.78), 0.58)).toBe(true);
  }
  for (const bay of diningBays.filter((b) => parked.includes(b))) {
    const p = inverse(approach, bay);
    if (p.z > 30) expect(Math.abs(p.x)).toBeGreaterThan(5);
  }
});

test("027–030 · the rain trees stand beyond the near parking spaces, leaving the diagonal forecourt open", () => {
  const behind = plants
    .filter((p) => p.type === "rain" && p.size > 4 && p.y < 2)
    .map((p) => ({ ...inverse(approach, p), width: p.width }))
    .filter((p) => p.z > 38 && p.z < 51 && Math.abs(p.x) < 29);
  expect(behind.filter((p) => Math.abs(p.x) - p.width < 5)).toHaveLength(0);
  for (const side of [-1, 1]) expect(behind.filter((p) => p.x * side > 10)).not.toHaveLength(0);
});

test("007 · the low gridded canopy is in front of the two upper roof housings", async () => {
  const { Model, readComponents } = await import("../../src/kit");
  const { dining } = await import("../../src/residences");
  const { Mesh, MeshBasicMaterial, Raycaster, Vector3 } = await import("three");
  const model = new Model();
  dining(model);
  const material = new MeshBasicMaterial();
  const { root } = model.build(
    await readComponents(
      await Bun.file(new URL("../../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
    ),
    material,
  );
  const nav = navigation(obstacles);
  const top = (x: number, z: number) => {
    const p = local(d6, x, z);
    const y = new Raycaster(new Vector3(p.x, 30, p.z), new Vector3(0, -1, 0)).intersectObject(
      root,
      true,
    )[0]!.point.y;
    expect(nav.air(p.x, p.z, y - 0.07)).toBe(false);
    expect(nav.air(p.x, p.z, y + 0.56)).toBe(true);
    return y;
  };
  try {
    for (const side of [-1, 1]) {
      const lower = top(-6, side * 8.36);
      const raised = top(11.84, side * 8.36);
      expect(raised - lower).toBeGreaterThan(2);
      expect(top(11.84, 0)).toBeLessThan(raised - 1.75);
    }
    expect(top(-6, 0)).toBeGreaterThan(top(-6, 1));
  } finally {
    root.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    material.dispose();
  }
});
