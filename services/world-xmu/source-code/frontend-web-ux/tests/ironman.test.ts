import { staticRays } from "./camera-occlusion";
import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { isSaveData } from "../../backend-service/save";
import { Game, distance } from "../src/pages/home/game";
import { lakeFlight } from "../src/pages/home/lake-flight";
import {
  armorFps,
  gestureStart,
  shellEnd,
  shellMaterials,
  suitDuration,
  touchWeight,
} from "../src/pages/home/ironman-motion";
import { ironMan } from "../src/pages/home/ironman";
import { rigMesh, disposeRig } from "../src/pages/home/rig-mesh";
import { costume } from "../src/pages/home/live-costume";
import { locationOf } from "../src/pages/home/campus-link";
import { skinIndex, skinNames, setSkin } from "../src/pages/home/outfits";
import { frame, west } from "../src/pages/home/arts/axes";
import { artsBuildings } from "../src/pages/home/arts";
import { Campus } from "../src/pages/home/campus";
import { registerArtsRoofs } from "./arts-roofs";
import { shotAt, compose } from "../src/pages/ironman/replay";

function field(skin = 0) {
  const game = new Game();
  game.walkTo({ x: -744.4, z: 84.8 }, 0);
  game.character = "ironman";
  game.experiences = ["lake", "field"];
  game.styles = { ironman: skin, qingxian: 2 };
  game.syncArmor(true);
  return game;
}
function tick(game: Game, frames: number, hz = 60) {
  for (let i = 0; i < frames; i++) game.tick(1 / hz, 0, 0, false, false);
}

test("064-17 • two loadable forms, independent of the legacy skins and the two orbit unlocks", () => {
  const game = field();
  expect(skinNames(game.character)).toEqual(["黑衫", "红金战甲"]);
  setSkin(game, 2);
  expect(skinIndex(game)).toBe(0);
  const saved = game.snapshot();
  expect(isSaveData(saved)).toBe(true);
  for (const invalid of [-1, 0.5, 2, 3, "1", null]) {
    expect(isSaveData({ ...saved, styles: { ironman: invalid } })).toBe(false);
  }
  game.restore({ ...saved, experiences: ["lake"] });
  expect(game.character).toBe("lanyu");
  expect(game.toggleArmor()).toBeUndefined();
  game.restore(saved);
  expect(game.character).toBe("ironman");
  expect(game.toggleArmor()).toContain("着甲");
  tick(game, 31);
  const cursor = game.armor.frame;
  const transition = game.snapshot();
  expect(transition.styles).toEqual({ ironman: 1, qingxian: 2 });
  expect(locationOf(game)).toMatchObject({ character: "ironman", avatar: "lanyu", skin: 1 });
  game.toggleArmor();
  expect(game.armor.frame).toBe(cursor);
  tick(game, 1);
  expect(game.armor.frame).toBeLessThan(cursor);
  game.restore(transition);
  expect(game.armor.frame).toBe(shellEnd);
  expect(game.preparingFlight).toBe(false);
  expect(game.flying).toBe(false);
});

