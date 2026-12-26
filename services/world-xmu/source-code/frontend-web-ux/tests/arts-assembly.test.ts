import { expect, test } from "bun:test";
import { Scene } from "three";
import { artsBuildings, artsSections } from "../src/pages/home/arts";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";

function fixture() {
  const c = new Campus(new Scene(), new Game(), true);
  c.lot = "adjacent";
  c.finishKey = "previous";
  c.base = 7;
  c.rooftop = true;
  c.seed = 37;
  c.place(100, 110, 0.3);
  const state = () =>
    [c.lot, c.finishKey, c.base, c.rooftop, c.seed, c.ox, c.oz, c.axis, c.block] as const;
  const before = state();
  const signs: unknown[] = [];
  let detail = false;
  c.scene.userData.artDetail = (on: boolean) => {
    detail = on;
  };
  c.sign = (...args) => {
    signs.push(args);
  };
  const rooms: string[] = [];
  const visit = (room: { id: string }) => {
    rooms.push(room.id);
  };
  const restore = () => {
    expect(state()).toEqual(before);
    expect(c.block).toBe(before[8]);
    expect(detail).toBe(false);
  };
  return { c, signs, rooms, visit, restore };
}

test("the streamed college has the same ordered room, sign and mesh schedule as a synchronous build", () => {
  const sync = fixture(),
    parts = fixture();
  artsBuildings(sync.c, sync.visit);
  sync.restore();
  let last = 0;
  const work: number[] = [];
  for (const _ of artsSections(parts.c, parts.visit)) {
    work.push(parts.rooms.length - last);
    last = parts.rooms.length;
  }
  parts.restore();
  expect(parts.rooms).toEqual(sync.rooms);
  // The dedicated hall B101 uses smallHallSeats. The common room visitor
  // sees the other 102 numbered rooms plus the sculpture workshop.
  expect(parts.rooms).toHaveLength(103);
  expect(parts.rooms).toContain("雕塑");
  expect(parts.rooms.filter((id) => /^[A-F]\d{3}$/.test(id))).toHaveLength(102);
  expect(new Set(parts.rooms).size).toBe(parts.rooms.length);
  expect(work.filter((count) => count > 0).length).toBeGreaterThanOrEqual(20);
  expect(Math.max(...work, parts.rooms.length - last)).toBeLessThanOrEqual(8);
  expect(parts.signs).toEqual(sync.signs);
  const geometry = ({ c }: ReturnType<typeof fixture>) =>
    Array.from(c.bins, ([shape, items]) => [
      shape.type,
      shape.name,
      shape.getAttribute("position").count,
      items.length,
      Bun.hash(
        new Float64Array(
          items.flatMap(({ matrix, color, rooftop }) => [
            ...matrix.elements,
            ...color.toArray(),
            Number(!!rooftop),
          ]),
        ),
      ),
    ]);
  expect(geometry(parts)).toEqual(geometry(sync));
});

test("closing an unfinished college cannot leak its coordinates, materials or detail mode to the next lot", () => {
  const stage = fixture();
  const building = artsSections(stage.c, stage.visit);
  while (stage.rooms.length < 10) expect(building.next().done).toBe(false);
  building.return();
  stage.restore();
  const failed = fixture();
  expect(() =>
    artsBuildings(failed.c, () => {
      throw Error("cancel room");
    }),
  ).toThrow("cancel room");
  failed.restore();
});
