import { expect, test } from "bun:test";
import {
  AnimationMixer,
  Bone,
  Box3,
  Group,
  Mesh,
  PerspectiveCamera,
  SkinnedMesh,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isSaveData } from "../../backend-service/save";
import { wingTrails } from "../src/pages/home/changfeng";
import { Game } from "../src/pages/home/game";
import { setSkin, egret, mechSkins, outfits, skinName } from "../src/pages/home/outfits";
import { expandModel } from "../src/shared/expand-model";
import { packChangfeng } from "../../development-automation/changfeng";
import { geometryAttributes } from "../src/shared/geometry-transfer";
import { unpackChangfeng } from "../src/pages/home/changfeng-transfer";
import { partBytes } from "../src/shared/parts";

test("v1 saves preserve independent character wardrobes, including explicit orange", () => {
  const game = new Game();
  expect(game.character).toBe("lanyu");
  expect(skinName(game)).toBe("海盐橙");
  game.experiences = ["field", "lake"];
  game.character = "changfeng";
  const fresh = game.snapshot();
  expect(fresh.character).toBe("changfeng");
  game.restore(fresh);
  expect(skinName(game)).toBe("霜刃");
  game.character = "lanyu";
  game.outfit = egret;
  const legacy = game.snapshot();
  expect(legacy.character).toBeUndefined();
  expect(legacy.mechSkin).toBeUndefined();
  for (const [id, name] of outfits.entries()) {
    const old = { ...legacy, ...(id === egret ? {} : { outfit: id }) };
    game.restore(old);
    expect(game.character).toBe("lanyu");
    expect(skinName(game)).toBe(name);
    expect(game.snapshot()).toEqual(old);
    game.character = "changfeng";
    for (const [skin, label] of mechSkins.entries()) {
      expect(skinName(game)).toBe(label);
      const state = game.snapshot();
      expect(isSaveData(state)).toBe(true);
      const next = new Game();
      next.restore(state);
      expect(next.character).toBe("changfeng");
      expect(next.mechSkin).toBe(skin);
      expect(next.snapshot()).toEqual(state);
      next.character = "lanyu";
      expect(skinName(next)).toBe(name);
      setSkin(next, (id + 1) % outfits.length);
      next.restore(next.snapshot());
      expect(next.mechSkin).toBe(skin);
      expect(next.outfit).toBe((id + 1) % outfits.length);
      setSkin(game, (skin + 1) % mechSkins.length);
    }
    expect(game.mechSkin).toBe(0);
    expect(game.outfit).toBe(id);
  }
  for (const character of ["unknown", 3, null, {}]) {
    expect(isSaveData({ ...legacy, character })).toBe(false);
  }
  for (const mechSkin of [-1, 0.5, mechSkins.length, null, "1"]) {
    expect(isSaveData({ ...legacy, mechSkin })).toBe(false);
  }
});

