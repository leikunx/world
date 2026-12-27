import { expect, test } from "bun:test";
import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import { Campus } from "../src/pages/home/campus";
import { qinyeCanteen } from "../src/pages/home/dining";
import { chaseState, follow, seatedEye } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import {
  qinyeChairs,
  qinyeFurniture,
  qinyeSlab,
  qinyeTables,
} from "../src/pages/home/qinye-gallery-plan";
import { createQinyeSeating } from "../src/pages/home/qinye-seat";
import { terrainHeight } from "../src/pages/home/relief";

const dt = 1 / 60;
const chair = qinyeChairs[0]!;

for (const [high, aspect] of [
  [true, 1360 / 800],
  [false, 390 / 844],
] as const) {
  test(`${high ? "desktop" : "portrait"} · Qinye seated camera clears the gallery, looks around and returns to the aisle`, () => {
    const game = new Game();
    const campus = new Campus(new Scene(), game, high);
    qinyeCanteen(campus);
    expect(game.walkTo(chair.approach, chair.yaw - 0.4, -0.07)).toBe(true);
    const aisle = { ...game.player };
    const before = game.snapshot();
    const seats = createQinyeSeating(game, qinyeChairs);
    expect(seats.enter()).toBe(true);
    const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
    const chase = chaseState({ matches: false });
    const followSeat = () => {
      follow(game, camera, chase, dt, seats.chair());
      camera.updateMatrixWorld();
    };
    const cameraYaw = () => {
      const { x, z } = camera.getWorldDirection(new Vector3());
      return Math.atan2(x, -z);
    };
    const torso = new Vector3(chair.x, chair.y + 1.11, chair.z);
    const head = new Vector3(chair.x, chair.y + 1.41, chair.z);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const geometry = [...campus.bins].flatMap(([shape, items]) =>
      items.map(({ matrix }) => {
        const mesh = new Mesh(shape, material);
        mesh.matrixWorld.copy(matrix);
        return mesh;
      }),
    );
    const ray = new Raycaster();
    const visible = (target: Vector3) => {
      if (
        !target
          .clone()
          .project(camera)
          .toArray()
          .every((v) => Math.abs(v) < 1)
      )
        return false;
      const eye = camera.position;
      const direction = target.clone().sub(eye);
      ray.set(eye, direction.clone().normalize());
      ray.far = direction.length() - 0.025;
      return ray.intersectObjects(geometry, false).length === 0;
    };
    followSeat();
    const table = qinyeTables[0]!;
    const tabletop = qinyeFurniture.tabletop;
    const top = chair.y - qinyeSlab.y - qinyeSlab.height / 2 + tabletop.y + tabletop.height / 2;
    for (const offset of [-0.5, 0, 0.5]) {
      const { x, z } = campus.project(
        table.u + offset * Math.cos(table.a),
        table.v + offset * Math.sin(table.a),
      );
      expect(visible(new Vector3(x, top + 0.025, z))).toBe(true);
    }
    for (const [u, v] of [
      [-5, 27],
      [-3.5, 31],
    ] as const) {
      const { x, z } = campus.project(u, v);
      expect(visible(new Vector3(x, terrainHeight(x, z) + 0.1, z))).toBe(true);
    }
    expect(visible(torso)).toBe(true);
    expect(visible(head)).toBe(true);
    const startingView = cameraYaw();
    for (let i = 0; i < 12; i++) {
      game.view += 0.05;
      followSeat();
    }
    for (let i = 0; i < 36; i++) followSeat();
    const rotation = cameraYaw() - startingView;
    expect(Math.abs(Math.atan2(Math.sin(rotation), Math.cos(rotation)))).toBeGreaterThan(0.25);
    for (let i = 0; i <= 120; i++) {
      game.view = chair.yaw + 0.6 + (i * Math.PI) / 60;
      followSeat();
      const eye = camera.position;
      expect(game.closeCamera, `frame ${i}`).toBe(false);
      expect(Math.hypot(eye.x - chair.x, eye.z - chair.z)).toBeGreaterThanOrEqual(0.48);
      expect(game.walks?.camera(eye.x, eye.z, eye.y)).toBe(false);
      expect(game.solid(eye.x, eye.z, 0.12, eye.y - terrainHeight(eye.x, eye.z))).toBe(false);
      expect(visible(torso)).toBe(true);
      expect(visible(head)).toBe(true);
    }
    expect(game.snapshot().player).toEqual(before.player);
    game.roomView = true;
    followSeat();
    expect(camera.position.toArray()).toEqual([chair.x, chair.y + seatedEye, chair.z]);
    const initial = camera.getWorldDirection(new Vector3());
    game.view += 0.6;
    game.pitch -= 0.24;
    followSeat();
    expect(camera.position.toArray()).toEqual([chair.x, chair.y + seatedEye, chair.z]);
    expect(camera.getWorldDirection(new Vector3()).angleTo(initial)).toBeGreaterThan(0.59);
    game.roomView = false;
    followSeat();
    expect(game.closeCamera).toBe(false);
    expect(seats.leave()).toBe(true);
    followSeat();
    expect(game.player).toEqual(aisle);
    expect(game.view).toBe(before.view);
    expect(game.pitch).toBe(before.pitch);
    expect(game.clearFootstep(game.player.x, game.player.z)).toBe(true);
    expect(chase.qinyeEye).toBeUndefined();
    expect(camera.position.distanceTo(torso)).toBeGreaterThan(0.48);
  });
}

test("Recital seats keep the existing eye-height camera", () => {
  const game = new Game();
  const chair = { x: game.player.x, z: game.player.z, y: game.height, yaw: 0.83 };
  game.occupy(chair, 0.32, -0.16);
  const camera = new PerspectiveCamera(61, 1.7);
  const chase = chaseState({ matches: false });
  follow(game, camera, chase, dt);
  expect(camera.position.toArray()).toEqual([chair.x, chair.y + seatedEye, chair.z]);
  expect(game.closeCamera).toBe(true);
  expect(chase.qinyeEye).toBeUndefined();
});
