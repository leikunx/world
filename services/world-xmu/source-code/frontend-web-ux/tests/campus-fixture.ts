import { CanvasTexture, Scene } from "three";
import { Game } from "../src/pages/home/game";
import { worldSections } from "../src/pages/home/scenery";
import { WalkSurfaces } from "../src/pages/home/walk-surfaces";

// Bun keeps a module registry per worker. Build the real district once per
// detail level in this process. No scene or result survives a test run.
const campuses = new Map<boolean, { scene: Scene; game: Game }>();

function campus(high: boolean) {
  const existing = campuses.get(high);
  if (existing) return existing;
  const game = new Game();
  const scene = new Scene();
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
    for (const _ of worldSections(scene, game, high, new CanvasTexture(canvas))) {
      // Drain every section, including the late collision and planting passes.
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  const value = { scene, game };
  campuses.set(high, value);
  return value;
}

// The runtime compares lake outlines by identity. Keep those static outlines
// and the bridge path, but never share actors, mutable lists or a collision grid.
export function campusGame(high: boolean) {
  const source = campus(high).game;
  const game = new Game();
  game.obstacles = source.obstacles.map((item) => ({ ...item }));
  game.areas = source.areas.map((item) => ({ ...item }));
  game.walls = source.walls.slice();
  game.footbridge = source.footbridge;
  if (source.walks) game.walks = Object.assign(new WalkSurfaces(), structuredClone(source.walks));
  return game;
}

// Only tests that inspect the rendered district need scene nodes. Clone the
// hierarchy so adding a model and setting transforms stay local to the test.
// Shared mesh buffers and materials are read-only. Tests that paint signs or
// build the roadway with a real canvas supply their own document and scene.
export function campusScene(high: boolean) {
  const source = campus(high).scene;
  const scene = new Scene();
  const { pavedAreas, haiyunPaths } = source.userData;
  // Court registration relies on the original outline objects.
  scene.userData = {
    ...source.userData,
    pavedAreas: pavedAreas.slice(),
    haiyunPaths: haiyunPaths.slice(),
  };
  for (const child of source.children) scene.add(child.clone());
  scene.updateMatrixWorld(true);
  return { scene, game: campusGame(high) };
}
