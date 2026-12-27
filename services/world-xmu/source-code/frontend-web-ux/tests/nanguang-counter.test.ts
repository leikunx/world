import { expect, test } from "bun:test";
import { InstancedMesh, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { inside } from "../src/pages/home/geography";
import { nanguangRooms } from "../src/pages/home/nanguang-dining";
import { canteen } from "../src/pages/home/nanguang-plan";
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