test("Changfeng's blades, thrust axes, red tails and all poses survive the web transfer", async () => {
  const source = await Bun.file(
    new URL("../public/assets/changfeng.glb", import.meta.url),
  ).arrayBuffer();
  const frame = Bun.zstdCompressSync(new Uint8Array(packChangfeng(source.slice(0))), { level: 19 });
  expect(frame.byteLength).toBeLessThanOrEqual(2 * partBytes);
  // Leave space on the cold path for the entrance, stair and seating controls.
  expect(frame.byteLength).toBeLessThan(160_000);
  const data = expandModel({
    buffer: new Uint8Array(frame).buffer,
    raw: source.byteLength,
    encoding: "changfeng",
  });
  expect(Buffer.from(data).equals(Buffer.from(source))).toBe(true);
  const { scene, animations } = await new GLTFLoader().parseAsync(data, "");
  const parts = scene.getObjectByName("Changfeng")!.children as SkinnedMesh[];
  expect(
    parts
      .map((mesh) => mesh.material)
      .flat()
      .map((m) => m.name),
  ).toEqual(
    expect.arrayContaining(["CF Ink", "CF Pearl", "CF Silk", "CF Ivory", "CF Ion", "CF Core"]),
  );
  let triangles = 0;
  const vector = new Vector3();
  const soles: [SkinnedMesh, number][] = [];
  for (const mesh of parts) {
    const geom = mesh.geometry;
    triangles += geom.index!.count / 3;
    const p = geom.getAttribute("position"),
      n = geom.getAttribute("normal"),
      j = geom.getAttribute("skinIndex"),
      w = geom.getAttribute("skinWeight");
    let bad = 0;
    for (let i = 0; i < p.count; i++) {
      const len = vector.fromBufferAttribute(n, i).length();
      if (mesh.skeleton.bones[j.getX(i)]?.name.startsWith("Boot_")) soles.push([mesh, i]);
      if (
        !Number.isFinite(vector.fromBufferAttribute(p, i).length()) ||
        !Number.isFinite(len) ||
        Math.abs(len - 1) > 0.001 ||
        w.getX(i) !== 1 ||
        !mesh.skeleton.bones[j.getX(i)]
      )
        bad++;
    }
    expect(bad).toBe(0);
  }
  expect(triangles).toBeGreaterThan(16000);
  expect(triangles).toBeLessThan(32000);
  const mixer = new AnimationMixer(scene);
  expect(animations.map((a) => a.name).sort()).toEqual([
    "Bike",
    "Drop",
    "Glide",
    "Hover",
    "Idle",
    "Run",
    "Surf",
  ]);
  for (const clip of animations) {
    expect(clip.duration).toBeCloseTo(1, 5);
    mixer.clipAction(clip).reset().play();
    for (const phase of [0, 0.25, 0.5, 0.75]) {
      mixer.setTime(phase);
      scene.updateMatrixWorld(true);
      for (const side of ["L", "R"]) {
        const joint = (key: string) => scene.getObjectByName(key + "_" + side)!;
        const tip = joint("Wake");
        expect(tip.parent).toBe(joint("Wing"));
        expect(joint("Vernier").parent).toBe(joint("Shin"));
        expect(joint("Sash4").parent).toBe(joint("Sash3"));
        expect(joint("Vane")).toBeInstanceOf(Bone);
        const halfSpan = Math.abs(tip.getWorldPosition(vector).x);
        expect(halfSpan).toBeGreaterThan(0.9);
        expect(halfSpan).toBeLessThan(1.9);
        if (clip.name === "Hover" || clip.name === "Glide") {
          expect(halfSpan).toBeGreaterThan(1.55);
          const axis = vector.set(0, -1, 0).transformDirection(joint("Exhaust").matrixWorld);
          expect(clip.name === "Hover" ? axis.y : axis.z).toBeLessThan(-0.9);
        }
      }
      for (const mesh of parts) {
        mesh.computeBoundingBox();
        const box = mesh.boundingBox!;
        expect(
          Math.max(...box.max.toArray().map(Math.abs), ...box.min.toArray().map(Math.abs)),
        ).toBeLessThan(3);
      }
    }
    if (clip.name === "Run") {
      // The actor sits 22 mm above the ground. Check every baked frame,
      // including the double flight phase between alternating footsteps.
      for (let i = 0; i < 30; i++) {
        mixer.setTime(i / 30);
        scene.updateMatrixWorld(true);
        let floor = Infinity;
        for (const [mesh, index] of soles) {
          floor = Math.min(floor, mesh.getVertexPosition(index, vector).y + 0.022);
        }
        expect(floor).toBeGreaterThanOrEqual(0);
        expect(floor).toBeLessThan(0.1);
      }
    }
    if (clip.name === "Hover") {
      // Frame 383 in the 576 x 324 reference. Compare the projection at
      // the normal flight distance with the view aligned to the backpack.
      mixer.setTime(0.16);
      scene.updateMatrixWorld(true);
      const camera = new PerspectiveCamera(61, 576 / 324, 0.1, 90);
      camera.position.set(0, 1.32 + 4.16 * Math.sin(0.355), -4.16 * Math.cos(0.355));
      camera.lookAt(0, 1.32, 0);
      camera.updateMatrixWorld();
      const span = (name: string) => {
        const x = (side: string) =>
          scene
            .getObjectByName(name + "_" + side)!
            .getWorldPosition(vector)
            .project(camera).x;
        return Math.abs(x("R") - x("L")) * 288;
      };
      expect(span("Wake") / 2).toBeGreaterThanOrEqual(122);
      expect(span("Wake") / 2).toBeLessThanOrEqual(130);
      expect(span("Wing") / 2).toBeGreaterThanOrEqual(32);
      expect(span("Wing") / 2).toBeLessThanOrEqual(39);
      expect(span("Exhaust")).toBeGreaterThanOrEqual(28);
      expect(span("Exhaust")).toBeLessThanOrEqual(32);

      // Align on the blue light on the backpack, not the centre of the
      // frame. The camera in the recording pans as the pilot turns.
      const hub = new Box3();
      const lower = new Box3();
      const armor = new Box3();
      for (const part of parts) {
        const position = part.geometry.getAttribute("position");
        const skinIndex = part.geometry.getAttribute("skinIndex");
        const core = !Array.isArray(part.material) && part.material.name === "CF Core";
        for (let i = 0; i < position.count; i++) {
          const joint = part.skeleton.bones[skinIndex.getX(i)]!.name;
          const box =
            core && joint === "Pack"
              ? hub
              : joint.startsWith("Vane_")
                ? lower
                : joint.startsWith("Guard_")
                  ? armor
                  : undefined;
          if (!box) continue;
          part.getVertexPosition(i, vector).project(camera);
          box.expandByPoint(vector.set(vector.x * 288, -vector.y * 162, 0));
        }
      }
      const center = hub.getCenter(vector).y;
      const tip = scene.getObjectByName("Wake_L")!.getWorldPosition(vector).project(camera);
      const rise = center + tip.y * 162;
      expect(rise).toBeGreaterThanOrEqual(55);
      expect(rise).toBeLessThanOrEqual(65);
      expect(lower.max.y - center).toBeGreaterThanOrEqual(51);
      expect(lower.max.y - center).toBeLessThanOrEqual(61);
      expect(lower.getSize(vector).x / 2).toBeGreaterThanOrEqual(87);
      expect(lower.getSize(vector).x / 2).toBeLessThanOrEqual(96);
      expect(armor.getSize(vector).x).toBeGreaterThanOrEqual(75);
      expect(armor.getSize(vector).x).toBeLessThanOrEqual(83);
    }
    mixer.stopAllAction();
  }
});

