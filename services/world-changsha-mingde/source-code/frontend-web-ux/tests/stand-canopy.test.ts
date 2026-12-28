import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { deck, drop, fieldCoords, rostrum } from "../src/field-plan";
import { offset, track } from "../src/fixtures";
import { standDeck } from "../src/hall-stand";
import { Builder, facade, type Library } from "../src/kit";
import { airBase, allowed, initial, readSave, surface } from "../src/navigation";
import { endBay, towerDeck, westBack } from "../src/stand-plan";
import { standFrontage } from "../src/track-frontage";
import { standRoofTrusses, standStreetWall } from "../src/stand-canopy";

function assembly(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "brick", "stone", "glass", "paving"].map((name, id) => [name, { name, id }]),
  );
  return new Builder({ materials } as unknown as Library, low);
}

function volume(b: Builder, material?: string) {
  const inverses = [...b.items.values()]
    .filter(({ mat }) => material === undefined || mat.name === material)
    .flatMap(({ matrices }) => matrices.map((m) => m.clone().invert()));
  const point = new Vector3();
  return (u: number, y: number, v: number) => {
    const [x, z] = offset(track, u, v);
    return inverses.some((m) => {
      point.set(x, y, z).applyMatrix4(m);
      return Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 0.5;
    });
  };
}

test("019 rear stage openings pass through both visual planes above the existing walking enclosure", () => {
  for (const low of [true, false]) {
    const b = assembly(low);
    b.atLevel(-drop, (builder) => standDeck(builder, "plain"));
    if (revisedGround) standStreetWall(facade(b, ...track));
    const occupied = volume(b);
    for (const v of [-5.7, 5.7]) {
      expect(occupied(rostrum.rear + 0.2, 7.25 - drop, v)).toBe(!revisedGround);
      if (revisedGround) {
        for (let u = -60.88; u <= -57.4; u += 0.07) expect(occupied(u, 7.25 - drop, v)).toBeFalse();
      }
      expect(occupied(rostrum.rear + 0.2, deck + 1.65 - drop, v)).toBeTrue();
    }
    expect(occupied(rostrum.rear + 0.2, 7.25 - drop, 0)).toBeTrue();
    if (revisedGround) {
      expect(occupied(rostrum.rear + 0.2, 5.76 - drop, -1.52)).toBeFalse();
      expect(occupied(westBack, 5.76 - drop, -1.52)).toBeFalse();
      for (const side of [-1, 1]) {
        let insideSlot = false;
        let count = 0;
        for (let v = 0; v < 11.24; v += 0.03) {
          const open =
            !occupied(westBack, 5.76 - drop, side * v) &&
            !occupied(rostrum.rear + 0.2, 5.76 - drop, side * v);
          if (open && !insideSlot) count++;
          insideSlot = open;
        }
        expect(count).toBe(5);
      }
      expect(allowed(...offset(track, rostrum.rear + 0.2, 1.52))).toBeFalse();
      expect(surface(...offset(track, rostrum.rear + 1.4, 1.52))).toBeCloseTo(deck - drop);
    }
  }
});

test("019 upper wing slots are actual open spans, with a continuous lintel and masonry below", () => {
  const b = assembly(true);
  standStreetWall(facade(b, ...track));
  const occupied = volume(b);
  for (const [side, count] of [
    [1, 7],
    [-1, 8],
  ] as const) {
    let spans = 0;
    let inSpan = false;
    for (let v = 17; v < 61.82; v += 0.08) {
      const open = !occupied(westBack, 5.15, side * v);
      if (open && !inSpan) spans++;
      inSpan = open;
    }
    expect(spans).toBe(count);
    for (const v of [22, 33, 48, 56]) {
      expect(occupied(westBack, 6.14, side * v)).toBeTrue();
      expect(occupied(westBack, 3.15, side * v)).toBeTrue();
    }
  }
});

