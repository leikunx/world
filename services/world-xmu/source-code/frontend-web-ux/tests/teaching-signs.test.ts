import { expect, test } from "bun:test";
import {
  InstancedMesh,
  type Mesh,
  MeshBasicMaterial,
  type PlaneGeometry,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import { twinPortal } from "../src/pages/home/apartment-portal";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { physicsRoom } from "../src/pages/home/physics-seat-plan";
import { apartments } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { teachingPassage } from "../src/pages/home/teaching-passage";
import { teachingSigns } from "../src/pages/home/teaching-signs";
import { traceSteps } from "../src/pages/home/walking-exit";
import { teachingPoint } from "../src/pages/home/zengcuoan-plan";
import { zengcuoanTeaching } from "../src/pages/home/zengcuoan-teaching";

function eye(u: number, v: number, elevation?: number) {
  const { x, z } = teachingPoint(u, v);
  return new Vector3(x, (elevation ?? terrainHeight(x, z)) + 1.65, z);
}

for (const high of [false, true]) {
  test(`097 signs face the walking route and label the 203 lesson (${high ? "high" : "low"})`, () => {
    const game = new Game();
    const scene = new Scene();
    const c = new Campus(scene, game, high);
    twinPortal(c, terrainHeight);
    zengcuoanTeaching(c);

    const material = new MeshBasicMaterial();
    const surroundings = [...c.bins].map(([geometry, parts]) => {
      const mesh = new InstancedMesh(geometry, material, parts.length);
      parts.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
      return mesh;
    });
    const obstacleCount = game.obstacles.length;

    c.place(9, 12, 0.3);
    c.base = 4;
    c.lot = "previous";
    c.finishKey = "arts";
    c.rooftop = true;
    const labels = new Map<string, string>();
    const sign = c.sign.bind(c);
    c.sign = (...args) => {
      labels.set(args[9]!, args[0]);
      sign(...args);
    };
    teachingSigns(c);
    scene.updateMatrixWorld(true);

    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.finishKey, c.rooftop]).toEqual([
      9,
      12,
      0.3,
      4,
      "previous",
      "arts",
      true,
    ]);
    expect(game.obstacles).toHaveLength(obstacleCount);

    const floor2 = apartments.floor + apartments.rise;
    const { code, course, topic, formula } = physicsRoom;
    const views = [
      {
        id: "teaching-arch-stair",
        from: eye(9.3, 12.25),
        lines: ["二楼 203", "出拱后左转"],
      },
      {
        id: "teaching-return-arch",
        from: eye(0, 6.8, apartments.floor),
        lines: ["← 双塔拱门", "往海韵学生公寓西门"],
      },
      {
        id: "teaching-203-timetable",
        from: eye(0, -4.65, floor2),
        lines: [code + " 游戏课表", course, topic, formula, "窗边课桌 · 物理练习"],
      },
      {
        id: "teaching-203-exit",
        from: eye(3.6, -4.65, floor2),
        lines: ["回楼梯 →", "经后窗侧开口"],
      },
    ];
    for (const { id, from, lines } of views) {
      for (const [index, line] of lines.entries()) {
        const key = id + "-" + (index + 1);
        expect(labels.get(key)).toBe(line);
        const row = scene.getObjectByName(key) as Mesh<PlaneGeometry>;
        const front = new Vector3(0, 0, 1).transformDirection(row.matrixWorld);
        const toEye = from.clone().sub(row.position).normalize();
        expect(front.dot(toEye), key).toBeGreaterThan(0.46);
        const width = row.geometry.parameters.width;
        for (const across of [-0.38, 0, 0.38]) {
          const point = row.localToWorld(new Vector3(across * width, 0, 0));
          const direction = point.clone().sub(from).normalize();
          const ray = new Raycaster(from, direction);
          const obscured = ray.intersectObjects(surroundings)[0]?.distance ?? Infinity;
          expect(obscured, key + " at " + across).toBeGreaterThan(point.distanceTo(from));
        }
      }
    }
    expect(labels.size).toBe(11);

    const route: import("../src/pages/home/walking-exit").WalkPoint[] =
      Object.values(teachingPassage);
    for (const [index, from] of route.slice(0, -1).entries()) {
      const to = route[index + 1]!;
      const outbound = traceSteps(game, from, to, true);
      const homebound = traceSteps(game, to, from, true);
      expect(outbound).not.toBeNull();
      expect(homebound).not.toBeNull();
      expect(outbound?.floor ?? 0).toBe(to.floor ?? 0);
      expect(homebound?.floor ?? 0).toBe(from.floor ?? 0);
    }
  });
}
