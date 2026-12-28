import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { characters } from "../../backend-service/characters";
import { diningActionPose } from "../src/pages/home/dining-action-pose";
import { diningSitPose, type DiningSeat } from "../src/pages/home/dining-sit-pose";
import { furongSupperChair } from "../src/pages/home/furong-supper-seat";
import { createFurongTray, furongTraySpoon } from "../src/pages/home/furong-tray";
import { furongWaterBenchVisual } from "../src/pages/home/furong-water-bench";
import { furongWaterRestBlocked, furongWaterRestSeat } from "../src/pages/home/furong-water-plan";
import { waterBottle } from "../src/pages/home/furong6-water-bottle";

type Chair = DiningSeat & { x: number; z: number; yaw: number };
function standAt(root: T.Group, chair: Chair) {
  root.position.set(chair.x, chair.y + 0.022, chair.z);
  root.rotation.y = -chair.yaw;
}

async function avatar(name: string) {
  const file = new URL(`../public/assets/${name}.glb`, import.meta.url);
  const { scene: hero, animations } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const world = new T.Scene();
  const root = new T.Group();
  world.add(root);
  root.add(hero);
  standAt(root, furongSupperChair);
  hero.rotation.y = Math.PI;
  const seat = diningSitPose(hero)!;
  const action = diningActionPose(hero)!;
  const mixer = new T.AnimationMixer(hero);
  const idle = mixer.clipAction(animations.find(({ name }) => name === "Idle")!).play();
  const run = mixer.clipAction(animations.find(({ name }) => name === "Run")!);
  return { world, root, hero, seat, action, mixer, idle, run };
}

function point(object: T.Object3D, x = 0, y = 0, z = 0) {
  return object.localToWorld(new T.Vector3(x, y, z));
}
function palm(hero: T.Object3D, side: "L" | "R") {
  return point(hero.getObjectByName(`Hand_${side}`)!, 0, 0.046);
}
function lips(hero: T.Object3D) {
  return point(hero.getObjectByName("Head")!).add(
    new T.Vector3(0, 0.027, 0.091).applyQuaternion(hero.getWorldQuaternion(new T.Quaternion())),
  );
}
function transforms(hero: T.Object3D) {
  const state: number[][] = [];
  hero.traverse((bone) => {
    if (bone instanceof T.Bone) state.push([...bone.position, ...bone.quaternion]);
  });
  return state;
}

for (const name of [...Object.keys(characters), "egret"]) {
  test(`${name} carries both props and restores the animation after eating and drinking`, async () => {
    const { world, root, hero, seat, action, mixer, idle, run } = await avatar(name);
    const tray = createFurongTray();
    const bottle = waterBottle();
    const spoon = tray.mesh.getObjectByName(furongTraySpoon)!;
    const cap = bottle.getObjectByName("furong6-water-cap")!;
    world.add(tray.mesh, bottle);
    const spoonRest = [...spoon.position, ...spoon.quaternion];
    idle.enabled = false;
    run.play();
    for (const frame of [0.0, 0.19, 0.46, 0.78]) {
      run.time = frame;
      mixer.update(0);
      const running = transforms(hero);
      action.pose({ heldTray: tray.mesh });
      for (const [side, sign] of [
        ["L", 1],
        ["R", -1],
      ] as const)
        expect(
          palm(hero, side).distanceTo(point(tray.mesh, sign * 0.205, 0.008, -0.071)),
        ).toBeLessThan(0.021);
      expect(tray.mesh.parent).toBe(world);
      action.reset();
      expect(transforms(hero)).toEqual(running);
    }

    run.stop();
    idle.enabled = true;
    mixer.update(0.35);
    const standing = transforms(hero);
    seat.pose(furongSupperChair);
    const seated = transforms(hero);
    const boots = ["Boot_L", "Boot_R"].map((name) => point(hero.getObjectByName(name)!));
    const { x, y, z } = furongSupperChair.table;
    tray.mesh.position.set(x, y, z);
    tray.mesh.rotation.set(0, -furongSupperChair.yaw, 0);
    action.pose({ tableTray: tray.mesh, eating: 0.22 });
    expect(palm(hero, "R").distanceTo(point(spoon))).toBeLessThan(0.043);
    action.pose({ tableTray: tray.mesh, eating: 0.55 });
    expect(point(spoon, 0, 0, 0.13).distanceTo(lips(hero))).toBeLessThan(0.033);
    expect(palm(hero, "R").distanceTo(point(spoon))).toBeLessThan(0.002);
    expect(tray.mesh.position.toArray()).toEqual([x, y, z]);
    for (const [i, name] of ["Boot_L", "Boot_R"].entries())
      expect(point(hero.getObjectByName(name)!).distanceTo(boots[i]!)).toBeLessThan(0.00001);

    action.pose({ tableTray: tray.mesh, eating: 1 });
    expect([...spoon.position, ...spoon.quaternion]).toEqual(spoonRest);
    expect(transforms(hero)).toEqual(seated);
    action.reset();
    seat.reset();
    expect(transforms(hero)).toEqual(standing);

    standAt(root, furongWaterRestSeat);
    seat.pose(furongWaterRestSeat);
    const rested = transforms(hero);
    action.pose({ bottle });
    expect(cap.visible).toBe(true);
    expect(palm(hero, "R").distanceTo(point(bottle, 0, 0.1, 0))).toBeCloseTo(0.023, 4);
    action.pose({ bottle, drinkProgress: 0.53 });
    expect(cap.visible).toBe(false);
    expect(point(bottle, 0, 0.205, 0).distanceTo(lips(hero))).toBeLessThan(0.03);
    expect(palm(hero, "R").distanceTo(point(bottle, 0, 0.1, 0))).toBeCloseTo(0.023, 4);
    expect(bottle.parent).toBe(world);
    action.reset();
    expect(cap.visible).toBe(true);
    expect(transforms(hero)).toEqual(rested);
    seat.reset();
    expect(transforms(hero)).toEqual(standing);
  });
}