test("wing trails retain thickness while banking and reset after a pause or teleport", () => {
  const rig = new Group();
  const tip = new Group();
  tip.position.set(-1.6, 2.1, -0.5);
  rig.add(tip);
  const trail = wingTrails(rig, [tip]);
  const wake = rig.children.find((child) => child instanceof Mesh) as Mesh;
  const points = wake.geometry.getAttribute("position");
  const sample = (index: number) =>
    new Vector3().fromBufferAttribute(points, index).sub(tip.position);
  const extent = () => {
    const box = new Box3();
    for (let i = 0; i < points.count; i++) box.expandByPoint(sample(i));
    return box.getSize(new Vector3());
  };
  trail.update(0, 1);
  for (let frame = 1; frame <= 12; frame++) {
    rig.position.z = frame * 0.81;
    trail.update(frame / 60, 1);
  }
  expect(extent().z).toBeGreaterThan(3);
  // Looking along one diagonal of a flat strip used to hide the whole trail.
  for (let degree = 0; degree < 180; degree += 15) {
    const normal = new Vector3(
      Math.cos((degree * Math.PI) / 180),
      Math.sin((degree * Math.PI) / 180),
      0,
    );
    let width = 0;
    for (let i = 0; i < points.count; i++) width = Math.max(width, Math.abs(sample(i).dot(normal)));
    expect(width).toBeGreaterThan(0.009);
  }
  rig.rotation.z = 0.34;
  rig.position.z += 0.82;
  trail.update(13 / 60, 1);
  expect(extent().x + extent().y).toBeGreaterThan(0.4);
  rig.position.z += 120;
  trail.update(14 / 60, 1);
  expect(extent().length()).toBeLessThan(0.04);
  rig.position.z += 3;
  trail.update(1, 1);
  expect(extent().length()).toBeLessThan(0.04);
  trail.update(1.02, 0);
  expect(wake.visible).toBe(false);
});

test("Changfeng normal references are local and validated before expansion", async () => {
  const source = await Bun.file(
    new URL("../public/assets/changfeng.glb", import.meta.url),
  ).arrayBuffer();
  const packed = packChangfeng(source);
  let first: number | undefined;
  geometryAttributes(packed, (data, _stride, name) => {
    if (name === "NORMAL") first ??= data.byteOffset;
  });
  expect(first).toBeDefined();
  for (const [offset, message] of [
    [0, "Invalid normal stream"],
    [4, "Invalid normal reference"],
  ] as const) {
    const invalid = packed.slice(0);
    new DataView(invalid).setUint32(first! + offset, 0xffffffff, true);
    expect(() => unpackChangfeng(invalid)).toThrow(message);
  }
});