for (const hz of [24, 30, 60, 120]) {
  test("064-03/13/16 • one gesture before powered flight, no early disarm at " + hz + " Hz", () => {
    const game = field();
    const start = game.height;
    expect(game.toggleFlight()).toContain("着甲");
    const last = Math.ceil(suitDuration * hz) - 1;
    tick(game, last, hz);
    expect(game.armor.frame).toBeCloseTo(gestureStart + (last * armorFps) / hz, 6);
    expect(game.height).toBe(start);
    expect(game.flying).toBe(false);
    tick(game, 1, hz);
    expect(game.armor.frame).toBeCloseTo(shellEnd, 8);
    expect(game.flying).toBe(true);
    expect(game.toggleArmor()).toBeUndefined();
    tick(game, 3 * hz, hz);
    const ceiling = game.height;
    expect(ceiling).toBeGreaterThan(start + 10);
    game.toggleFlight();
    tick(game, Math.floor(hz / 2), hz);
    const time = Math.floor(hz / 2) / hz;
    expect(game.height).toBeCloseTo(ceiling - 7.5 * time - (9.81 * time * time) / 2, 6);
    expect(game.falling).toBe(true);
    expect(game.armor.frame).toBe(shellEnd);
    expect(game.toggleFlight()).toContain("重新腾云");
    expect(game.preparingFlight).toBe(false);
    expect(game.armor.forward).toBe(true);
    tick(game, 2 * hz, hz);
    game.toggleFlight();
    for (let i = 0; i < 4 * hz && game.flying; i++) {
      expect(game.styles.ironman).toBe(1);
      tick(game, 1, hz);
    }
    expect(game.flying).toBe(false);
    expect(game.styles.ironman).toBe(0);
    expect(game.armor.changing).toBe(true);
    tick(game, 2 * hz, hz);
    expect(game.armor.frame).toBe(gestureStart);
    expect(locationOf(game).skin).toBe(0);
  });
}

test("064-17 • cancellation, relocation, an obstruction or changing pilots retires a pending launch", () => {
  for (const interrupt of ["F", "T", "reset", "move", "roof", "other", "bike"]) {
    const game = field();
    game.toggleFlight();
    tick(game, 12);
    if (interrupt === "F") expect(game.toggleFlight()).toContain("取消");
    if (interrupt === "T") game.toggleArmor();
    if (interrupt === "reset") game.reset();
    if (interrupt === "move") expect(game.walkTo({ x: -734.5, z: 94.7 }, 0)).toBe(true);
    if (interrupt === "roof") Object.defineProperty(game, "flightBlockedReason", { value: "室内" });
    if (interrupt === "other") game.character = "changfeng";
    if (interrupt === "bike") game.toggleBike();
    tick(game, 160);
    expect(game.preparingFlight, interrupt).toBe(false);
    expect(game.flying, interrupt).toBe(false);
  }
});

test("064-12 • both looks ride, wing mode hands off to the thrusters without a second launch", () => {
  for (const skin of [0, 1]) {
    const game = field(skin);
    game.toggleBike();
    expect(game.biking).toBe(true);
    expect(skinIndex(game)).toBe(skin);
    game.toggleFlight();
    expect(game.flying).toBe(true);
    expect(game.biking).toBe(true);
    tick(game, 150);
    const before = game.height;
    game.toggleBike();
    expect(game.height).toBe(before);
    expect(game.biking).toBe(false);
    expect(game.armor.frame).toBe(shellEnd);
    expect(game.styles.ironman).toBe(1);
    game.toggleBike();
    game.toggleFlight();
    expect(game.falling).toBe(true);
    game.toggleFlight();
    expect(game.biking).toBe(true);
  }
});

test("284-15 • restoring powered lake flight normalizes the suit, leaving the free camera in place", () => {
  const game = field();
  const save = lakeFlight(game.snapshot());
  game.restore(save);
  expect(game.firstPerson).toBe(true);
  expect(game.armor.frame).toBe(shellEnd);
  expect(game.styles.ironman).toBe(1);
  expect(game.view).toBe(save.view);
  expect(game.pitch).toBe(save.pitch);
  game.changeView();
  expect(game.firstPerson).toBe(false);
  game.toggleFlight();
  expect(game.falling).toBe(true);
  tick(game, 240);
  expect(game.boating).toBe(true);
  expect(game.armor.frame).toBe(gestureStart);
});

