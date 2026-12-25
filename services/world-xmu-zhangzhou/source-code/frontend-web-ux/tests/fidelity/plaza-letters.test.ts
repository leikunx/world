import { expect, test } from "bun:test";
import { flowerBanks } from "../../src/beds";
import { Land, decode } from "../../src/land";
import { Navigation } from "../../src/navigation";
import { messages, plazaLetters } from "../../src/plaza-letters";
import model from "../../../../data/survey/plaza-letters.json";

test("108/109 face the gate, retain all twelve solid letters and their open counters", () => {
  const obj = plazaLetters();
  const g = obj.geometry;
  const pos = g.getAttribute("position"),
    normal = g.getAttribute("normal");
  const order = [...messages.join("")] as (keyof typeof model.profiles)[];
  expect(obj.name).toBe("弘扬嘉庚精神 奋进一流征程");
  expect(new Set(order).size).toBe(12);
  let first = 0;
  for (const [i, ch] of order.entries()) {
    const bank = flowerBanks[Math.floor(i / 6)]!;
    const { xy, tri, rim } = model.profiles[ch];
    expect(new Set(Array.from(tri)).size).toBe(xy.length / 2);
    const centre = bank.x + ((i % 6) - 2.5) * 1.417;
    let area = 0,
      low = 100,
      high = -100;
    for (let k = 0; k < xy.length / 2; k++) {
      const x = pos.getX(first + k),
        y = pos.getY(first + k);
      expect(Math.abs(x - centre)).toBeLessThan(0.55);
      expect(pos.getZ(first + k)).toBeCloseTo(bank.z - 0.196, 4);
      expect(normal.getZ(first + k)).toBeGreaterThan(0.99);
      expect(normal.getZ(first + k + xy.length / 2)).toBeLessThan(-0.99);
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    for (let k = 0; k < tri.length; k += 3) {
      const a = tri[k]! * 2,
        b = tri[k + 1]! * 2,
        c = tri[k + 2]! * 2;
      const cross =
        (xy[b]! - xy[a]!) * (xy[c + 1]! - xy[a + 1]!) -
        (xy[b + 1]! - xy[a + 1]!) * (xy[c]! - xy[a]!);
      expect(cross).toBeGreaterThan(0);
      area += cross / 2;
    }
    expect(area).toBeGreaterThan(1100);
    expect(area).toBeLessThan(5900);
    expect(low).toBeGreaterThan(1.03);
    expect(high).toBeLessThan(2.2);
    first += xy.length + rim.length * 2 + 16;
  }
  expect(pos.count).toBe(first);
  g.dispose();
  obj.material.dispose();
});

test("108/109 a low camera and flight cannot pass through either backboard", async () => {
  const land = new Land(
    decode(await Bun.file(new URL("../../src/assets/land.bin", import.meta.url)).arrayBuffer()),
  );
  const nav = new Navigation(land);
  for (const p of flowerBanks) {
    for (let i = 0; i < 6; i++) {
      const x = p.x + (i - 2.5) * 1.417;
      expect(nav.canFly(x, p.z - 0.285, 1.08)).toBe(false);
      expect(nav.cameraClear(x, 0.93, p.z - 0.285)).toBe(false);
      expect(nav.cameraClear(x, 1.635, p.z - 0.285)).toBe(false);
      expect(nav.canFly(x, p.z - 0.285, 2.3)).toBe(true);
    }
    for (let u = -p.w / 2; u < p.w / 2; u += 0.1) {
      expect(nav.support(p.x + u, p.z, 0)).toBeNull();
      expect(nav.support(p.x + u, p.z - 1.93, 0)).toBe(0);
      expect(nav.support(p.x + u, p.z + 1.93, 0)).toBe(0);
    }
  }
});
