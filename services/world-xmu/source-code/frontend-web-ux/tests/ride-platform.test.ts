import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { along, haiyun } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { directions } from "../src/pages/home/ride-journey";
import { platformButton } from "../src/pages/home/ride-stops";
import { haiyunRooms } from "../src/pages/home/teaching-halls";
import { transitNetwork } from "../src/pages/home/transit-path";
import { waitingPoint } from "../src/pages/home/transit-platform";

const { routes, stops } = transitNetwork();

function platformTest(
  run: (game: Game, refresh: () => void, button: HTMLButtonElement, picks: string[]) => void,
) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, true);
  campus.sign = () => {};
  haiyunRooms(campus, terrainHeight(908, 429));
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  const button = { setAttribute() {}, hidden: false } as unknown as HTMLButtonElement;
  const picks: string[] = [];
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      createElement: () => button,
      getElementById: () => ({ append() {} }),
      body: { dataset: {} },
    },
  });
  try {
    // Each independent replay starts with an unsampled proximity button.
    run(game, () => platformButton(game, stops, routes, (id) => picks.push(id))(), button, picks);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("the teaching stop cannot be hailed from the first floor, including an old prompt at the door", () => {
  platformTest((game, refresh, button, picks) => {
    const stop = stops.get("teaching")!;
    game.player = { ...waitingPoint(stop).point, yaw: 0 };
    refresh();
    expect(button.hidden).toBe(false);
    const [x, z] = along(haiyun, -(2 + haiyun.width / 2 - 0.22) / 2, -4.26);
    game.player = { x, z, yaw: -haiyun.yaw };
    expect(game.footSupport?.floor).toBe(1);
    expect(game.walks?.roomAt(x, z, game.height)?.code).toBe("101");
    expect(Math.hypot(x - stop.x, z - stop.z)).toBeLessThan(6.4);
    expect(Math.abs(game.height - stop.y)).toBeLessThan(2.1);
    // The player crosses the doorway between the last HUD update and the click.
    button.onclick?.call(button, {} as PointerEvent);
    expect(picks).toEqual([]);
    expect(button.hidden).toBe(true);
    refresh();
    expect(button.hidden).toBe(true);
  });
});

test("the two signed waiting points still reach each of the forty bookable platforms", () => {
  platformTest((game, refresh, button, picks) => {
    const eligible = [...stops.values()].filter((stop) => directions(routes, stop.id).length);
    expect(eligible).toHaveLength(40);
    for (const stop of eligible)
      for (const side of [1, -1]) {
        game.player = { ...waitingPoint(stop, side).point, yaw: 0 };
        refresh();
        expect(button.hidden, stop.id).toBe(false);
        button.onclick?.call(button, {} as PointerEvent);
        expect(picks.at(-1)).toBe(stop.id);
      }
    expect(picks).toHaveLength(80);
  });
});

test("the two teaching shuttles show the actual next stop before opening a ticket", () => {
  platformTest((game, refresh, button, picks) => {
    const forward = stops.get("teaching")!;
    const back = stops.get("teachingBack")!;
    game.player = { ...waitingPoint(forward).point, yaw: 0 };
    refresh();
    expect(button.textContent).toBe("海韵教学园 · 乘车\n下一站 三家村");
    // Switching platforms between HUD samples must not book either side.
    game.player = { ...waitingPoint(back).point, yaw: 0 };
    button.onclick?.call(button, {} as PointerEvent);
    expect(picks).toEqual([]);
    expect(button.textContent).toBe("海韵教学园 · 乘车\n下一站 海韵学生公寓");
    button.onclick?.call(button, {} as PointerEvent);
    expect(picks).toEqual(["teachingBack"]);
  });
});
