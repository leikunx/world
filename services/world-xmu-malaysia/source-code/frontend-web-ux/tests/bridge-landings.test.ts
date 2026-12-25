import { expect, test } from "bun:test";
import { Finish, Model } from "../src/kit";
import { bridge, bridgeLength, land, shoreDistance } from "../src/landform";
import { navigation } from "../src/navigation";
import { plantSchedule } from "../src/planting";
import { inverse, local, origin } from "../src/survey";
import { waterfront } from "../src/waterfront";

const data = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const { plants, obstacles } = plantSchedule(data);
const nav = navigation(obstacles);

test("004 nearby planks and the distant deck share a dark neutral finish", () => {
  let surface = 0;
  const tones = new Set<number>();
  class Probe extends Model {
    pose = origin;
    override frame(p = origin) {
      this.pose = p;
    }
    override place(...args: Parameters<Model["place"]>) {
      const [, , , , , h, , paint, finish] = args;
      if (this.pose !== bridge || finish !== Finish.Wood) return;
      for (const value of typeof paint === "number" ? [paint] : paint) {
        const r = (value >> 16) & 255,
          g = (value >> 8) & 255,
          b = value & 255;
        expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(20);
        expect(Math.max(r, g, b)).toBeLessThan(125);
        tones.add(value);
      }
      if (h < 0.06) surface++;
    }
  }
  waterfront(new Probe());
  expect(surface).toBeGreaterThan(200);
  expect(tones.size).toBeGreaterThan(4);
});

test("044 and 045 shaded bridge returns keep the approach and railing clear", () => {
  for (const side of [-1, 1]) {
    for (const edge of [-1, 1]) {
      const crowns = plants.filter((p) => {
        const q = inverse(bridge, p);
        return (
          p.type === "rain" &&
          side * q.x > 15 &&
          side * q.x < 29 &&
          edge * q.z > 2.7 &&
          edge * q.z < 9
        );
      });
      expect(crowns.length).toBeGreaterThan(0);
      for (const p of crowns) {
        expect(shoreDistance(p.x, p.z)).toBeGreaterThan(1.45);
        expect(p.y).toBeCloseTo(land(p.x, p.z), 4);
        expect(nav.walk(p.x, p.z)).toBe(false);
      }
    }
    for (let x = 0; x <= 27; x += 0.2)
      for (const z of [-1.05, 0, 1.05]) {
        const p = local(bridge, side * x, z);
        expect(nav.walk(p.x, p.z, 0.46)).toBe(true);
      }
    for (const z of [-2.44, 2.44]) {
      const p = local(bridge, side * (bridgeLength / 2 - 0.1), z);
      expect(nav.walk(p.x, p.z)).toBe(false);
    }
  }
});

test("043 the sports centre shore keeps the low planting below the walker's sightline", () => {
  const shrubs = plants.filter(
    (p) => p.type === "bush" && p.x > 122 && p.x < 148 && p.z < -81 && p.z > -94,
  );
  expect(shrubs.length).toBeGreaterThan(4);
  expect(shrubs.every((p) => p.size < 1.28)).toBe(true);
  for (const [x, z] of [
    [125, -88],
    [133, -87],
    [140, -85.6],
    [145, -84.87],
  ] as const) {
    expect(nav.walk(x, z, 0.46)).toBe(true);
  }
});

test("043 keeps the high canopy on the lawn side and a clear bank at the bend", () => {
  const verge = plants.filter((p) => p.x >= 103 && p.x <= 155 && p.z >= -102 && p.z <= -78);
  const palms = verge.filter((p) => p.type === "palm" && shoreDistance(p.x, p.z) < 9);
  expect(palms.length).toBeGreaterThanOrEqual(2);
  for (const p of palms) {
    expect(shoreDistance(p.x, p.z)).toBeGreaterThan(6);
    expect(p.y).toBeCloseTo(land(p.x, p.z), 4);
    expect(nav.walk(p.x, p.z)).toBe(false);
  }
  const edge = verge.filter((p) => p.type === "bush" && shoreDistance(p.x, p.z) < 5);
  expect(edge.length).toBeGreaterThan(6);
  expect(edge.every((p) => p.size < 1.28)).toBe(true);
  // Follow the tangent back from the turn. The path stays open even
  // for a player walking close to the inland edge.
  for (let i = 0; i < 50; i++) {
    const x = 125 - i * 0.2,
      z = -88 - i * 0.047;
    for (const side of [-0.5, 0, 0.5]) expect(nav.walk(x, z + side, 0.46)).toBe(true);
  }
});