test("074-16 • music terrace landing restores the supported floor, and a shirt launch stays blocked inside", () => {
  const game = field();
  const campus = new Campus(new T.Scene(), game, true);
  campus.sign = () => {};
  artsBuildings(campus);
  registerArtsRoofs(campus);
  expect(game.teleport(frame(west, 14, 14.38), 0, undefined, 3)).toBe(true);
  expect(game.toggleFlight()).toBe(game.flightBlockedReason!);
  expect(game.preparingFlight).toBe(false);
  const terrace = frame(west, 18, 38.8);
  expect(game.teleport(terrace, 0, undefined, 4)).toBe(true);
  const level = game.height;
  game.toggleFlight();
  tick(game, 300);
  expect(game.height).toBeGreaterThan(level + 12);
  game.toggleFlight();
  expect(game.approachingRoof).toBe(true);
  tick(game, 240);
  expect(distance(game.player, terrace)).toBeLessThan(0.01);
  expect(game.height).toBeCloseTo(level, 4);
  expect(game.footSupport?.floor).toBe(4);
  expect(game.armor.frame).toBe(gestureStart);
  game.toggleFlight();
  tick(game, 300);
  expect(game.flying).toBe(true);
});

async function model() {
  const loader = new GLTFLoader();
  loader.register(() => ({ name: "rig-only", loadTexture: async () => new T.Texture() }));
  return loader.parseAsync(
    await Bun.file(new URL("../public/assets/ironman.glb", import.meta.url)).arrayBuffer(),
    "",
  );
}
function visible(root: T.Object3D) {
  const list = new Set<string>();
  root.traverseVisible((o) => {
    if (o instanceof T.SkinnedMesh) list.add(o.material.name);
  });
  return list;
}

test("064-01/02/09/12 • party and photo silhouettes do not share a form, pose or skeleton", async () => {
  const asset = await model();
  const a: Peer = { ...locationOf(field()), id: "0123456789", name: "人形" };
  const b: Peer = { ...a, skin: 1, name: "战甲" };
  const human = costume(asset, a);
  const metal = costume(asset, b);
  human.animate(a, 0.1);
  metal.animate(b, 0.4);
  expect(visible(metal.model)).toEqual(shellMaterials);
  expect(visible(human.model).has("Hair")).toBe(true);
  expect(visible(human.model).has("Lens")).toBe(true);
  for (const material of shellMaterials) expect(visible(human.model).has(material)).toBe(false);
  expect(human.model.getObjectByName("Hand_R")).not.toBe(metal.model.getObjectByName("Hand_R"));
  human.dispose();
  expect(visible(metal.model)).toEqual(shellMaterials);
  metal.dispose();
  disposeRig(asset.scene);
});