test("finished trays keep the dishware and can be reused for a fresh portion", () => {
  const tray = createFurongTray();
  const dish = tray.mesh.children[0] as T.Mesh;
  const spoon = tray.mesh.getObjectByName(furongTraySpoon);
  const filledSurface = dish.geometry;
  tray.portion(true);
  expect(dish.geometry.getAttribute("position").count).toBeLessThan(
    filledSurface.getAttribute("position").count,
  );
  expect(tray.mesh.getObjectByName(furongTraySpoon)).toBe(spoon);
  tray.portion(false);
  expect(dish.geometry).toBe(filledSurface);
});

test("the rendered tunnel bench meets the seat and leaves the approach outside its footprint", () => {
  const bench = furongWaterBenchVisual();
  const { x, z, y, seatY, approach } = furongWaterRestSeat;
  const bounds = new T.Box3().setFromObject(bench);
  expect(bench.position.toArray()).toEqual([x, y, z]);
  expect(bounds.min.y).toBeCloseTo(y, 5);
  expect(bounds.max.y).toBeCloseTo(seatY, 5);
  expect(furongWaterRestBlocked(x, z)).toBe(true);
  expect(furongWaterRestBlocked(approach.x, approach.z)).toBe(false);
});

test("eye-level props stay within the portrait frame while looking away from the avatar bearing", async () => {
  const { root, hero, action } = await avatar("lanyu");
  const tray = createFurongTray().mesh;
  const bottle = waterBottle();
  const camera = new T.PerspectiveCamera(74, 0.55, 0.05, 100);
  const yaw = 2.4;
  camera.position.copy(root.position).add(new T.Vector3(0, 1.6, 0));
  camera.lookAt(camera.position.clone().add(new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw))));
  camera.updateMatrixWorld();
  const standing = transforms(hero);

  action.pose({ heldTray: tray }, yaw);
  for (const x of [-0.215, 0.215]) {
    const projected = point(tray, x, 0.024, 0).project(camera);
    expect(Math.abs(projected.x)).toBeLessThan(1);
    expect(Math.abs(projected.y)).toBeLessThan(1);
  }
  action.pose({ bottle }, yaw);
  const projected = point(bottle, 0, 0.1, 0).project(camera);
  expect(Math.abs(projected.x)).toBeLessThan(1);
  expect(Math.abs(projected.y)).toBeLessThan(1);
  expect(transforms(hero)).toEqual(standing);
});
