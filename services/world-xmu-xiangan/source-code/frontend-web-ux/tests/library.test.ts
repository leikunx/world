import { test, expect } from "bun:test";
import { Group, Scene, Vector3 } from "three";
import { library } from "../library";
import { surface } from "../play";
import { elevation } from "../elevation";
test("XA02 steps reach the doors below the balcony while piers block walking", async () => {
  const model = new Group();
  const bay = await Bun.file(
    new URL("../../../models/library-bay.glb", import.meta.url),
  ).arrayBuffer();
  await library(model, new Scene(), Buffer.from(bay).toString("base64"));
  const sample = surface(model);
  const base = elevation(-67, 89);
  for (let i = 0; i < 8; i++)
    expect(sample(-67, 143 + i * 0.64)! - base).toBeCloseTo(1.24 - i * 0.15);
  for (let i = 0; i <= 16; i++) expect(sample(-67, 139 + i * 0.25)! - base).toBeCloseTo(1.24);
  expect(sample(-67 + 15 * Math.sin(0.176), 129 + 15 * Math.cos(0.176))! - base).toBeGreaterThan(7);
  expect(sample(-67, 89)! - base).toBeCloseTo(0.44);
  // Courtyards run between successive east-west wings. Kunluan has three
  // transverse wings (its centre is built), Xuewu and Wenxuan have four.
  for (const [name, rows, openings] of [
    ["Wenxuan", [-51.41, -17.14, 17.14, 51.41], [-34, 0, 34]],
    ["Kunluan", [-60.6, 0, 60.6], [-30, 30]],
    ["Xuewu", [-62.78, -20.93, 20.93, 62.78], [-42, 0, 42]],
  ] as const) {
    const college = model.getObjectByName(name)!;
    expect(college).toBeDefined();
    function probe(z: number) {
      const p = college.localToWorld(new Vector3(0, 0, z));
      return sample(p.x, p.z);
    }
    for (const z of openings) expect(probe(z), name).toBeNull();
    for (const z of rows) expect(probe(z)! - college.position.y, name).toBeGreaterThan(17);
  }
});
