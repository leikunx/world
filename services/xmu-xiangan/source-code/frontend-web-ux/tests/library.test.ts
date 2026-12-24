import { test, expect } from "bun:test";
import { Group, Scene, Vector3 } from "three";
import { library } from "../library";
import { surface } from "../play";
import { elevation } from "../elevation";
test("XA02 steps reach the doors below the balcony while piers block walking", async () => {
  const model = new Group();
  const bay = await Bun.file(
    new URL("../../../models/Dewang-v4-white.glb", import.meta.url),
  ).arrayBuffer();
  await library(model, new Scene(), bay);
  const sample = surface(model);
  const base = elevation(-67, 89);
  const root = model.getObjectByName("XA02_Dewang")!;
  expect(root.userData.version).toBe("Sculta V4");
  function height(x: number, z: number) {
    const p = root.localToWorld(new Vector3(x,0,z));
    const h = sample(p.x,p.z);
    expect(h).not.toBeNull();
    return h! - base;
  }
  for (const x of [-8,0,8]) {
    let last = height(x,61.2);
    expect(last).toBeLessThan(0.22);
    for (let i=1;i<=180;i++) {
      const h = height(x,61.2-i/10);
      expect(Math.abs(h-last)).toBeLessThan(0.22);
      last=h;
    }
    expect(last).toBeCloseTo(4.47,1);
  }
  expect(height(0,41)).toBeCloseTo(4.47,1);
  expect(height(5,44.75)).toBeGreaterThan(11);
  expect(height(0,0)).toBeGreaterThan(38);
  for (const [name, cx, cz] of [
    ["Wenxuan", -199, 117],
    ["Kunluan", 69, 82],
    ["Xuewu", 177, 91],
  ] as const) {
    const college = model.getObjectByName(name)!;
    expect(college).toBeDefined();
    const ground = elevation(cx, cz);
    expect(sample(cx, cz)).toBeNull();
    for (const side of [-1, 1]) {
      if (name === "Kunluan") {
        const at = (x:number,z:number) => {
          const p = college.localToWorld(new Vector3(x,0,z));
          return sample(p.x,p.z);
        };
        expect(at(0,side*34)).toBeNull();
        expect(at(side*31,0)! - ground).toBeGreaterThan(17);
        expect(at(side*32,34)! - ground).toBeCloseTo(8.38,1);
        expect(at(0,side*67)! - ground).toBeGreaterThan(17);
        continue;
      }
      const dx = name === "Wenxuan" ? 0 : side * 10;
      const dz = name === "Wenxuan" ? side * 10 : 0;
      expect(sample(cx + dx, cz + dz)! - ground).toBeGreaterThan(17);
    }
  }
});
