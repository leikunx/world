import { CanvasTexture, Scene } from "three";
import { Game } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { transitNetwork } from "../src/pages/home/transit-path";
import { furniture, platformBase } from "../src/pages/home/transit-platform";

const network = transitNetwork();
const stop = network.stops.get("westBack")!;

export function loadDistrict(high: boolean, scene = new Scene()) {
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
  class Canvas {
    width = 1;
    height = 1;
    getContext() {
      return context;
    }
  }
  const globals = {
    document: { createElement: () => new Canvas() },
    HTMLCanvasElement: Canvas,
  };
  const keys = Object.keys(globals) as Array<keyof typeof globals>;
  const previous = keys.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
  for (const key of keys)
    Object.defineProperty(globalThis, key, { value: globals[key], configurable: true });
  try {
    const canvas = new Canvas() as unknown as HTMLCanvasElement;
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Load the terrain, road furniture, bridge approaches, and campus walls.
    }
  } finally {
    keys.forEach((key, i) => {
      const saved = previous[i];
      if (saved) Object.defineProperty(globalThis, key, saved);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  for (const platform of network.stops.values()) game.obstacles.push(...furniture(platform));
  const { y, slope } = platformBase(stop);
  game.kerbHeight = (x, z) => {
    const u = (x - stop.x) * stop.dx + (z - stop.z) * stop.dz;
    const v = (z - stop.z) * stop.dx - (x - stop.x) * stop.dz;
    if (Math.abs(u) <= 4.19 && Math.abs(v) <= 1.28) return y + slope * u;
  };
  return game;
}
