import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { around, siteById } from "../../backend-service/social-sites";
import { Game, type Point } from "../src/pages/home/game";
import { isPassportReference, passportCandidates } from "../src/pages/home/passport-approach";
import { nanguangBank } from "../src/pages/home/public-places";
import { sanjiaPlazaPlace, sanjiaPlazaStopId } from "../src/pages/home/sanjia-plaza";
import { worldSections } from "../src/pages/home/scenery";

const diningApproach = { x: -505.24, z: -82.14 };
const diningInside = { x: -545.37, z: -82.29 };
const plaza = { x: sanjiaPlazaPlace.walk[0]!, z: sanjiaPlazaPlace.walk[1]! };
const diningKey = "b382450";
const plazaKey = sanjiaPlazaPlace.key;
const hostKey = "b382456";

function stand(game: Game, point: Point) {
  game.player = { ...point, yaw: 0 };
}

function nearby(game: Game) {
  return around({ ...game.subject, y: game.height }).map(({ site }) => site);
}

function district() {
  const game = new Game();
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
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Load the actual walk surfaces so the indoor case requires floor support.
    }
  } finally {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return game;
}

test("Nanguang dining stamps require the public approach or a supported indoor floor", () => {
  const game = district();
  for (const [x, z] of [
    [-594.82, -59.6],
    [-566.31, -58.28],
    [-511.93, -71.47],
  ]) {
    stand(game, { x: x!, z: z! });
    const raw = nearby(game);
    expect(raw.map(({ key }) => key)).toContain(diningKey);
    expect(passportCandidates(game, raw, "p389981").sites.map(({ key }) => key)).not.toContain(
      diningKey,
    );
  }

  stand(game, diningApproach);
  expect(passportCandidates(game, nearby(game), "p389981").preferred?.key).toBe(diningKey);
  expect(game.teleport(diningInside, 0, 0, 2)).toBe(true);
  expect(game.footSupport?.floor).toBe(2);
  expect(passportCandidates(game, nearby(game)).preferred?.key).toBe(diningKey);
});

test("the stair foot keeps Furong One out of the passport while the middle retains its stamp", () => {
  const game = new Game();
  stand(game, { x: -611.82, z: -61.17 });
  expect(nearby(game).map(({ key }) => key)).toContain("b382470");
  expect(passportCandidates(game, nearby(game)).sites).toEqual([]);
  stand(game, { x: -605.46, z: -28.31 });
  expect(passportCandidates(game, nearby(game)).preferred?.key).toBe("nanguang-garden");

  const furong = siteById("b382470")!;
  stand(game, { x: furong.walkX, z: furong.walkZ });
  expect(passportCandidates(game, nearby(game)).sites).toContain(furong);
});

test("nearby references do not award stamps through the old host mappings", () => {
  const game = new Game();
  stand(game, { x: -449.44, z: -92.61 });
  const raw = nearby(game);
  const host = siteById(hostKey)!;
  expect(raw).toContain(host);
  expect(siteById(nanguangBank.key)).toBe(host);
  for (const focus of [nanguangBank.key, "p389945", "p389973"]) {
    expect(isPassportReference(focus)).toBe(true);
    expect(passportCandidates(game, raw, focus).sites).toEqual([]);
  }
  expect(passportCandidates(game, raw, hostKey, true).sites).toEqual([]);
  expect(isPassportReference(hostKey)).toBe(false);

  for (const [x, z] of [nanguangBank.street, nanguangBank.inside]) {
    stand(game, { x: x!, z: z! });
    expect(nearby(game)).toContain(host);
    expect(passportCandidates(game, nearby(game)).sites).toEqual([]);
  }

  stand(game, { x: -481.6, z: -82.5 });
  expect(passportCandidates(game, nearby(game), hostKey).sites).toContain(host);
});

test("Sanjia exploration starts on the paving and keeps the original passport stamp", () => {
  const game = new Game();
  stand(game, diningApproach);
  expect(game.nearest()).toBe(sanjiaPlazaStopId);
  game.tick(1 / 60, 0, 0, false, false);
  expect(game.visited.has(sanjiaPlazaStopId)).toBe(false);

  stand(game, { x: -493.5, z: -112.5 });
  expect(nearby(game).map(({ key }) => key)).toContain(plazaKey);
  expect(passportCandidates(game, nearby(game)).sites.map(({ key }) => key)).not.toContain(
    plazaKey,
  );
  game.tick(1 / 60, 0, 0, false, false);
  expect(game.visited.has(sanjiaPlazaStopId)).toBe(false);

  stand(game, plaza);
  expect(passportCandidates(game, nearby(game)).preferred).toBe(siteById("stop-12"));
  expect(game.tick(1 / 60, 0, 0, false, false)).toBe(sanjiaPlazaStopId);
  expect(game.visited.has(sanjiaPlazaStopId)).toBe(true);
  expect(game.tick(1 / 60, 0, 0, false, false)).toBe(-1);

  stand(game, { x: -451.19, z: 48.97 });
  expect(passportCandidates(game, nearby(game)).preferred).toBeUndefined();
  expect(game.visited.has(sanjiaPlazaStopId)).toBe(true);
});
