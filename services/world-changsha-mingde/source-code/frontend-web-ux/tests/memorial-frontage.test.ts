import { expect, test } from "bun:test";
import { MeshBasicMaterial } from "three";
import { memorialFrontage } from "../src/court-art";
import { laterBend } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial, surface } from "../src/navigation";
import { wallRoad } from "../src/wall-plan";

test("the raised sidewalk, drain and road marking end short of both junctions", () => {
  const materials = Object.fromEntries(
    ["plain", "asphalt", "paving", "stone", "mark"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  const { west, east, north, south, top, curbTop, walkTop } = wallRoad;
  expect(west).toBeGreaterThan(70.5);
  expect(east).toBeLessThan(105);
  for (const low of [true, false]) {
    const b = new Builder({ materials } as unknown as Library, low);
    memorialFrontage(b);
    function parts(material: string) {
      return [...b.items.values()].find((item) => item.mat.name === material)!.matrices;
    }
    for (const { elements: m } of [...b.items.values()].flatMap((item) => item.matrices)) {
      expect(m[12] - m[0] / 2).toBeGreaterThanOrEqual(west - 1e-8);
      expect(m[12] + m[0] / 2).toBeLessThanOrEqual(east + 1e-8);
    }
    const [road] = parts("asphalt");
    expect(road!.elements[13] + road!.elements[5] / 2).toBeCloseTo(top, 5);
    const [walk] = parts("paving");
    expect(walk!.elements[13] + walk!.elements[5] / 2).toBeCloseTo(walkTop, 5);
    const [curb, cap] = parts("stone");
    expect(curb!.elements[0]).toBe(east - west);
    expect(cap!.elements[13] + cap!.elements[5] / 2).toBeCloseTo(curbTop, 5);
    expect(curbTop - top).toBeGreaterThan(0.12);
    const [mark] = parts("mark");
    const [drain] = parts("plain");
    expect(mark!.elements[14] - mark!.elements[10] / 2).toBeGreaterThan(
      drain!.elements[14] + drain!.elements[10] / 2,
    );
    expect(mark!.elements[14] + mark!.elements[10] / 2).toBeLessThan(south);
    expect(drain!.elements[14] - drain!.elements[10] / 2).toBeGreaterThan(north);
  }
});

test("a walker can follow the full frontage and step between the road and sidewalk", () => {
  if (!laterBend) return;
  const { west, east, north, top, curbTop, walkTop } = wallRoad;
  const st = initial();
  for (let x = west + 0.125; x < east; x += 0.25) {
    expect(surface(x, north + 0.3)).toBe(top);
    expect(surface(x, north - 0.09)).toBe(curbTop);
    expect(surface(x, north - 0.65)).toBe(walkTop);
    for (let offset = 0.35; offset >= -0.65; offset -= 0.05) {
      expect(footstep(st, x, north + offset)).toBeTrue();
    }
  }
  for (const x of [68.8, 108.45]) {
    expect(allowed(x, -101.6)).toBeTrue();
    expect(surface(x, north - 0.09)).not.toBe(curbTop);
  }
});
