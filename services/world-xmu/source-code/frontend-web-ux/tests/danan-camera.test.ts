import { expect, test } from "bun:test";
import { PerspectiveCamera, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { gateDetails } from "../src/pages/home/danan-details";
import { dananGate } from "../src/pages/home/danan-gate";
import { dananFrame, dananPlantingBlocks } from "../src/pages/home/danan-planting";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { gateGardens } from "../src/pages/home/gate-gardens";
import { libraryForecourt } from "../src/pages/home/library-forecourt";
import { terrainHeight } from "../src/pages/home/relief";

const gateLanding = { x: -755.97, z: -520.26 };
// Keep the original 39 cm lateral stopping error in the new entrance frame.
const libraryLanding = { x: -772.721866, z: -460.167749 };
const gateStops = [gateLanding, { x: -755.7, z: -519.9 }, { x: -756.2, z: -518.76 }];
const gateYaw = 2.36043;
const gatePitch = -0.19;
const screens = [1360 / 800, 390 / 844];
const dt = 1 / 60;

function cameraAt(aspect: number, x: number, z: number, reduced = false) {
  const game = new Game();
  const c = new Campus(new Scene(), game);
  c.sign = () => {};
  dananGate(c);
  gateGardens(c);
  gateDetails(c);
  libraryForecourt(c);
  Object.assign(game.player, { x, z });
  const camera = new PerspectiveCamera(61, aspect, 0.19, 2400);
  const chase = chaseState({ matches: reduced });
  const screen = (point: Vector3) => point.project(camera);
  return {
    camera,
    game,
    frame(view: number, pitch: number) {
      game.view = view;
      game.pitch = pitch;
      follow(game, camera, chase, dt);
      camera.updateMatrixWorld();
      expect(game.view).toBe(view);
      expect(game.pitch).toBe(pitch);
      return Math.hypot(camera.position.x - x, camera.position.z - z);
    },
    inPlants() {
      const p = camera.position;
      return dananPlantingBlocks(p.x, p.y, p.z, camera.near);
    },
    head: () => screen(new Vector3(x, game.height + 1.67, z)),
    screen,
  };
}

function inFrame(p: Vector3) {
  expect(Math.abs(p.x)).toBeLessThan(1);
  expect(Math.abs(p.y)).toBeLessThan(1);
  expect(Math.abs(p.z)).toBeLessThan(1);
}

test("Danan retracts at the reviewer's hedge-facing pose and preserves the gate and avatar", () => {
  for (const aspect of screens) {
    for (const reduced of [false, true]) {
      const rig = cameraAt(aspect, gateLanding.x, gateLanding.z, reduced);
      expect(rig.frame(gateYaw, gatePitch)).toBeLessThan(1.4);
      expect(rig.inPlants()).toBe(false);
      inFrame(rig.head());
      const [x, z] = dananFrame;
      inFrame(rig.screen(new Vector3(x, terrainHeight(x, z) + 13.5, z)));

      const full = 3.06 + (aspect < 0.75 ? 1.03 / aspect : 0);
      let previous = rig.frame(0, 0.025);
      expect(previous).toBeLessThan(full - 1);
      for (let i = 0; i < 24; i++) {
        const back = rig.frame(0, 0.025);
        expect(back - previous).toBeLessThanOrEqual(13 * dt + 0.001);
        previous = back;
      }
      expect(previous).toBeCloseTo(full, 4);
    }
  }
});

test("default third person clears both R03 landings through a full turn in either direction", () => {
  for (const aspect of screens) {
    for (const point of [...gateStops, libraryLanding]) {
      const rig = cameraAt(aspect, point.x, point.z);
      const gate = point !== libraryLanding;
      const yaw = gate ? gateYaw : -1.171627896;
      const pitch = gate ? gatePitch : -0.13;
      const full = 3.06 + (aspect < 0.75 ? 1.03 / aspect : 0);
      for (const direction of [-1, 1]) {
        let previous = rig.frame(yaw, pitch);
        for (let angle = 1; angle <= 360; angle++) {
          const back = rig.frame(yaw + (direction * angle * Math.PI) / 180, pitch);
          expect(rig.inPlants()).toBe(false);
          inFrame(rig.head());
          if (gate) expect(Math.abs(back - previous)).toBeLessThan(0.36);
          else expect(back).toBeCloseTo(full, 4);
          previous = back;
        }
      }
    }
  }
});

test("a low shot beside a Danan flower box stays above or in front of the planting", () => {
  const [x, z, yaw] = dananFrame;
  const s = Math.sin(yaw),
    c = Math.cos(yaw);
  const rig = cameraAt(1.7, x - 10.5 * c + 11 * s, z + 10.5 * s + 11 * c);
  const facingOut = Math.PI - yaw;
  expect(rig.frame(facingOut, -0.29)).toBeLessThan(2.75);
  expect(rig.inPlants()).toBe(false);
  inFrame(rig.head());

  rig.game.firstPerson = true;
  expect(rig.frame(facingOut, -0.29)).toBe(0);
});
