import { expect, test } from "bun:test";
import { CanvasTexture, Scene } from "three";
import { searchPlaces, walkTarget } from "../src/pages/home/campus-index";
import { courtyardGatePlaces } from "../src/pages/home/courtyard-gates";
import { distance, Game, type Point, stops } from "../src/pages/home/game";
import { lingyunGatePlaces } from "../src/pages/home/lingyun-gates";
import { worldSections } from "../src/pages/home/scenery";
import { walkingArea } from "../src/pages/home/walking-area";
import { walkingLocation } from "../src/pages/home/walking-location";
import { WalkingGuide } from "../src/pages/home/walking-route";

let sceneGame: Game | undefined;
function district() {
  if (sceneGame) return sceneGame;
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
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    value: { createElement: () => canvas },
    configurable: true,
  });
  try {
    for (const _ of worldSections(new Scene(), game, true, new CanvasTexture(canvas))) {
      // Register the modeled areas and walking surfaces for the whole slope.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  sceneGame = game;
  return game;
}

function stand(game: Game, { x, z }: Point) {
  game.player = { x, z, yaw: 0 };
  game.manualView = 0;
}

const start = { x: -461.76, z: -615.51 };
const hill = [
  { x: -438.76, z: -615.52 },
  { x: -430.41, z: -608.21 },
  { x: -424.58, z: -600.4 },
];

test("the unmarked slope between Jingxian and Lingyun takes the campus location", () => {
  const game = district();
  stand(game, start);
  expect(walkingArea(game).name).toBe("敬贤");
  for (const point of hill) {
    stand(game, point);
    expect(game.areaAt(point.x, point.z)).toBeUndefined();
    expect(stops[game.nearest()]!.name).toBe("大南校门");
    expect(game.landmarkDistance(game.nearest())).toBeGreaterThan(320);
    expect(walkingArea(game).name).toBe("思明校区");
  }
  stand(game, { x: -419.76, z: -592.43 });
  expect(walkingArea(game).name).toBe("凌云园区");
});

test("ordinary forward input climbs from Jingxian to the Lingyun Eight walk point", () => {
  const game = district();
  const place = searchPlaces("凌云8", "").find(({ key }) => key === "b394429");
  if (!place) throw new Error("Missing Lingyun Eight walk point");
  const target = walkTarget(place);
  for (const steady of [true, false]) {
    stand(game, start);
    const guide = new WalkingGuide(game, target, true);
    for (let i = 0; i < 600 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    const labels = [walkingArea(game).name];
    let steepest = 0;
    const dt = 1 / 60;
    for (let i = 0; i < 3000 && guide.following && distance(game.player, target) >= 0.4; i++) {
      const input = guide.steer(0, 1, dt, steady);
      game.tick(dt, input?.x ?? 0, input?.y ?? 1, false, false);
      guide.update();
      const name = walkingArea(game).name;
      if (name !== labels.at(-1)) labels.push(name);
      steepest = Math.max(steepest, game.groundGrade(game.player.yaw));
    }
    expect(guide.id).toBe(target);
    expect(labels).toEqual(["敬贤", "思明校区", "凌云园区"]);
    expect(steepest).toBeGreaterThan(0.09);
    for (let i = 0; i < 72; i++) game.tick(dt, 0, 0, false, false);
    expect(distance(game.player, target)).toBeLessThan(0.4);
    expect(game.speed).toBe(0);
    expect(game.relocations).toBe(0);
    guide.dispose();
  }
}, 10000);

test("the opening, gate outline and directory approach retain the gate label", () => {
  const game = new Game();
  expect(walkingArea(game).name).toBe("大南校门");
  stand(game, stops[0]!);
  expect(walkingArea(game).name).toBe("大南校门");
  const place = searchPlaces("大南校门", "").find(({ key }) => key === "b392865");
  if (!place) throw new Error("Missing Danan Gate walk point");
  stand(game, walkTarget(place));
  expect(walkingArea(game).name).toBe("大南校门");
  for (const [point, expected] of [
    [{ x: -1280, z: -320 }, "群贤校门"],
    [{ x: -160, z: 175 }, "白城校门"],
  ] as const) {
    stand(game, point);
    expect(stops[game.nearest()]!.name).toBe(expected);
    expect(walkingArea(game).name).toBe("思明校区");
  }
});

test("street-side courtyard stops use their containing areas", () => {
  const game = district();
  for (const gate of courtyardGatePlaces.filter((gate) => !lingyunGatePlaces.includes(gate))) {
    const [x, z] = gate.walk;
    stand(game, { x: x!, z: z! });
    const area = gate.name.startsWith("丰庭") ? "丰庭园区" : "大南住宅区";
    expect(walkingArea(game).name).toBe(area);
  }
});

test("Lingyun street-side courtyard stops use the Lingyun walking area", () => {
  const game = district();
  for (const gate of lingyunGatePlaces) {
    const [x, z] = gate.walk;
    stand(game, { x: x!, z: z! });
    expect(walkingArea(game).name).toBe("凌云园区");
  }
});

test("the unmarked west hillside uses the Siming map label throughout the recorded approach", () => {
  const game = district();
  for (const [x, z, nearest] of [
    [-1164.72, -696.54, "南普陀寺"],
    [-1187.88, -679.12, "南普陀寺"],
    [-1206.12, -654.01, "群贤校门"],
    [-1265.6, -648.52, "群贤校门"],
    [-1295.51, -651.03, "群贤校门"],
    [-1323.84, -656.78, "群贤校门"],
    [-1371.91, -679.54, "群贤校门"],
    [-1393.1, -695.44, "群贤校门"],
    [-1413.89, -714.37, "群贤校门"],
    [-1426.79, -739.24, "群贤校门"],
    [-1438.08, -767.33, "群贤校门"],
  ] as const) {
    stand(game, { x, z });
    expect(game.areaAt(x, z)).toBeUndefined();
    const id = game.nearest();
    expect(stops[id]!.name).toBe(nearest);
    expect(game.landmarkDistance(id)).toBeGreaterThan(300);
    expect(walkingLocation(game, walkingArea(game))).toEqual({
      name: "思明校区",
      en: "Siming Campus",
    });
  }
});

test("the walking label keeps containing areas and nearby landmarks", () => {
  const game = district();
  stand(game, start);
  const area = game.areaAt(start.x, start.z)!;
  expect(area.name).toBe("敬贤");
  expect(walkingLocation(game, walkingArea(game))).toBe(area);

  const local = new Game();
  for (const name of ["南普陀寺", "群贤校门"]) {
    const landmark = stops.find((stop) => stop.name === name)!;
    stand(local, landmark);
    expect(walkingLocation(local, walkingArea(local))).toBe(landmark);
  }
});
