import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { isSaveData } from "../../backend-service/save";
import {
  furongWaterCheckout,
  furongWaterPickup,
  furongWaterRestBlocked,
  furongWaterRestSeat,
  furongWaterShopKey,
} from "../src/pages/home/furong-water-plan";
import { createFurongWater } from "../src/pages/home/furong-water";
import { distance, Game, type Point } from "../src/pages/home/game";
import { borePoint } from "../src/pages/home/mural-space";
import { along, rows, shopFront } from "../src/pages/home/public-places";
import { worldSections } from "../src/pages/home/scenery";
import { WalkingGuide } from "../src/pages/home/walking-route";

const dt = 1 / 60;
const row = rows.find(({ shops }) => shops.some(({ key }) => key === furongWaterShopKey))!;
const shop = row.shops.find(({ key }) => key === furongWaterShopKey)!;
const seat = furongWaterRestSeat;
type Water = ReturnType<typeof createFurongWater>;

function shopPoint(du: number, v: number) {
  const [x, z] = along(row, shop.u + du, v);
  return { x, z };
}

function tunnelPoint(station: number, right = 0) {
  const [x, , z] = borePoint(station, right, 0);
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
  const game = new Game();
  try {
    for (const _ of worldSections(new Scene(), game, high, new CanvasTexture(canvas))) {
      // Drain the normal loader to register furniture, terrain and tunnel contacts.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

function walk(game: Game, water: Water, target: Point, label: string) {
  for (let i = 0; i < 1000 && distance(game.player, target) >= 0.045; i++) {
    game.view = Math.atan2(target.x - game.player.x, game.player.z - target.z);
    game.tick(dt, 0, Math.min(1, distance(game.player, target) * 3), false, false);
    water.update(dt);
  }
  for (let i = 0; i < 22; i++) game.tick(dt, 0, 0, false, false);
  expect(distance(game.player, target), label).toBeLessThan(0.075);
}

function follow(game: Game, water: Water, target: Point) {
  const guide = new WalkingGuide(game, target, true);
  try {
    for (let i = 0; i < 1800 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 5400 && guide.following && distance(game.player, target) >= 0.48; i++) {
      const move = guide.steer(0, 1, dt, false);
      game.tick(dt, move?.x ?? 0, move?.y ?? 1, true, false);
      guide.update();
      water.update(dt);
    }
    expect(distance(game.player, target)).toBeLessThan(0.48);
  } finally {
    guide.dispose();
  }
}

test("the tunnel bench leaves the centre lane and the boarding point clear", () => {
  expect(furongWaterRestBlocked(seat.x, seat.z)).toBeTrue();
  for (const point of [
    seat.approach,
    tunnelPoint(16),
    tunnelPoint(14, 3.05),
    tunnelPoint(18, 3.05),
  ])
    expect(furongWaterRestBlocked(point.x, point.z)).toBeFalse();
});

for (const high of [false, true]) {
  test(`carry the same checked-out bottle from the modeled shop to a tunnel seat · high=${high}`, () => {
    const game = fixture(high);
    const roadside = shopPoint(0, shop.approach);
    expect(game.walkTo(roadside, -row.yaw)).toBeTrue();
    const water = createFurongWater(game);
    const relocation = game.relocations;
    const checkoutAisle = shopPoint(0, -4.53);
    expect(water.interact()).toBeFalse();

    // The front of the counter offers nothing until a cooler item is selected.
    walk(game, water, checkoutAisle, "enter through the middle opening");
    walk(game, water, furongWaterCheckout, "cashier from the front aisle");
    expect(water.interact()).toBeFalse();
    walk(game, water, checkoutAisle, "back to the cooler aisle");
    walk(game, water, furongWaterPickup, "stop in front of the cooler");
    expect(water.offer()?.label).toBe("看冷柜");
    expect(water.interact()).toBeTrue();
    expect(water.offer()?.label).toBe("拿一瓶水");
    expect(water.held).toBeFalse();
    expect(water.interact()).toBeTrue();
    expect(water.held).toBeTrue();
    expect(water.interact()).toBeFalse();

    walk(game, water, checkoutAisle, "follow the center aisle toward the exit");
    walk(game, water, furongWaterCheckout, "past the front of the left shelf");
    expect(water.offer()?.label).toBe("问收银员");
    expect(water.interact()).toBeTrue();
    expect(water.offer()).toMatchObject({
      label: "模拟结账",
      detail: expect.stringContaining("收银员"),
    });
    expect(water.interact()).toBeTrue();
    expect(water.phase).toBe("paid");
    expect(water.held).toBeTrue();
    expect(water.interact()).toBeFalse();

    walk(game, water, checkoutAisle, "turn away from the cashier");
    walk(game, water, roadside, "leave through the same central door");
    expect(water.held).toBeTrue();
    expect(water.interact()).toBeFalse();
    follow(game, water, tunnelPoint(-5));
    expect(game.underground).toBeFalse();
    walk(game, water, tunnelPoint(8), "walk through the west portal");
    expect(game.underground).toBeTrue();
    expect(water.interact()).toBeFalse();
    walk(game, water, tunnelPoint(16), "continue to the bench");
    walk(game, water, seat.approach, "approach the right-hand bench");
    expect(game.relocations).toBe(relocation);
    expect(water.offer()?.label).toBe("坐下歇脚");

    const onFoot = game.snapshot();
    expect(water.interact()).toBeTrue();
    expect(water.chair).toBe(seat);
    expect(game.seated).toBeTrue();
    expect(game.snapshot()).toEqual(onFoot);
    expect(isSaveData(game.snapshot())).toBeTrue();
    expect(water.offer()?.label).toBe("喝水");
    expect(water.interact()).toBeTrue();
    expect(water.phase).toBe("drinking");
    expect(water.drinkProgress).toBe(0);
    expect(water.held).toBeTrue();
    expect(water.interact()).toBeFalse();
    expect(water.leave()).toBeTrue();
    expect(water.phase).toBe("paid");
    expect(water.held).toBeTrue();
    expect(game.player).toEqual(onFoot.player);

    expect(water.interact()).toBeTrue();
    expect(water.interact()).toBeTrue();
    for (let i = 0; i < 110; i++) water.update(dt);
    expect(water.phase).toBe("finished");
    expect(water.drinkProgress).toBeUndefined();
    expect(water.held).toBeFalse();
    expect(water.interact()).toBeFalse();
    expect(water.leave()).toBeTrue();
    expect(game.walkingOnGround).toBeTrue();
    expect(game.player).toEqual(onFoot.player);
    expect(game.snapshot()).toEqual(onFoot);
  }, 15000);
}

test("an unpaid selection is returned on leaving or relocating, and never appears through glass", () => {
  const game = fixture(false);
  expect(game.walkTo(shopPoint(5.55, shopFront + 0.68), -row.yaw)).toBeTrue();
  const water = createFurongWater(game);
  expect(water.offer()).toBeUndefined();
  expect(water.interact()).toBeFalse();

  expect(game.walkTo(furongWaterPickup, -row.yaw)).toBeTrue();
  expect(water.interact()).toBeTrue();
  expect(water.interact()).toBeTrue();
  walk(game, water, shopPoint(0, shopFront + 0.65), "return an unpaid bottle at the exit");
  expect(water.phase).toBe("idle");
  expect(water.held).toBeFalse();
  expect(game.walkTo(furongWaterPickup, -row.yaw)).toBeTrue();
  expect(water.interact()).toBeTrue();
  expect(water.interact()).toBeTrue();
  expect(game.walkTo(tunnelPoint(15), Math.PI / 2)).toBeTrue();
  water.update();
  expect(water.phase).toBe("idle");
  expect(water.offer()).toBeUndefined();
});
