import { expect, spyOn, test } from "bun:test";
import * as T from "three";
import { loadWaterTraining, roofMap } from "../src/pages/home/blender-buildings";
import { installLandmark } from "../src/pages/home/landmark-models";
import * as transfer from "../src/pages/home/model-transfer";
import { visitShaders } from "../src/pages/home/visit-shaders";

function setup(lost = false) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera();
  const previous = new T.WebGLRenderTarget();
  const target = new T.WebGLRenderTarget();
  const history = [previous];
  const pending = Promise.withResolvers<T.Object3D>();
  const entries: T.Object3D[] = [];
  const renderer = {
    getContext: () => ({ isContextLost: () => lost }),
    getRenderTarget: () => history.at(-1),
    setRenderTarget: (next: T.WebGLRenderTarget) => history.push(next),
    compileAsync: (root: T.Object3D, eye: T.Camera, world: T.Scene) => {
      if (eye === camera && world === scene && history.at(-1) === target) entries.push(root);
      return pending.promise;
    },
  } as unknown as T.WebGLRenderer;
  const prepare = visitShaders(scene, camera, renderer, target);
  return { scene, previous, target, history, pending, entries, renderer, prepare };
}

test("the desktop pass restores its old target before nearby shaders finish", async () => {
  const { prepare, pending, entries, history, previous, target } = setup();
  const model = new T.Group();
  const ready = prepare(model);
  expect(entries).toEqual([model]);
  expect(history).toEqual([previous, target, previous]);
  pending.resolve(model);
  await ready;
  expect(history).toHaveLength(3);
});

test("loss of the context or a stalled driver cannot park a visitor indefinitely", async () => {
  const lost = setup(true);
  const model = new T.Group();
  await lost.prepare(model);
  expect(lost.history).toHaveLength(1);
  expect(lost.entries).toHaveLength(0);
  const { prepare, entries, pending } = setup();
  await prepare(model);
  expect(entries).toEqual([model]);
  pending.resolve(model);
});

test("driver errors before and after linking allow normal on-demand rendering", async () => {
  const warning = spyOn(console, "warn").mockImplementation(() => {});
  try {
    for (const sync of [true, false]) {
      const { prepare, renderer, history, previous, target, pending } = setup();
      if (sync)
        renderer.compileAsync = () => {
          throw new Error("compile failed");
        };
      const ready = prepare(new T.Group());
      if (!sync) pending.reject(new Error("link failed"));
      await ready;
      expect(history).toEqual([previous, target, previous]);
    }
    expect(warning).toHaveBeenCalledTimes(2);
  } finally {
    warning.mockRestore();
  }
});

function stagedVisit() {
  const scene = new T.Scene();
  const registered: T.Object3D[] = [];
  const started = Promise.withResolvers<T.Object3D>();
  const release = Promise.withResolvers<void>();
  scene.userData.lightAddedMeshes = (root: T.Object3D) => registered.push(root);
  scene.userData.prepareVisit = (model: T.Object3D) => {
    started.resolve(model);
    return release.promise;
  };
  return { scene, registered, started, release };
}

const asset = (name: string) =>
  Bun.file(new URL("../public/assets/" + name + ".glb", import.meta.url)).arrayBuffer();

test("the Furong arcade first registers its materials and joins only when ready", async () => {
  const { scene, registered, started, release } = stagedVisit();
  const done = installLandmark(scene, "furong-arcade", await asset("furong-arcade"));
  const root = await started.promise;
  expect(registered[0]).toBe(root);
  expect(root.parent).toBeNull();
  release.resolve();
  await done;
  expect(scene.children).toHaveLength(1);
  expect(scene.getObjectByName("furong-arcade")).toBe(root);
});

test("water training never publishes a collision roof before the visible shelter", async () => {
  const { scene, registered, started, release } = stagedVisit();
  const roofs = roofMap();
  const calls = spyOn(roofs.surfaces, "add");
  const load = spyOn(transfer, "modelBytes").mockResolvedValue(await asset("watersports"));
  try {
    const campus = Promise.resolve({
      scene: new T.Group(),
      count: 0,
      surveyCount: 0,
      roofs,
      roofHeight: roofs.height,
      surfaces: roofs.surfaces,
    });
    const done = loadWaterTraining(scene, campus);
    const root = await started.promise;
    expect(registered[0]).toBe(root);
    expect(root.parent).toBeNull();
    expect(calls).not.toHaveBeenCalled();
    release.resolve();
    await done;
    expect(root.parent).toBe(scene);
    expect(calls.mock.calls.length).toBeGreaterThan(0);
    expect(calls.mock.calls.every(([node]) => node.name.includes("折檐船屋"))).toBe(true);
  } finally {
    load.mockRestore();
    calls.mockRestore();
  }
});
