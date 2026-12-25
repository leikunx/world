import { expect, test } from "bun:test";
import * as T from "three";
import basin from "../../src/gate-basin.json";
import { gatehouses } from "../../src/gatehouses";
import { Model, readComponents } from "../../src/kit";
import { navigation } from "../../src/navigation";
import { plantSchedule } from "../../src/planting";
import { nameStone, rise } from "../../src/survey";

import { castName, castCharacters } from "../../src/gate-letters";
import { streams } from "../../src/gate-water";
import { campusTitle } from "../../src/memorial";

const plan = await Bun.file(
  new URL("../../src/assets/planting.bin", import.meta.url),
).arrayBuffer();
const plants = plantSchedule(plan);
const nav = navigation(plants.obstacles);
const model = new Model();
gatehouses(model);
const parts = await readComponents(
  await Bun.file(new URL("../../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
const { root } = model.build(parts, new T.MeshBasicMaterial());
function top(x: number, z: number) {
  const ray = new T.Raycaster(
    new T.Vector3(x, 3 - rise, z + nameStone.z),
    new T.Vector3(0, -1, 0),
    0,
    3.05,
  );
  return (ray.intersectObject(root, true)[0]?.point.y ?? -100) + rise;
}

test("031 | a treeless pool separates the solid inscription from its raised oval coping", () => {
  const submerged = plants.plants.filter(
    ({ x, z }) => (x / basin.radiusX) ** 2 + ((z - nameStone.z) / basin.radiusZ) ** 2 < 1,
  );
  expect(submerged).toHaveLength(0);
  // Production c035c711826f, filtered only by the same oval. Check the
  // positions and visual seeds of every flower outside the water.
  const flowers = plants.plants.filter((p) => p.type === "flower");
  expect(flowers).toHaveLength(90);
  // Bun 1.4.2 serializes the computed coordinates differently on Windows x64.
  // Replayed c035c711826f on that platform with its own planting.bin and
  // filtered only the oval above. Require the exact digest for this host.
  const expected =
    process.platform === "win32" && process.arch === "x64"
      ? "f01f9ce5813add500bbb7d1aa72f793d35e8e84aea9b1eb1f50c10a34e655725"
      : "03940a4f87300c9faffc11653beef70c1a59b467607db1c240ba76587fe5d9d3";
  expect(new Bun.CryptoHasher("sha256").update(JSON.stringify(flowers)).digest("hex")).toBe(
    expected,
  );
});
test("031 | the single grey slab has a straight top and a matching flight ceiling", () => {
  for (const x of [-2.99, -1, 0, 1, 2.99]) {
    expect(top(x, 0)).toBeCloseTo(basin.height, 3);
    expect(nav.air(x, nameStone.z, basin.height - rise - 0.02)).toBe(false);
    expect(nav.air(x, nameStone.z, basin.height - rise + 0.24)).toBe(true);
  }
});
test("031 | each bubbler clears the stone and rim, behind and in front, inside the walking boundary", () => {
  for (let i = 0; i < basin.count; i++) {
    const a = ((i + 0.08) * Math.PI * 2) / basin.count,
      x = Math.sin(a),
      z = Math.cos(a);
    const px = x * basin.jetX,
      pz = z * basin.jetZ;
    expect(
      Math.hypot(
        Math.max(0, Math.abs(px) - basin.width / 2),
        Math.max(0, Math.abs(pz) - basin.depth / 2),
      ),
    ).toBeGreaterThan(0.27);
    expect(
      Math.hypot((Math.abs(px) + 0.2) / basin.waterX, (Math.abs(pz) + 0.2) / basin.waterZ),
    ).toBeLessThan(1);
    expect(top(px, pz)).toBeLessThanOrEqual(basin.water + 0.002);
    expect(top(px, pz)).toBeGreaterThan(basin.water - 0.04);
    expect(
      top((x * (basin.radiusX + basin.waterX)) / 2, (z * (basin.radiusZ + basin.waterZ)) / 2),
    ).toBeCloseTo(basin.lip, 3);
    expect(nav.walk(px, nameStone.z + pz)).toBe(false);
  }
});

test("031 | raised characters are upright, on the road side and below the English capitals", () => {
  expect(castName).toBe("厦門大學 馬來西亞分校");
  expect(campusTitle).toBe("XIAMEN UNIVERSITY MALAYSIA");
  const g = castCharacters();
  g.computeBoundingBox();
  const box = g.boundingBox!;
  expect(box.max.y + 0.701).toBeLessThan(0.96);
  expect(box.min.y + 0.701).toBeGreaterThan(0.46);
  expect(box.max.z).toBeGreaterThan(0.025);
  expect(box.min.z).toBeLessThan(0);
  expect(box.max.x - box.min.x).toBeGreaterThan(4.1);
  const n = g.getAttribute("normal");
  let front = 0,
    side = 0,
    back = 0;
  for (let i = 0; i < n.count; i++) {
    if (n.getZ(i) > 0.99) front++;
    else if (n.getZ(i) < -0.99) back++;
    else side++;
  }
  expect(back).toBe(0);
  expect(front).toBeGreaterThan(900);
  expect(side).toBeGreaterThan(front);
});

test("031 | both particle budgets keep the same outlets and every ballistic landing stays in the pool", () => {
  for (const small of [true, false]) {
    const g = streams(small),
      a = g.getAttribute("position"),
      s = g.getAttribute("stream");
    const jets = new Set<string>();
    let minGap = 100,
      maxReach = 0,
      maxHeight = 0;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        z = a.getZ(i),
        v = s.getY(i);
      jets.add(x + "," + z);
      const x1 = x + (s.getX(i) * 2 * v) / 9.81,
        z1 = z + (s.getZ(i) * 2 * v) / 9.81;
      maxReach = Math.max(maxReach, Math.hypot(x1 / basin.waterX, z1 / basin.waterZ));
      maxHeight = Math.max(maxHeight, (v * v) / 19.62);
      minGap = Math.min(
        minGap,
        Math.max(Math.abs(x1) - basin.width / 2, Math.abs(z1) - basin.depth / 2),
      );
    }
    expect(jets.size).toBe(basin.count);
    expect(minGap).toBeGreaterThan(0.02);
    expect(maxReach).toBeLessThan(0.99);
    expect(maxHeight).toBeGreaterThan(0.1);
    expect(maxHeight).toBeLessThan(0.16);
  }
});
