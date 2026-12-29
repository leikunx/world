import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { characters } from "../../backend-service/characters";
import { paddleRig } from "../src/pages/home/paddling";

async function model(name: string) {
  const path = new URL("../public/assets/" + name + ".glb", import.meta.url);
  return new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(path).arrayBuffer(), "");
}
function transforms(hero: T.Group) {
  const state: number[][] = [];
  hero.traverse((bone) => {
    if (bone instanceof T.Bone)
      state.push([...bone.position.toArray(), ...bone.quaternion.toArray()]);
  });
  return state;
}
for (const id of ["kayak", "sup"] as const) {
  const board = id === "sup";
  test(id + " has an independent paddle and a bow aligned with travel", async () => {
    const { scene } = await model(id);
    const hull = scene.getObjectByName("Hull")!;
    const shaft = scene.getObjectByName("Paddle")!;
    expect(hull.parent).toBe(scene);
    expect(shaft.parent).toBe(scene);
    const bounds = new T.Box3().setFromObject(hull, true);
    expect(bounds.max.z - bounds.min.z).toBeCloseTo(board ? 3.42 : 4.42, 2);
    expect(bounds.max.x - bounds.min.x).toBeCloseTo(board ? 0.81 : 0.646, 2);
    expect(bounds.min.y).toBeLessThan(0);
    const blade = new T.Box3().setFromObject(shaft, true);
    expect(blade.max.x).toBeCloseTo(board ? 1.017 : 1.114, 2);
    expect(blade.min.x).toBeCloseTo(board ? -1.001 : -1.114, 2);
  });
  test(
    id + " holds both grips through a stroke, settles at rest and restores every rider",
    async () => {
      const { scene: prototype } = await model(id);
      for (const name of [...Object.keys(characters), "egret"]) {
        const { scene: hero, animations } = await model(name);
        const root = new T.Group();
        const offset = name === "lanyu" ? 0.17 : 0.025;
        root.position.set(73, 41 + offset, -335);
        root.rotation.y = 1.77;
        hero.rotation.y = Math.PI;
        root.add(hero);
        const mixer = new T.AnimationMixer(hero);
        mixer.clipAction(animations.find((c) => c.name === "Run")!).play();
        mixer.update(0.19);
        const running = transforms(hero);
        const rig = paddleRig(hero, prototype.clone(), id);
        root.add(rig.group);
        expect(transforms(hero)).toEqual(running);
        const point = (joint: string) =>
          rig.group.worldToLocal(hero.getObjectByName(joint)!.getWorldPosition(new T.Vector3()));
        const shaft = rig.group.getObjectByName("Paddle")!;
        const tip = (x: number) =>
          rig.group.worldToLocal(shaft.localToWorld(new T.Vector3(x, 0, 0))).y;
        let worst = 0,
          left = false,
          right = false,
          recovery = false;
        for (let i = 0; i < 85; i++) {
          rig.reset();
          mixer.update(1 / 30);
          root.rotation.y += 0.003;
          rig.pose(3.2, 1 / 30, offset);
          const l = tip(-1.114),
            r = tip(board ? 1.017 : 1.114);
          left ||= l < -0.06 && r > 1;
          right ||= r < -0.06 && l > 1;
          recovery ||= r > 0.15 && l > 0.15;
          for (const side of ["L", "R"]) {
            const hand = hero.getObjectByName("Hand_" + side)!;
            const palm = hand.localToWorld(new T.Vector3(0, 0.062, 0));
            const grip = board ? (side === "L" ? -0.98 : -0.425) : side === "L" ? -0.318 : 0.318;
            worst = Math.max(worst, palm.distanceTo(shaft.localToWorld(new T.Vector3(grip, 0, 0))));
          }
        }
        expect(worst, name).toBeLessThan(0.003);
        expect(right && recovery, name).toBe(true);
        if (!board) expect(left, name).toBe(true);
        expect(rig.group.getWorldPosition(new T.Vector3()).y).toBeCloseTo(41.012, 1);
        expect(point("Pelvis").y > 0.8, name).toBe(board);
        for (const side of ["L", "R"]) {
          expect(point("Boot_" + side).y > 0.2, name).toBe(board);
          if (!board) expect(point("Shin_" + side).z, name).toBeLessThan(0);
        }
        rig.pose(0, 1, offset);
        const stopped = shaft.quaternion.clone();
        rig.pose(0, 1, offset);
        expect(shaft.quaternion.angleTo(stopped), name).toBeLessThan(0.0001);
        rig.reset();
        mixer.setTime(0.19);
        expect(transforms(hero), name).toEqual(running);
      }
    },
  );
}