test("019 separate street masonry has narrow piers and recessed windows below the open rear frames", () => {
  for (const low of [true, false]) {
    const b = assembly(low);
    standStreetWall(facade(b, ...track));
    const occupied = volume(b);
    const bricks = volume(b, "brick");
    const glass = volume(b, "glass");
    for (const v of [-8.43, -2.81, 2.81, 8.43]) {
      expect(bricks(westBack, 2.24, v)).toBeTrue();
      expect(bricks(westBack, 3.36, v)).toBeTrue();
      expect(glass(westBack - 0.46, 1.65, v)).toBeTrue();
      expect(occupied(westBack - 0.52, 1.65, v)).toBeFalse();
    }
    for (const v of [-5.62, 0, 5.62]) {
      expect(bricks(westBack, 1.65, v)).toBeTrue();
      expect(occupied(westBack - 0.61, 1.65, v)).toBeTrue();
    }
  }
});

test("019 current shelter has no interior pillar blockers and keeps its masonry and low lintel solid", () => {
  if (!revisedGround) return;
  for (const side of [-1, 1]) {
    expect(allowed(...offset(track, -57.8, side * 7.6))).toBeTrue();
    for (let u = -60.5; u < -57.1; u += 0.1)
      expect(allowed(...offset(track, u, side * 7.6), 3.65 - airBase)).toBeTrue();
    expect(allowed(...offset(track, westBack, side * 7.6), 2.52 - airBase)).toBeFalse();
    expect(allowed(...offset(track, rostrum.rear + 0.2, side * 7.6), 4.15 - airBase)).toBeFalse();
  }
  expect(allowed(...offset(track, rostrum.rear + 0.2, 0), 3.65 - airBase)).toBeFalse();
  const [x, z] = offset(track, -57.49, 4.5);
  const air = { ...initial(), x, z, altitude: 5.24 - airBase, flying: true };
  expect(readSave(JSON.stringify({ v: 1, ...air }))).toEqual(air);
});

test("019 both end lattices expose their decks through real roof and collar gaps", () => {
  for (const low of [true, false]) {
    const b = assembly(low);
    standFrontage(b);
    const occupied = volume(b);
    const { u, floor } = towerDeck;
    for (const side of [-1, 1]) {
      const tower = side * endBay;
      const gap = tower + 1.265 / 2;
      expect(occupied(u, 12.9, gap)).toBe(!revisedGround);
      expect(occupied(u, 13.8, tower)).toBeTrue();
      if (!revisedGround) continue;
      for (let y = floor + 0.06; y <= 14.05; y += 0.08) expect(occupied(u, y, gap)).toBeFalse();
      expect(occupied(u, floor - 0.025, gap)).toBeTrue();
      expect(occupied(u + 5.55, 12.9, gap)).toBeTrue();
      expect(allowed(...offset(track, u, gap), 12.4 - airBase)).toBeTrue();
      expect(allowed(...offset(track, u, tower), 12.4 - airBase)).toBeFalse();
      expect(allowed(...offset(track, u, gap), floor - 0.03 - airBase)).toBeFalse();
    }
  }
});

test("019 shared box trusses keep sixteen thin diagonal webs along the front roof edge at both tiers", () => {
  for (const low of [true, false]) {
    const b = assembly(low);
    standRoofTrusses(b);
    expect(b.items.size).toBe(1);
    const [parts] = b.items.values();
    expect(parts!.shape).toBe("block");
    let diagonals = 0;
    for (const matrix of parts!.matrices) {
      expect(matrix.determinant()).toBeGreaterThan(0);
      const { x, z, y } = new Vector3().setFromMatrixPosition(matrix);
      const [u] = fieldCoords(x, z);
      if (Math.abs(u + 44.52) > 0.02 || y <= 11.25 || y >= 12.16) continue;
      diagonals++;
      const size = new Vector3().setFromMatrixScale(matrix);
      expect(size.x).toBeLessThan(0.09);
      expect(size.z).toBeLessThan(0.09);
    }
    expect(diagonals).toBe(16);
    expect(parts!.matrices.length).toBeLessThanOrEqual(low ? 98 : 142);
  }
});