test("064-03–15 • skinned chest touch, reversible replay, particles and four bone-bound jets", async () => {
  const asset = await model();
  const { scene: root, animations } = asset;
  const mesh = rigMesh(root, "Avatar");
  const rig = ironMan(root, animations);
  const mixer = new T.AnimationMixer(root);
  const actions = new Map(animations.map((clip) => [clip.name, mixer.clipAction(clip)]));
  const g = field();
  const hand = root.getObjectByName("Hand_R")!;
  const right = () => hand.getWorldPosition(new T.Vector3());
  const pose = (n: number) => {
    rig.reset();
    compose(actions, n);
    mixer.update(0);
    rig.step(g, 0, n);
  };
  const flakes = root.children.find((o) => o instanceof T.InstancedMesh) as T.InstancedMesh;
  pose(17);
  const down = right();
  expect(visible(root).has("Weave")).toBe(true);
  expect(visible(root).has("Main")).toBe(false);
  expect(touchWeight(25)).toBe(1);
  pose(25);
  const touched = right();
  expect(touched.y).toBeGreaterThan(down.y + 0.3);
  expect(Math.abs(touched.x)).toBeLessThan(0.22);
  pose(36);
  expect(flakes.visible).toBe(true);
  expect(flakes.count).toBeGreaterThan(0);
  expect(flakes.count).toBeLessThanOrEqual(440);
  pose(72);
  expect(visible(root)).toEqual(shellMaterials);
  expect(flakes.visible).toBe(false);
  pose(25);
  expect(right().distanceTo(touched)).toBeLessThan(1e-5);
  mesh.view(true);
  rig.step(g, 0, 72, true);
  root.traverseVisible((o) => {
    if (o instanceof T.SkinnedMesh) expect(o.geometry.index!.count).toBeGreaterThan(0);
  });
  expect(visible(root).has("Hair")).toBe(false);
  mesh.view(false);
  pose(72);
  expect(visible(root)).toEqual(shellMaterials);
  const sockets = ["Hand_L", "Hand_R", "Boot_L", "Boot_R"].map(
    (name) => root.getObjectByName(name + "Propulsion")!,
  );
  for (const s of sockets) expect(s.parent?.name).toBe(s.name.replace("Propulsion", ""));
  for (let frame = 0; frame < 248; frame++) {
    expect(shotAt(frame).every(Number.isFinite)).toBe(true);
    expect(shotAt(frame)[1]).toBeGreaterThan(1);
  }
  const air = {
    ...g,
    firstPerson: false,
    closeCamera: false,
    flying: true,
    falling: false,
    biking: false,
    boosted: false,
    speed: 0,
  };
  rig.step(air, 0, 172);
  const lengths = sockets.map((s) => s.scale.y);
  rig.step({ ...air, speed: 40, boosted: true }, 0, 212);
  sockets.forEach((s, i) => {
    expect(s.visible).toBe(true);
    expect(s.scale.y).toBeGreaterThan(lengths[i]!);
  });
  rig.clock.set(false, true);
  rig.step(g, 0);
  expect(sockets.every((s) => !s.visible)).toBe(true);
  rig.step({ ...air, firstPerson: true }, 0, 214);
  expect(sockets.every((s) => !s.visible)).toBe(true);
  rig.dispose();
  expect(sockets.every((s) => s.parent === null)).toBe(true);
  expect(flakes.parent).toBeNull();
  mesh.releaseArms();
  mixer.stopAllAction();
  disposeRig(root);
});

test("064-02 • swept hair covers the crown, temples and back of the actual exported head", async () => {
  const { scene } = await model();
  const cover: T.Mesh[] = [];
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  scene.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    if (!["Hair", "Lock", "Skin"].includes(o.material.name)) return;
    // Test the undeformed geometry, ignoring the superposed helmet.
    const plane = new T.Mesh(o.geometry, mat);
    plane.name = o.material.name;
    cover.push(plane);
  });
  const ray = new T.Raycaster();
  const exposed: string[] = [];
  const castStatic = staticRays(cover);
  const center = new T.Vector3(0, 1.67, -0.005);
  const direction = new T.Vector3();
  for (let yaw = -180; yaw < 180; yaw += 10) {
    const angle = T.MathUtils.degToRad(yaw);
    const low = Math.abs(yaw) < 48 ? 35 : Math.abs(yaw) < 75 ? 23 : Math.abs(yaw) < 125 ? 8 : -12;
    for (let pitch = low; pitch <= 90; pitch += 9) {
      const phi = T.MathUtils.degToRad(pitch);
      direction.set(
        Math.sin(angle) * Math.cos(phi),
        Math.sin(phi),
        Math.cos(angle) * Math.cos(phi),
      );
      ray.ray.origin.copy(center).addScaledVector(direction, 0.22);
      ray.ray.direction.copy(direction).negate();
      const hit = castStatic(ray)[0];
      if (!hit || hit.object.name === "Skin") exposed.push(yaw + "/" + pitch);
    }
  }
  mat.dispose();
  disposeRig(scene);
  expect(exposed).toEqual([]);
});

