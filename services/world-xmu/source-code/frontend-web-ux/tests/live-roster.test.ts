import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { costume } from "../src/pages/home/live-costume";
import { locationOf } from "../src/pages/home/campus-link";
import { Game } from "../src/pages/home/game";
import { avatarColor } from "../src/pages/home/roster-paint";
import { finishes } from "../src/pages/home/mech-colors";
import { characters, isCharacter, type Character } from "../../backend-service/characters";

const presence: Peer = {
  id: "0123456789",
  name: "访客",
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  mode: "foot",
  avatar: "lanyu",
  skin: 0,
  electric: false,
};

test("each live character raises a hand, waves, and returns to its own idle pose", async () => {
  const loader = new GLTFLoader();
  // Bun has no Image element. This test only needs the embedded skeleton and clips.
  loader.register(() => ({ name: "rig-only", loadTexture: async () => new T.Texture() }));
  for (const character of Object.keys(characters) as Character[]) {
    const path = new URL("../public/assets/" + character + ".glb", import.meta.url);
    const asset = await loader.parseAsync(await Bun.file(path).arrayBuffer(), "");
    const peer = { ...presence, character };
    const rig = costume(asset, peer);
    const point = (name: string) =>
      rig.model.getObjectByName(name)!.getWorldPosition(new T.Vector3());
    try {
      rig.animate(peer, 0.1);
      const base = point("Hand_R");
      const left = point("Hand_L");
      rig.animate(peer, 0, 0.53);
      const up = point("Hand_R");
      expect(up.y, character).toBeGreaterThan(point("UpperArm_R").y);
      rig.animate(peer, 0, 0.8);
      expect(point("Hand_R").distanceTo(up), character).toBeGreaterThan(0.04);
      expect(point("Hand_L").distanceTo(left), character).toBeLessThan(1e-5);
      rig.animate(peer, 0);
      expect(point("Hand_R").distanceTo(base), character).toBeLessThan(1e-5);
    } finally {
      rig.dispose();
    }
  }
});

test("online movement reports the active character's skin with a legacy avatar fallback", () => {
  const game = Object.assign(new Game(), { styles: { qingxian: 1, linyu: 2 } });
  game.character = "lanyu";
  game.outfit = 3;
  expect(locationOf(game)).toMatchObject({ avatar: "lanyu", skin: 3 });
  expect(locationOf(game)).not.toHaveProperty("character");
  game.character = "changfeng";
  game.mechSkin = 1;
  game.rewardFinish = 3;
  expect(locationOf(game)).toMatchObject({ avatar: "changfeng", skin: 3 });
  expect(locationOf(game)).not.toHaveProperty("character");
  game.character = "qingxian";
  expect(locationOf(game)).toMatchObject({ avatar: "lanyu", character: "qingxian", skin: 1 });
  game.character = "linyu";
  expect(locationOf(game)).toMatchObject({ avatar: "lanyu", character: "linyu", skin: 2 });
  game.character = "zhiqing";
  expect(locationOf(game)).toMatchObject({ avatar: "lanyu", character: "zhiqing", skin: 0 });
});

test("live and photo clones keep the three dyes and skeletons independent", () => {
  const scene = new T.Group();
  const named = ["Main", "Accent", "Trim", "Hair", "CF_Ion"].map(
    (name) => new T.MeshStandardMaterial({ name }),
  );
  const bone = new T.Bone();
  const mesh = new T.SkinnedMesh(new T.BufferGeometry(), named);
  mesh.add(bone);
  mesh.bind(new T.Skeleton([bone]));
  scene.add(mesh);
  scene.add(new T.Mesh(new T.BufferGeometry(), named[2]!));
  const idle = new T.AnimationClip("Idle", 1, [
    new T.NumberKeyframeTrack(".position[y]", [0, 1], [0, 1]),
  ]);
  const asset = { scene, animations: [idle] };
  const looks = [
    { ...presence, character: "yanfei", skin: 1 },
    { ...presence, character: "qitang", skin: 1 },
    { ...presence, character: "yanfei", skin: 2 },
    { ...presence, character: "yanfei", skin: 1 },
    { ...presence, skin: 3 },
    { ...presence, avatar: "changfeng" as const, skin: 3 },
  ] as const;
  const rigs = looks.map((peer) => costume(asset, peer));
  try {
    const styled = rigs.map((rig) => rig.model.children[0] as typeof mesh);
    expect(new Set(styled.map((item) => item.skeleton)).size).toBe(styled.length);
    expect(styled[0]!.skeleton).not.toBe(mesh.skeleton);
    rigs[0]!.animate(looks[0], 0.5);
    expect(rigs[0]!.model.position.y).toBeCloseTo(0.35);
    expect(rigs[3]!.model.position.y).toBe(0);
    for (const [index, peer] of looks.entries()) {
      const item = styled[index]!;
      expect(item.geometry).toBe(mesh.geometry);
      expect(item.frustumCulled).toBe(false);
      expect(item.material[3]).toBe(named[3]!);
      const accessory = rigs[index]!.model.children[1] as T.Mesh;
      expect(accessory.material).toBe(item.material[2]!);
      if (isCharacter(peer.character)) {
        for (let slot = 0; slot < 3; slot++) {
          const original = named[slot]!;
          const styled = item.material[slot]!;
          const color = avatarColor(peer.character, peer.skin, original.name)!;
          expect(styled.color.getHexString()).toBe(color.slice(1));
          expect(original.color.getHex()).toBe(0xffffff);
        }
      }
    }
    expect(styled[0]!.material[0]).toBe(styled[3]!.material[0]!);
    expect(styled[0]!.material[0]).not.toBe(styled[1]!.material[0]!);
    expect(styled[0]!.material[0]).not.toBe(styled[2]!.material[0]!);
    expect(styled[4]!.material[0]).toBe(named[0]!);
    const ion = styled[5]!.material[4]!;
    expect(ion.color.getHex()).toBe(finishes[3]!.Ion!);
    expect(ion.emissive.getHex()).toBe(ion.color.getHex());
    expect(named[4]!.emissive.getHex()).toBe(0);
  } finally {
    for (const rig of rigs) rig.dispose();
  }
});
