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
import { apartmentWalk } from "../src/pages/home/apartment-walk";
import { twinPortal } from "../src/pages/home/apartment-portal";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { physicsRoom } from "../src/pages/home/physics-seat-plan";
import { apartments } from "../src/pages/home/public-places";
import { terrainHeight } from "../src/pages/home/relief";
import { galleryDepth, teachingPassage } from "../src/pages/home/teaching-passage";
import { teachingSigns } from "../src/pages/home/teaching-signs";
import { traceSteps } from "../src/pages/home/walking-exit";
import { archAxis, archStart, teachingPoint } from "../src/pages/home/zengcuoan-plan";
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
    apartmentWalk(c);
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
        lines: ["二楼 203", "到绿线左转"],
      },
      {
        id: "teaching-return-arch",
        from: eye(0, 6.8, apartments.floor),
        lines: ["教学楼出口", "到绿线再左转", "通往分馆、公寓西门"],
      },
      {
        id: "teaching-pier-detour",
        from: eye(3.085, 9.35),
        lines: ["绿线 →"],
      },
      {
        id: "teaching-arch-exit",
        from: eye(7.35, galleryDepth),
        lines: ["教学楼出口 →", "穿拱进入前院"],
      },
      {
        id: "teaching-court-branch",
        from: eye(archAxis, archStart),
        lines: ["分馆", "绕过车架再右转"],
      },
      {
        id: "teaching-court-classroom",
        from: eye(1.5, 31),
        lines: ["教学楼 →", "穿双塔拱门"],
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
    expect(labels.size).toBe(19);

    const line = scene.getObjectByName("teaching-passage-line")!;
    for (const [a, b] of [
      [
        [0, 8.8],
        [0, galleryDepth],
      ],
      [
        [0, galleryDepth],
        [archAxis, galleryDepth],
      ],
      [
        [archAxis, galleryDepth],
        [archAxis, archStart - 0.1],
      ],
    ] as const) {
      for (let i = 0; i <= 12; i++) {
        const u = a[0] + ((b[0] - a[0]) * i) / 12;
        const v = a[1] + ((b[1] - a[1]) * i) / 12;
        const ray = new Raycaster(eye(u, v), new Vector3(0, -1, 0));
        expect(ray.intersectObject(line).length, u + ", " + v).toBeGreaterThan(0);
      }
    }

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
