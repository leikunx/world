import { test, expect } from "bun:test";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshStandardMaterial } from "three";
import { gradeCampus } from "../terrain";
import { surface } from "../ground";
import { extendCampus } from "../extension";
test("graded campus connects the pool photo station to both sides of the steps", async () => {
  const source = new URL("../../../models/campus.glb", import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(source).arrayBuffer(), "");
  gradeCampus(scene);
  extendCampus(scene, () => new MeshStandardMaterial());
  const floor = surface(scene);
  const { walkFloor } = floor;
  for (const x of [-8.5, 0, 8.5]) {
    for (const z of [-488.25, -488.5, -488.9]) {
      const low = walkFloor(x, z);
      const high = floor(x, z);
      expect(low).not.toBeNull();
      expect(high).not.toBeNull();
      expect(high! - low!).toBeGreaterThan(8);
    }
  }
  for (let z = -459; z >= -466; z -= 0.25) {
    let prev = walkFloor(-12.25, z);
    for (let x = -12; x <= 12.25; x += 0.25) {
      const h = walkFloor(x, z);
      if (h == null || prev == null || Math.abs(h - prev) > 0.08)
        throw Error(JSON.stringify({ x, z, h, prev }));
      prev = h;
    }
  }
  for (const x of [-8.5, -5, 0, 5, 8.5]) {
    let last: number | null = null;
    for (let z = -452; z >= -490.75; z -= 0.25) {
      const h = walkFloor(x, z);
      if (h == null || (last != null && Math.abs(last - h) > (z > -465 ? 0.08 : 0.2)))
        throw Error(JSON.stringify({ x, z, h, last }));
      last = h;
    }
    expect(last).toBeCloseTo(scene.userData.elevation(0, -562) + 0.45, 2);
  }
}, 20000);
