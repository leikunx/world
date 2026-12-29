import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { base, frame, level, west } from "../src/pages/home/arts/axes";
import { Site } from "../src/pages/home/arts/frame";
import { house } from "../src/pages/home/arts/auditorium";
import { chairRows, chairs, hallAt, nearestChair } from "../src/pages/home/arts/chair-plan";

// 426 · 院庆背面图一与装修空席图二分别给出斜向、收窄和两条独立过道。
const main = chairs.filter((c) => c.hall === "main");
const stage = frame(west, 14, 10.85);
const floor = base + level(1) + 0.6;
const rear = base + level(2);
const game = new Game();
const site = new Site(Campus.forWorld(new Scene(), game, false));
house(site);

test("426 · the whole 5 × 23 cm base of each wing support rests on its own tread", () => {
  const unsupported: string[] = [];
  for (const row of chairRows) {
    const first = row.seats[0]!;
    if (first.section !== "left" && first.section !== "right") continue;
    for (let j = 0; j <= row.seats.length; j++) {
      const axis = (j - row.seats.length / 2) * row.pitch;
      for (const dx of [-0.025, 0, 0.025]) {
        for (const depth of [-0.072, 0.043, 0.158]) {
          const p = frame(row.axes, axis + dx, depth);
          const y = site.floor.sample(p.x, p.z, 3)?.y;
          if (y === undefined || Math.abs(y - row.y) > 0.0001) {
            unsupported.push(first.section + "-" + first.row + "-" + j);
          }
        }
      }
    }
  }
  expect([...new Set(unsupported)]).toEqual([]);
});

for (const sign of [-1, 1]) {
  const section = sign === 1 ? "right" : "left";
  const rows = chairRows.filter((r) => r.seats[0]?.section === section);
  test(`426 · ${section} gallery and rear landing share the nearest same-level seat`, () => {
    for (const depth of [29.42, 29.66, 29.69, 30.25]) {
      const p = frame(west, 14 + sign * 9.31, depth);
      const distance = (c: (typeof main)[number]) => Math.hypot(p.x - c.x, rear - c.y, p.z - c.z);
      const closest = main
        .filter((c) => Math.abs(c.y - rear) < 1e-6)
        .sort((a, b) => distance(a) - distance(b))[0]!;
      expect(closest.section).toBe(depth > 30 ? "centre" : `gallery-${section}`);
      expect(nearestChair("main", p.x, rear, p.z).id).toBe(closest.id);
    }
  });
  test(`426 · ${section} wing narrows to a pair and faces towards the stage`, () => {
    expect(rows[0]!.seats.length).toBeGreaterThan(2);
    expect(rows.at(-1)!.seats.length).toBe(2);
    for (const [i, row] of rows.entries()) {
      const outer = sign === 1 ? row.seats.at(-1)! : row.seats[0]!;
      const inner = sign === 1 ? row.seats[0]! : row.seats.at(-1)!;
      const forward =
        (outer.x - inner.x) * Math.sin(west.yaw) + (outer.z - inner.z) * Math.cos(west.yaw);
      expect(forward).toBeLessThan(0);
      expect(sign * Math.sin(row.axes.yaw - west.yaw)).toBeGreaterThan(0);
      for (let j = 0; j <= row.seats.length; j++) {
        const x = (j - row.seats.length / 2) * row.pitch;
        for (const depth of [-0.071, 0.043, 0.157]) {
          const foot = frame(row.axes, x, depth);
          expect(site.floor.sample(foot.x, foot.z, 3)?.y).toBeCloseTo(row.y, 4);
        }
      }
      if (i) {
        expect(row.seats.length).toBeLessThanOrEqual(rows[i - 1]!.seats.length);
        expect(row.y).toBeGreaterThan(rows[i - 1]!.y);
      }
      for (const seat of row.seats) {
        const front = frame(seat, 0, -0.5);
        const toStage = (p: typeof front | typeof seat) => Math.hypot(stage.x - p.x, stage.z - p.z);
        expect(toStage(front)).toBeLessThan(toStage(seat));
        expect(hallAt(seat.x, seat.y, seat.z)).toBe("main");
        expect(site.floor.blocked(seat.x, seat.z, seat.y + 1.08, seat.y + 1.36, 0.12)).toBe(false);
      }
    }
  });

  test(`426 · ${section} wing enclosure reaches the upper gallery without blocking a seated view`, () => {
    for (const z of [18, 20.3, 22.2, 24.5]) {
      const p = frame(west, 14 + sign * 9.24, z);
      expect(site.floor.blocked(p.x, p.z, rear - 0.67, rear - 0.52, 0.03)).toBe(true);
      const rim = frame(west, 14 + sign * 8.27, z);
      expect(site.floor.blocked(rim.x, rim.z, rear + 1.12, rear + 1.23, 0.02)).toBe(false);
    }
    const balcony = frame(west, 14 + sign * 9.38, 15.1);
    expect(nearestChair("main", balcony.x, rear, balcony.z).section).toBe(
      sign > 0 ? "gallery-right" : "gallery-left",
    );
  });
}

test("426 · using the piano or stage doors does not auto-seat through a gallery slab", () => {
  for (const [u, v] of [
    [9.22, 11.13],
    [4.6, 8.72],
    [23.4, 8.72],
    [14, 13.9],
  ] as const) {
    const p = frame(west, u, v);
    const closest = nearestChair("main", p.x, floor, p.z);
    expect(closest.section.startsWith("gallery")).toBe(false);
    expect(closest.row).toBe(1);
  }
  expect(main).toHaveLength(365);
});