test("064-H1/H3 • both visor lights sit in the sockets and close after the rear helmet", async () => {
  const { scene } = await model();
  const panel: T.Mesh[] = [];
  const mat = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const lights = [new T.Box3(), new T.Box3()] as const;
  const lit = new T.Vector3();
  let lastRear = 0,
    firstEye = Infinity;
  scene.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh) || !shellMaterials.has(o.material.name)) return;
    const plane = new T.Mesh(o.geometry, mat);
    plane.name = o.material.name;
    panel.push(plane);
    if (plane.name !== "Emitter") return;
    const positions = o.geometry.getAttribute("position"),
      times = o.geometry.getAttribute("uv");
    for (let i = 0; i < positions.count; i++) {
      lit.fromBufferAttribute(positions, i);
      if (lit.y < 1.54) continue;
      if (lit.z < 0) lastRear = Math.max(lastRear, times.getX(i) * 72);
      else {
        firstEye = Math.min(firstEye, times.getX(i) * 72);
        lights[lit.x < 0 ? 0 : 1].expandByPoint(lit);
      }
    }
  });
  expect(lastRear).toBeGreaterThan(62);
  expect(firstEye - lastRear).toBeGreaterThan(4);
  expect(firstEye).toBeLessThan(70);
  for (const box of lights) {
    const size = box.getSize(new T.Vector3());
    expect(size.x).toBeGreaterThan(0.05);
    expect(size.x).toBeLessThan(0.063);
    expect(size.y).toBeLessThan(0.018);
    expect(size.y).toBeGreaterThan(0.011);
  }
  expect(lights[0].max.x).toBeCloseTo(-lights[1].min.x, 5);
  expect(lights[1].min.x).toBeLessThan(0.016);
  expect(lights[1].min.x).toBeGreaterThan(0.009);
  // A luminous insert inside the shell would pass a bounding-box test but
  // could be hidden by the brow. Probe each visible slit and its gold rim.
  const ray = new T.Raycaster();
  const surface = (x: number, y: number) => {
    ray.ray.origin.set(x, y, 0.22);
    ray.ray.direction.set(0, 0, -1);
    return ray.intersectObjects(panel, false)[0]?.object.name;
  };
  for (const side of [-1, 1]) {
    for (const [x, y] of [
      [0.028, 1.653],
      [0.044, 1.656],
      [0.06, 1.659],
    ] as const) {
      expect(surface(x * side, y)).toBe("Emitter");
      expect(surface(x * side, y + 0.015)).toBe("Accent");
      expect(surface(x * side, y - 0.018)).toBe("Accent");
    }
  }
  for (let y = 1.546; y <= 1.708; y += 0.003) expect(surface(0, y)).toBeDefined();
  mat.dispose();
  disposeRig(scene);
});

test("064-F4 • disposing a suit restores its sources and releases only the last user's skin detail", async () => {
  const [first, second] = await Promise.all([model(), model()]);
  function watch({ scene, animations }: Awaited<ReturnType<typeof model>>) {
    const pieces: T.SkinnedMesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
    scene.traverse((o) => {
      if (o instanceof T.SkinnedMesh && o.material.name === "Skin") pieces.push(o);
    });
    const skin = pieces[0]!;
    const original = skin.material;
    const depth = skin.customDepthMaterial;
    let originalDisposals = 0;
    original.addEventListener("dispose", () => originalDisposals++);
    const suit = ironMan(scene, animations);
    expect(skin.material).not.toBe(original);
    const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" } as Parameters<
      T.Material["onBeforeCompile"]
    >[0];
    skin.material.onBeforeCompile(shader, {} as T.WebGLRenderer);
    const pores = shader.uniforms.follicles!.value as T.DataTexture;
    expect(pores.image.width).toBe(256);
    return {
      pores,
      release() {
        suit.dispose();
        expect(skin.customDepthMaterial).toBe(depth);
        expect(skin.material).toBe(original);
        expect(originalDisposals).toBe(0);
        disposeRig(scene);
        expect(originalDisposals).toBe(1);
      },
    };
  }
  const a = watch(first),
    b = watch(second);
  expect(a.pores).toBe(b.pores);
  let releases = 0;
  a.pores.addEventListener("dispose", () => releases++);
  a.release();
  expect(releases).toBe(0);
  b.release();
  expect(releases).toBe(1);
});
