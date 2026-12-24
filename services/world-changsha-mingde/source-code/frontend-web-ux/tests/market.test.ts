import { expect, test } from "bun:test";
import { Box3, Color, Vector3 } from "three";
import { assembly } from "../../sculta/assemblies";
import { districtPlaces, locate, search } from "../src/atlas/catalog";
import { viewpoint } from "../src/atlas/camera";
import { inside } from "../src/site";
import { setStreets, streetMap } from "../src/district/extent";
import { blocks, clear, here, lots, plants, streetMap as district } from "../src/district/plan";
import { marketParts } from "../src/district/market";
import {
  marketId,
  marketLocal,
  marketPlace,
  marketPoint,
  marketViews,
} from "../src/district/market-location";
import {
  marketClearance,
  marketRing,
  marketStalls,
  marketTills,
} from "../src/district/market-plan";
import { allowed, initial, landOrFly, move, readSave, surface } from "../src/navigation";

test("the retail lot keeps its mapped name and a single distinct market, with three clear landings", () => {
  const lot = lots.find((l) => l.id === marketId)!;
  expect(lot.name).toBe(marketPlace.name);
  expect(lot.kind).toBe("retail");
  for (const point of marketRing) expect(inside(...point, lot.p)).toBeTrue();
  expect(blocks.some((b) => b.id === marketId)).toBeFalse();
  expect(plants.some((p) => marketClearance(p.x, p.z))).toBeFalse();
  const stop = locate(String(marketId))!;
  expect(stop.place.id).toBe("market");
  expect(search(districtPlaces, "生鲜超市", "", "")[0]).toBe(stop);
  for (const [i, point] of marketViews.entries()) {
    expect(clear(...point, 0)).toBeTrue();
    expect(here(...point).id).toBe("market");
    const pose = viewpoint(stop, i);
    expect([pose.x, pose.z]).toEqual([...marketPoint(0, 0)]);
  }
});

test("Sculta rebuilds the market from the exact web component transforms, including rounded produce", async () => {
  const parts = marketParts(false, true, false);
  const { maxError } = await assembly(
    "market",
    parts.map(({ matrix, tint, round }) => ({
      shape: round ? "curl" : "block",
      finish: "plain",
      color: new Color(tint).getHexString(),
      matrix: matrix.toArray(),
    })),
  );
  expect(maxError).toBeLessThan(0.00001);
  for (const low of [false, true]) {
    const white = marketParts(true, false, low);
    const atlas = marketParts(false, false, low);
    expect(atlas.map((p) => p.matrix)).toEqual(white.map((p) => p.matrix));
    expect(atlas.some((p) => p.round)).toBeFalse();
    expect(atlas.length).toBeLessThan(200);
  }
}, 15000);

test("the entrance, cross-aisle, fixtures and ceiling agree with rendered solids on both devices", () => {
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  for (const low of [false, true]) {
    const solids = marketParts(false, true, low)
      .filter((p) => !p.round)
      .map((p) => unit.clone().applyMatrix4(p.matrix));
    function check(u: number, v: number, walkable: boolean) {
      const point = marketPoint(u, v);
      const floor = surface(...point);
      const column = solids.filter(
        (p) => u >= p.min.x && u <= p.max.x && v >= p.min.z && v <= p.max.z,
      );
      expect(column.some((p) => Math.abs(p.max.y - floor) < 0.0001)).toBeTrue();
      expect(column.some((p) => p.min.y < floor + 1.8 && p.max.y > floor + 0.04)).toBe(!walkable);
      expect(clear(...point, 0)).toBe(walkable);
    }
    for (let v = -12.5; v < 38.5; v += 0.25) check(0, v, true);
    for (let u = -21; u <= 21; u += 0.25) check(u, 0, true);
    for (const { u, v } of marketStalls) check(u, v, false);
    for (const u of marketTills) check(u, 11.6, false);
    for (const u of [-4, 4]) {
      check(u, 19.5, false);
      check(u, 14.8, false);
    }
    expect(clear(...marketPoint(0, 0), 7)).toBeFalse();
    expect(clear(...marketPoint(0, 0), 10)).toBeTrue();
  }
});

test("walk in from 新联路, restore an aisle save, then leave through the same door", () => {
  const original = streetMap();
  setStreets(district);
  try {
    const st = initial(marketPlace);
    for (let i = 0; i < 75; i++) move(st, 0.09, 1, 0, 0);
    const [u, v] = marketLocal(st.x, st.z);
    expect(u).toBeCloseTo(0);
    expect(v).toBeLessThan(0);
    expect(landOrFly(st)).toBeFalse();
    expect(readSave(JSON.stringify({ v: 1, ...st }))).toEqual(st);
    for (let i = 0; i < 75; i++) move(st, 0.09, -1, 0, 0);
    expect(st.x).toBeCloseTo(marketPlace.x);
    expect(st.z).toBeCloseTo(marketPlace.z);
    expect(allowed(st.x, st.z)).toBeTrue();
    expect(landOrFly(st)).toBeTrue();
  } finally {
    setStreets(original);
  }
});
