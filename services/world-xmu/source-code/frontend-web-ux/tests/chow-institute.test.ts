import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { gradeBuildings } from "../src/pages/home/building-grades";
import {
  chowAt,
  chowInstitute,
  chowSign,
  chowTour,
  chowVisit,
  wiseInstitute,
} from "../src/pages/home/chow-institute";
import { economicsFront, economicsKey } from "../src/pages/home/economics-front";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { sanweiCafeReference, wangYananCafeReference } from "../src/pages/home/nearby-facilities";
import { campusScene } from "./campus-fixture";

const dt = 1 / 60;
const [x, z] = chowInstitute.walk;
const start = { x, z };

test("the N-wing sign has an independent outdoor target", () => {
  expect(chowAt(...chowInstitute.walk)).toBe(chowInstitute.key);
  expect(chowAt(...economicsFront.walk)).toBeUndefined();
  expect(chowAt(-1067.46, -553.66)).toBeUndefined();
  expect(chowVisit(chowInstitute.key)).toBe(chowInstitute);
  expect(chowVisit(economicsKey)).toBeUndefined();
  expect(chowVisit(wiseInstitute.key)).toBeUndefined();
  expect(chowTour.building).toBe("经济楼 N 座");
  expect(chowInstitute.access.hint).toContain("仅开放楼外");
  expect(wiseInstitute.access.hint).toContain("独立入口待核");
  expect(sanweiCafeReference.parentKey).toBe(economicsKey);
  expect(wangYananCafeReference.parentKey).toBe(economicsKey);
});

test("the close-up and both player cameras frame the red sign without model occlusion", async () => {
  const { game, scene } = campusScene(true);
  const source = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: model } = await new GLTFLoader().parseAsync(await source.arrayBuffer(), "");
  gradeBuildings(model);
  scene.add(model);
  const sign = scene.getObjectByName(chowSign.mesh);
  expect(sign).toBeInstanceOf(T.Mesh);
  if (!(sign instanceof T.Mesh)) throw Error("Chow Institute sign missing");
  scene.updateMatrixWorld(true);
  expect(sign.position.x).toBeCloseTo(chowSign.x, 3);
  expect(sign.position.z).toBeCloseTo(chowSign.z, 3);
  expect(sign.position.y).toBeCloseTo(chowSign.y, 3);
  const { width, height } = sign.geometry.parameters;
  const corners = [-0.46, 0.46].flatMap((u) =>
    [-0.38, 0.38].map((v) =>
      new T.Vector3(u * width, v * height, 0).applyMatrix4(sign.matrixWorld),
    ),
  );
  const camera = new T.PerspectiveCamera(55, 1360 / 800, 0.12, 800);
  function checkSign() {
    camera.updateMatrixWorld(true);
    for (const point of corners) {
      const projected = point.clone().project(camera);
      expect(Math.abs(projected.x)).toBeLessThan(0.96);
      expect(Math.abs(projected.y)).toBeLessThan(0.92);
      expect(Math.abs(projected.z)).toBeLessThan(1);
      const ray = point.clone().sub(camera.position);
      const cast = new T.Raycaster(
        camera.position,
        ray.clone().normalize(),
        0,
        ray.length() - 0.06,
      );
      expect(cast.intersectObjects(scene.children, true)).toHaveLength(0);
    }
  }
  for (const [ex, ey, ez, tx, ty, tz, fov] of chowTour.views) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(ex, ey, ez);
    camera.lookAt(tx, ty, tz);
    checkSign();
  }
  for (const aspect of [1360 / 800, 412 / 870]) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    for (const firstPerson of [true, false]) {
      game.walkTo(start, chowInstitute.heading, chowInstitute.pitch);
      game.firstPerson = firstPerson;
      const chase = chaseState({ matches: false });
      for (let i = 0; i < 90; i++) follow(game, camera, chase, dt);
      checkSign();
    }
  }
});
