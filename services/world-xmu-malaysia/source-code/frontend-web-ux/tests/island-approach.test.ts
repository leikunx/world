import { expect, test } from "bun:test";
import { islandApproach } from "../src/paving";
import { plantSchedule } from "../src/planting";
import { navigation } from "../src/navigation";
import { support } from "../src/landform";

const bin = await Bun.file(new URL("../src/assets/planting.bin", import.meta.url)).arrayBuffer();
const nav = navigation(plantSchedule(bin).obstacles);
test("047 the tapered brick walk joins the terrace to the upper palm path", () => {
  const widths = islandApproach.map(([, a, b]) => b - a);
  expect(widths[0]).toBeGreaterThan(8);
  expect(widths.at(-1)).toBeLessThan(4.5);
  for (let i = 1; i < islandApproach.length; i++) {
    const [x, a, b] = islandApproach[i - 1]!,
      [u, l, r] = islandApproach[i]!;
    expect(r - l).toBeLessThan(b - a);
    expect(r - l).toBeGreaterThan(3);
    for (const lane of [0.25, 0.5, 0.75]) {
      let y = support(x, a + lane * (b - a));
      for (let j = 0; j <= 20; j++) {
        const t = j / 20;
        const X = x + (u - x) * t;
        const Z = (a + lane * (b - a)) * (1 - t) + (l + lane * (r - l)) * t;
        expect(nav.walk(X, Z, 0.46)).toBe(true);
        const h = support(X, Z);
        expect(Math.abs(h - y)).toBeLessThan(0.105);
        y = h;
      }
    }
  }
});

test("047 hedge follows the upper drain and leaves the lower turn into the lawn open", () => {
  const hedge = plantSchedule(bin).plants.filter(
    (p) => p.type === "hedge" && p.x < -43 && p.x > -54 && p.z < -274 && p.z > -280,
  );
  expect(hedge.length).toBeGreaterThan(11);
  for (const p of hedge) {
    expect(p.size).toBeLessThan(1.26);
    expect(nav.walk(p.x, p.z)).toBe(false);
  }
  // R03 crosses the lower edge of the planting. Both directions share it.
  for (let i = 0; i <= 90; i++) {
    const t = i / 90;
    const x = -40 - 18 * t,
      z = -276 + 7 * t;
    for (const side of [-0.6, 0, 0.6]) expect(nav.walk(x, z + side, 0.46)).toBe(true);
  }
});
