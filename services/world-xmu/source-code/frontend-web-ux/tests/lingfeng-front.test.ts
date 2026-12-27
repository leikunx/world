import { expect, test } from "bun:test";
import {
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { buildings } from "../src/pages/home/architecture";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { chaseState, follow } from "../src/pages/home/follow-camera";
import { distance, Game } from "../src/pages/home/game";
import { lingfengFrontAt, lingfengFronts } from "../src/pages/home/lingfeng-front";
import { buildLaneSigns } from "../src/pages/home/lane-signs";
import { laneFronts } from "../src/pages/home/lane-front";
import { buildLingfengSigns } from "../src/pages/home/lingfeng-signs";
import { perimeter } from "../src/pages/home/perimeter";
import type { ResidenceFront } from "../src/pages/home/residence-front";
import { WalkingGuide } from "../src/pages/home/walking-route";

const names = ["01", "02", "03", "04", "06", "07", "08", "09", "10"].map((i) => "凌峰" + i);
const fronts = Object.values(lingfengFronts) as ResidenceFront[];

function district(localSurvey = false) {
  const game = new Game();
  const scene = new Scene();
  scene.userData.localSurvey = localSurvey;
  const campus = new Campus(scene, game, localSurvey);
  const sign = campus.sign;
  campus.sign = () => {};
  buildings(campus);
  perimeter(campus);
  campus.sign = sign;
  return { game, scene, campus };
}

test("only the nine confirmed Lingfeng residences have named door approaches", () => {
  expect(fronts.map(({ name }) => name)).toEqual(names);
  expect(lingfengFronts.b511344).toBeUndefined();
  for (const { key, x, z, walk, look, yaw } of fronts) {
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    expect(lingfengFrontAt(...walk)?.key).toBe(key);
    expect(lingfengFrontAt(x - s, z - c)).toBeUndefined();
    expect(lingfengFrontAt(x + 2.4 * c + s, z - 2.4 * s + c)).toBeUndefined();
    expect((look[0] - x) * s + (look[1] - z) * c).toBeCloseTo(0.687);
    expect(Math.abs((walk[0] - x) * c - (walk[1] - z) * s)).toBeLessThan(0.01);
  }
});

test("all fifteen street numbers fit on the graded GLB lintels", async () => {
  const url = new URL("../public/assets/siming.glb", import.meta.url);
  const { scene: model } = await new GLTFLoader().parseAsync(await Bun.file(url).arrayBuffer(), "");
  gradeBuildings(model);

  const lintels: Vector3[] = [];
  const matrix = new Matrix4();
  const size = new Vector3();
  model.traverse((mesh) => {
    if (!(mesh instanceof InstancedMesh)) return;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      size.setFromMatrixScale(matrix);
      if (
        Math.abs(size.x - 3.26) < 0.001 &&
        Math.abs(size.y - 0.33) < 0.001 &&
        Math.abs(size.z - 0.135) < 0.001
      )
        lintels.push(new Vector3().setFromMatrixPosition(matrix));
    }
  });

  const scene = new Scene();
  const campus = new Campus(scene, new Game());
  buildLingfengSigns(campus);
  buildLaneSigns(campus);
  const plates = [...fronts, ...(Object.values(laneFronts) as ResidenceFront[])];
  expect(plates).toHaveLength(15);
  for (const { x, z, yaw, name } of plates) {
    const s = Math.sin(yaw);
    const c = Math.cos(yaw);
    const lintel = lintels.find(
      (p) => Math.hypot(p.x - x - 0.591 * s, p.z - z - 0.591 * c) < 0.002,
    )!;
    expect(lintel).toBeDefined();
    const plate = scene.children.find((mesh) => mesh.name === name + " · 门牌") as Mesh;
    plate.geometry.computeBoundingBox();
    const { min, max } = plate.geometry.boundingBox!;
    expect(plate.position.y + min.y).toBeGreaterThan(lintel.y - 0.165);
    expect(plate.position.y + max.y).toBeLessThan(lintel.y + 0.165);
    const projection =
      (plate.position.x - lintel.x) * s + (plate.position.z - lintel.z) * c - 0.0675;
    expect(projection).toBeGreaterThan(0.02);
    expect(projection).toBeLessThan(0.04);
  }
});

