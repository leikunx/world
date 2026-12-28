import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { bankCampusGuide, bankCampusGuideAt } from "../src/pages/home/bank-campus-guide";
import { Campus } from "../src/pages/home/campus";
import { directoryPlaces, walkTarget } from "../src/pages/home/campus-index";
import { distance, Game, type Point } from "../src/pages/home/game";
import { Finishes } from "../src/pages/home/interior-finish";
import { along, rows, shopFront, type Row, type Unit } from "../src/pages/home/public-places";
import { worldSections } from "../src/pages/home/scenery";
import { bank } from "../src/pages/home/shop-interiors";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const banks = rows.flatMap((row) =>
  row.shops
    .filter(({ brand }) => brand === "ccb" || brand === "icbc" || brand === "boc")
    .map((unit) => ({ row, unit })),
);
const ccb = banks.find(({ unit }) => unit.key === bankCampusGuide.key)!;
function local(row: Row, unit: Unit, u: number, v: number) {
  const [x, z] = along(row, unit.u + u, v);
  return { x, z };
}

function fixture(high: boolean) {
  const context = new Proxy(
    {
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      measureText: () => ({ width: 1 }),
    },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
  );
  const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  const scene = new Scene();
  const game = new Game();
  try {
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Drain the normal loader to get the same deck, pane and floor contacts as gameplay.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function face(game: Game, to: Point) {
  game.view = Math.atan2(to.x - game.player.x, game.player.z - to.z);
}

function walkTo(game: Game, target: Point, label: string) {
  for (let i = 0; i < 800 && distance(game.player, target) >= 0.045; i++) {
    face(game, target);
    game.tick(dt, 0, Math.min(1, distance(game.player, target) * 3), false, false);
  }
  for (let i = 0; i < 22; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, target), label).toBeLessThan(0.075);
}

function followTo(game: Game, key: string) {
  const place = directoryPlaces.find((site) => site.key === key)!;
  const target = walkTarget(place);
  const guide = new WalkingGuide(game, target, true);
  try {
    for (let i = 0; i < 800 && guide.state === "planning"; i++) guide.update();
    expect(guide.state, key).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 5400 && guide.following && distance(game.player, target) >= 0.4; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      guide.update();
    }
    expect(guide.following, key).toBe(true);
    expect(distance(game.player, target), key).toBeLessThan(0.4);
  } finally {
    guide.dispose();
  }
}

test("the three modeled counters have different widths and bay divisions", () => {
  const expected: Record<"ccb" | "icbc" | "boc", [number, number]> = {
    ccb: [7.7, 2],
    icbc: [9, 3],
    boc: [5.5, 1],
  };
  for (const { unit } of banks) {
    const campus = new Campus(new Scene(), new Game(), true);
    campus.base = 0;
    const finish = new Finishes();
    const windows: [number, number][] = [];
    finish.window = (_, left, right, _z, _low, _high, spacing = 1) => {
      const width = right - left;
      windows.push([Math.round(width * 10) / 10, Math.round(width / spacing)]);
    };
    bank(campus, finish, unit);
    const brand = unit.brand as keyof typeof expected;
    expect(windows, unit.brand).toEqual([expected[brand]]);
  }
});

test("only the new-student kiosk at the CCB lobby floor exposes the route", () => {
  const { x, z, y } = bankCampusGuide.stand;
  expect(bankCampusGuideAt(x, z, y)).toBe(bankCampusGuide);
  expect(bankCampusGuideAt(x, z, y + 3)).toBeUndefined();
  const { row, unit } = ccb;
  for (const point of [
    local(row, unit, -3.55, shopFront + 0.05),
    local(row, unit, 0, -5.17),
    ...banks.filter((p) => p.unit !== unit).map((p) => local(p.row, p.unit, -3.55, -5.17)),
  ]) {
    expect(bankCampusGuideAt(point.x, point.z, y)).toBeUndefined();
  }
});

for (const high of [false, true]) {
  test(`each lobby retains the center entrance, fixed panes and safe way back · high=${high}`, () => {
    const game = fixture(high);
    for (const { row, unit } of banks) {
      const outside = local(row, unit, 0, unit.approach);
      const aisle = local(row, unit, 0, -6.4);
      expect(game.walkTo(outside, -row.yaw), unit.brand).toBe(true);
      const started = game.relocations;
      walkTo(game, aisle, unit.brand);
      expect(game.height, unit.brand).toBeCloseTo(row.floor, 5);
      walkTo(game, outside, unit.brand);
      expect(game.relocations, unit.brand).toBe(started);

      for (const side of [-1, 1]) {
        const front = local(row, unit, side * 3.25, shopFront + 0.8);
        const beyond = local(row, unit, side * 3.25, shopFront - 1.1);
        const pane = local(row, unit, side * 3.25, shopFront);
        expect(game.walkTo(front, -row.yaw), unit.brand).toBe(true);
        face(game, beyond);
        for (let i = 0; i < 120; i++) game.tick(dt, 0, 1, false, false);
        expect(distance(game.player, beyond), unit.brand).toBeGreaterThan(distance(pane, beyond));
      }
    }

    const { row, unit } = ccb;
    expect(game.walkTo(local(row, unit, 0, unit.approach), -row.yaw)).toBe(true);
    const started = game.relocations;
    walkTo(game, local(row, unit, 0, bankCampusGuide.kiosk.v + 1.38), "guide aisle");
    walkTo(game, bankCampusGuide.stand, "guide reader pad");
    expect(bankCampusGuideAt(game.player.x, game.player.z, game.height)).toBe(bankCampusGuide);
    followTo(game, bankCampusGuide.firstKey);
    expect(bankCampusGuideAt(game.player.x, game.player.z, game.height)).toBeUndefined();
    followTo(game, bankCampusGuide.nextKey);
    expect(game.relocations).toBe(started);
  }, 15000);
}
