import { test, expect } from "bun:test";
import { Group, Vector3 } from "three";
import { dewang, kunluan } from "../survey-buildings";
import { surface } from "../play";
import { elevation } from "../elevation";
test("XA02 steps reach the doors below the balcony while piers block walking", async () => {
  const model = new Group();
  const bay = await Bun.file(
    new URL("../../../models/Dewang-v4-white.glb", import.meta.url),
  ).arrayBuffer();
  model.add(await dewang(bay));
  model.add(
    await kunluan(
      await Bun.file(new URL("../../../models/Kunluan-white.glb", import.meta.url)).arrayBuffer(),
    ),
  );
  const sample = surface(model);
  const base = elevation(-67, 89);
  const root = model.getObjectByName("DewangSurvey")!;
  expect(root.userData.version).toBe("Sculta V4");
  function height(x: number, z: number) {
    const p = root.localToWorld(new Vector3(x, 0, z));
    const h = sample(p.x, p.z);
    expect(h).not.toBeNull();
    return h! - base;
  }
  for (const x of [-8, 0, 8]) {
    let last = height(x, 61.2);
    expect(last).toBeLessThan(0.22);
    for (let i = 1; i <= 180; i++) {
      const h = height(x, 61.2 - i / 10);
      expect(Math.abs(h - last)).toBeLessThan(0.22);
      last = h;
    }
    expect(last).toBeCloseTo(4.47, 1);
  }
  expect(height(0, 41)).toBeCloseTo(4.47, 1);
  expect(height(5, 44.75)).toBeGreaterThan(11);
  expect(height(0, 0)).toBeGreaterThan(38);
  const college = model.getObjectByName("KunluanSurvey")!;
  expect(college).toBeDefined();
  const ground = elevation(69, 82);
  expect(sample(69, 82)).toBeNull();
  for (const side of [-1, 1]) {
    const at = (x: number, z: number) => {
      const p = college.localToWorld(new Vector3(x, 0, z));
      return sample(p.x, p.z);
    };
    expect(at(0, side * 34)).toBeNull();
    expect(at(side * 31, 0)! - ground).toBeGreaterThan(17);
    expect(at(side * 32, 34)! - ground).toBeCloseTo(8.38, 1);
    expect(at(0, side * 67)! - ground).toBeGreaterThan(17);
  }
});