for (const localSurvey of [false, true]) {
  test(`Lingfeng numbers face the player and stairs stay walkable (localSurvey=${localSurvey})`, () => {
    const { game, scene, campus } = district(localSurvey);
    const [walls, obstacles] = [game.walls.length, game.obstacles.length];
    const previousChildren = scene.children.length;
    campus.place(10, 20, 0.42);
    campus.base = 12;
    campus.lot = "prior lot";
    campus.finishKey = "prior finish";
    campus.rooftop = true;
    buildLingfengSigns(campus);

    expect(game.walls).toHaveLength(walls);
    expect(game.obstacles).toHaveLength(obstacles);
    expect([campus.ox, campus.oz, campus.axis, campus.base]).toEqual([10, 20, 0.42, 12]);
    expect([campus.lot, campus.finishKey, campus.rooftop]).toEqual([
      "prior lot",
      "prior finish",
      true,
    ]);
    const additions = scene.children.slice(previousChildren);
    const signs = additions.filter((mesh) => mesh.name.endsWith(" · 门牌")) as Mesh[];
    expect(signs).toHaveLength(9);
    expect(additions.filter((mesh) => mesh.userData.ground)).toHaveLength(1);

    for (const front of fronts) {
      const [x, z] = front.walk;
      const [u, v] = front.look;
      const plate = signs.find((mesh) => mesh.name === front.name + " · 门牌")!;
      expect(plate.material).toBeInstanceOf(MeshBasicMaterial);
      expect(distance(plate.position, { x: u, z: v })).toBeLessThan(0.001);
      expect(plate.rotation.y).toBeCloseTo(front.yaw, 6);
      expect(game.solid(x, z, 0.62)).toBe(false);
      expect(game.walkTo({ x, z }, Math.atan2(u - x, z - v), front.pitch)).toBe(true);

      for (const aspect of [1360 / 800, 412 / 870]) {
        const eye = new PerspectiveCamera(61, aspect, 0.19, 2400);
        const chase = chaseState({ matches: true });
        for (let i = 0; i < 75; i++) follow(game, eye, chase, 1 / 60);
        eye.updateMatrixWorld();
        const bottom = plate.position
          .clone()
          .add(new Vector3(0, -0.124, 0))
          .project(eye);
        const top = plate.position
          .clone()
          .add(new Vector3(0, 0.124, 0))
          .project(eye);
        const head = new Vector3(x, game.height + 1.67, z).project(eye);
        expect(Math.abs(bottom.x)).toBeLessThan(0.13);
        expect(bottom.y).toBeGreaterThan(head.y + 0.015);
        expect(top.y).toBeLessThan(0.83);
        expect(distance(eye.position, front)).toBeGreaterThan(4);
        expect(game.solid(eye.position.x, eye.position.z, 0.1)).toBe(false);
      }

      for (let i = 0; i < 180; i++) game.tick(1 / 60, 0, 1, false, false);
      expect(distance(game.player, { x: u, z: v })).toBeLessThan(0.52);
      expect(distance(game.player, front)).toBeGreaterThan(0.92);
      expect(lingfengFrontAt(game.player.x, game.player.z)?.key).toBe(front.key);
    }
  });
}

test("the guide reaches the centered Lingfeng 09 door from 08 and returns", () => {
  const { game } = district();
  const eight = lingfengFronts.b511348!;
  const nine = lingfengFronts.b511349!;
  for (const [from, to] of [
    [eight, nine],
    [nine, eight],
  ] as const) {
    const [x, z] = from.walk;
    const [a, b] = to.walk;
    const end = { x: a, z: b };
    expect(game.walkTo({ x, z }, Math.atan2(a - x, z - b))).toBe(true);
    const guide = new WalkingGuide(game, end, true);
    for (let i = 0; i < 1200 && guide.state === "planning"; i++) guide.update();
    expect(guide.state).toBe("ready");
    guide.toggleFollow();
    for (let i = 0; i < 2000 && distance(game.player, end) > 0.55; i++) {
      if (i % 5 === 0) guide.update();
      const steer = guide.steer(0, 1, 1 / 60, false);
      game.tick(1 / 60, steer?.x ?? 0, steer?.y ?? 1, false, false);
    }
    guide.dispose();
    expect(distance(game.player, end)).toBeLessThan(0.55);
    expect(lingfengFrontAt(game.player.x, game.player.z)?.key).toBe(to.key);
  }
});
