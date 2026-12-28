import { expect, spyOn, test } from "bun:test";
import {
  Box3,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Raycaster,
  Scene,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { loadBuildings } from "../src/pages/home/blender-buildings";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { seatedEye } from "../src/pages/home/follow-camera";
import { Game } from "../src/pages/home/game";
import { inside } from "../src/pages/home/geography";
import { nanguangRooms } from "../src/pages/home/nanguang-dining";
import { canteen } from "../src/pages/home/nanguang-plan";
import { nanguangChairs } from "../src/pages/home/nanguang-seat";
import { nanguangStations } from "../src/pages/home/nanguang-stations";
import { walks } from "../src/pages/home/walk-surfaces";

function diningHall() {
  const scene = new Scene();
  const campus = new Campus(scene, new Game());
  campus.place(canteen.x, canteen.z, canteen.yaw);
  campus.base = canteen.base;
  nanguangRooms(campus, 2.1);
  return { campus, scene, paving: walks(campus) };
}

const floorHeight = (floor: 1 | 2) => canteen.base + 2 * canteen.rise + (floor - 1) * 5.25;

test("Nanguang's service signs use the six modeled stations and their shared interaction anchors", () => {
  const { campus, scene } = diningHall();
  expect(nanguangStations.map(({ name }) => name)).toEqual([
    "早点",
    "大众菜",
    "糕点",
    "热菜",
    "面食",
    "汤品",
  ]);
  expect(new Set(nanguangStations.map(({ id }) => id)).size).toBe(6);
  for (const station of nanguangStations) {
    const board = scene.getObjectByName(`nanguang-${station.id}`)!;
    const at = campus.project(station.u, station.v + 0.55);
    expect(board.position.x).toBeCloseTo(at.x, 7);
    expect(board.position.y).toBeCloseTo(floorHeight(station.floor) + 2.42, 7);
    expect(board.position.z).toBeCloseTo(at.z, 7);
    for (const [spot, label] of [
      [station.order, "点单"],
      [station.collect, "取餐"],
    ] as const) {
      const board = scene.getObjectByName(`nanguang-${station.id}-${label}`)!;
      const at = campus.project(spot.u, station.v + 0.408);
      expect(board.position.x).toBeCloseTo(at.x, 7);
      expect(board.position.y).toBeCloseTo(floorHeight(station.floor) + 1.94, 7);
      expect(board.position.z).toBeCloseTo(at.z, 7);
    }
  }
  campus.flush();
  const lights = scene.children.filter(
    (mesh): mesh is InstancedMesh =>
      mesh instanceof InstancedMesh && mesh.geometry.name === "Nanguang counter lighting",
  );
  expect(lights.reduce((sum, group) => sum + group.count, 0)).toBe(12);
  expect(lights.every(({ material }) => material instanceof MeshBasicMaterial)).toBe(true);
});

test("the player can stand and walk between ordering and collection on both storeys", () => {
  const { campus, paving } = diningHall();
  for (const station of nanguangStations) {
    const y = floorHeight(station.floor);
    expect(station.collect.u - station.order.u).toBeCloseTo(2.26);
    for (const spot of [station.order, station.collect]) {
      for (let step = 0; step <= 8; step++) {
        const { x, z } = campus.project(spot.u, spot.v + step * 0.1);
        expect(paving.sample(x, z, station.floor, y)).toMatchObject({ floor: station.floor, y });
        expect(paving.blocked(x, z, y + 0.03, y + 1.7, 0.42)).toBe(false);
      }
    }
    for (let step = 0; step <= 12; step++) {
      const u = station.order.u + (station.collect.u - station.order.u) * (step / 12);
      const { x, z } = campus.project(u, station.order.v);
      expect(paving.blocked(x, z, y + 0.03, y + 1.7, 0.42)).toBe(false);
    }
    const counter = campus.project(station.u, station.v);
    expect(paving.blocked(counter.x, counter.z, y + 0.03, y + 1.7, 0.42)).toBe(true);
  }
});

test("the seated views cross the negative-u pane and collision still seals both walls", () => {
  const { campus, scene } = diningHall();
  campus.flush();
  scene.updateMatrixWorld(true);
  for (const [floor, v, eye] of [
    [1, -23.61, 1.27],
    [2, -23.82, 1.1],
  ] as const) {
    const y = floorHeight(floor);
    for (const side of [-1, 1]) {
      const from = campus.project(side * 6.71, -25.72);
      const wall = campus.project(side * 8.84, v);
      const origin = new Vector3(from.x, y + 1.22, from.z);
      const direction = new Vector3(wall.x, y + eye, wall.z).sub(origin);
      const ray = new Raycaster(
        origin,
        direction.clone().normalize(),
        0.001,
        direction.length() + 0.3,
      );
      const hits = ray.intersectObjects(scene.children, false);
      expect(hits.length).toBeGreaterThan(0);
      if (side === -1) {
        expect(hits.every(({ object }) => object.name === `nanguang-window-${floor}`)).toBe(true);
        const glass = hits[0]!.object as Mesh<Mesh["geometry"], MeshBasicMaterial>;
        expect(glass.castShadow).toBe(false);
        expect(glass.material.transparent).toBe(true);
      } else {
        expect(hits.every(({ object }) => object instanceof InstancedMesh)).toBe(true);
      }
      expect(
        campus.game.obstacles.some(
          ({ outline, height }) => outline && height === 12 && inside(outline, wall.x, wall.z),
        ),
      ).toBe(true);
    }
  }
});

test("loading the original campus model clears both seated apertures and keeps the neighboring facade", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene: stock } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  gradeBuildings(stock);
  stock.updateMatrixWorld(true);
  const { campus, scene: world } = diningHall();
  campus.flush();
  const apertures = nanguangChairs.map((seat) => {
    const wall = campus.project(-8.84, -24.85);
    const origin = new Vector3(seat.x, seat.y + seatedEye, seat.z);
    const direction = new Vector3(wall.x, seat.y + 3.23, wall.z).sub(origin).normalize();
    return { floor: seat.floor, ray: new Raycaster(origin, direction, 0.001, 5) };
  });
  expect(
    apertures.map(({ ray }) => ray.intersectObject(stock).map(({ object }) => object.name)),
  ).toEqual([["block_-3_-1_"], ["block_-3_-1_", "window_-3_-1_"]]);
  const y = floorHeight(2);
  const nearby = [
    [6.71, 8.84, -23.61],
    [-6.71, -8.84, -19.17],
  ] as const;
  const towardFacade = nearby.map(([from, to, v]) => {
    const seat = campus.project(from, -25.72);
    const wall = campus.project(to, v);
    const origin = new Vector3(seat.x, y + seatedEye, seat.z);
    const direction = new Vector3(wall.x, y + 2.33, wall.z).sub(origin).normalize();
    return new Raycaster(origin, direction, 0.001, 7);
  });
  const facade = (scene: typeof stock) =>
    towardFacade.map((ray) =>
      ray.intersectObject(scene).map(({ object, distance }) => ({ name: object.name, distance })),
    );
  const before = facade(stock);
  expect(before.every((hits) => hits.length > 0)).toBe(true);
  const footprint = (scene: typeof stock) =>
    new Box3().setFromObject(scene.getObjectByName("OSM_154987224_-3_-1_")!);
  const foundation = footprint(stock);
  expect(foundation.max.y).toBeCloseTo(9.86, 3);

  const tunnel = new MeshLambertMaterial();
  world.userData.tunnelFinishes = {
    vault: tunnel,
    "west-portal": tunnel,
    "west-trim": tunnel,
    "east-portal": tunnel,
    "east-trim": tunnel,
  };
  const fetchModel = spyOn(globalThis, "fetch").mockResolvedValue(new Response(file));
  try {
    const { scene, count, surveyCount } = await loadBuildings(world, "siming.glb");
    let graded = 0;
    stock.traverse((node) => {
      if (node instanceof InstancedMesh) graded += node.count;
    });
    expect(surveyCount).toBe(graded);
    const windows = (group: typeof stock) =>
      ["block_-3_-1_", "window_-3_-1_"].reduce(
        (n, name) => n + (group.getObjectByName(name) as InstancedMesh).count,
        0,
      );
    expect(windows(scene) - windows(stock)).toBe(27 - 13);
    // The three Haiyun roofs and tower crown retire five stock pieces.
    // Two software park batches split around the walkable arcade.
    const instances = (group: typeof stock, name: string) =>
      (group.getObjectByName(name) as InstancedMesh).count;
    const frames = 3 * 16 + 28;
    expect(instances(scene, "Haiyun phase 1 roof frames and crown")).toBe(frames);
    expect(instances(scene, "wall_4_1_") - instances(stock, "wall_4_1_")).toBe(3);
    expect(instances(scene, "block_4_1_") - instances(stock, "block_4_1_")).toBe(4);
    expect(count).toBe(surveyCount - 498 - 26 - 24 + 14 + (frames - 5) + 3 + 4);
    world.add(scene);
    world.updateMatrixWorld(true);
    expect(footprint(scene)).toEqual(foundation);
    for (const [i, hits] of facade(scene).entries()) {
      expect(hits.map(({ name }) => name)).toEqual(before[i]!.map(({ name }) => name));
      for (const [j, { distance }] of hits.entries())
        expect(distance).toBeCloseTo(before[i]![j]!.distance, 4);
    }
    for (const { floor, ray } of apertures) {
      expect(ray.intersectObject(world).map(({ object }) => object.name)).toEqual([
        `nanguang-window-${floor}`,
      ]);
    }
    for (const side of [-1, 1]) {
      const { x, z } = campus.project(side * 8.84, -24.26);
      expect(campus.game.solid(x, z, 0.19)).toBe(true);
    }
  } finally {
    fetchModel.mockRestore();
  }
}, 10000);
