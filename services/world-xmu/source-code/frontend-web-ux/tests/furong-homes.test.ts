import { expect, test } from "bun:test";
import { furongHomeAt, furongHomeVisit } from "../src/pages/home/furong-homes";
import { map } from "../src/pages/home/geography";
import { bayWidth, frontagePlan, publicPorch } from "../src/pages/home/porch-plan";
import {
  along,
  campusBank,
  galleryEntry,
  rows,
  shopEntrance,
  shopFront,
} from "../src/pages/home/public-places";

const seven = furongHomeVisit("b389920")!;
const five = furongHomeVisit("b389897")!;
const six = furongHomeVisit("b389914")!;

const lot = 560033607;
const outline = map.buildings.find(([id]) => id === lot)![2];
const face = frontagePlan(outline, bayWidth(lot), lot).find(
  (candidate) => candidate.entry && Math.cos(candidate.yaw) > 0,
)!;
const door = publicPorch(lot, face)!;
const atPorch = (u: number, v: number) => along(face, door + u, v);
test("Furong residential arrivals stay separate from the street and store entrances", () => {
  for (const home of [five, six]) {
    const row = rows.find(({ building }) => building === home.key)!;
    const gallery = galleryEntry(row);
    expect(home.walk).toEqual(along(row, gallery.u, gallery.approach));
    expect(furongHomeAt(...home.walk)).toBe(home.key);
    expect(furongHomeAt(...along(row, gallery.u, 2.4))).toBe(home.key);
    expect(furongHomeAt(...along(row, gallery.u, shopFront - 0.35))).toBeUndefined();
    expect(furongHomeAt(...along(row, gallery.u, 8.5))).toBeUndefined();
    expect(home.access.hint).toContain("实景宿舍门位与开放情况待核");
    for (const unit of row.shops) {
      expect(furongHomeVisit(unit.key)).toBeUndefined();
      expect(furongHomeAt(...shopEntrance(unit.key)!.walk)).toBeUndefined();
      const bank = campusBank(unit.key);
      if (bank) {
        for (const position of [bank.street, bank.door, bank.inside, bank.counter])
          expect(furongHomeAt(...position)).toBeUndefined();
      }
    }
  }
  expect(furongHomeAt(...seven.walk)).toBe(seven.key);
  expect(furongHomeAt(...atPorch(0, 2.65))).toBe(seven.key);
  expect(furongHomeAt(...atPorch(0, 5.5))).toBeUndefined();
  expect(furongHomeAt(...atPorch(0, -0.5))).toBeUndefined();
  expect(seven.access.hint).toContain("游戏内双门关闭");
});
