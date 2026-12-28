import { expect, test } from "bun:test";
import { InstancedMesh, Mesh, MeshBasicMaterial, Raycaster, Scene, Vector3 } from "three";
import { apartmentLettering } from "../src/pages/home/apartment-portal";
import { Campus, roof } from "../src/pages/home/campus";
import { eastCampus } from "../src/pages/home/east-campus";
import { apartmentHall, westGate } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { gatePoint } from "../src/pages/home/gates";
import { crossesRoad } from "../src/pages/home/paving";
import { terrainHeight } from "../src/pages/home/relief";
import { buildWestGateDetails } from "../src/pages/home/west-gate-details";

const at = (u: number, v: number) => gatePoint(westGate, u, v);
const floor = terrainHeight(westGate.x, westGate.z);
function position(u: number, v: number, y: number) {
  const { x, z } = at(u, v);
  return new Vector3(x, floor + y, z);
}
const recordedFeet = [
  [1119.32, -239.44],
  [1113.27, -233.73],
  [1110.28, -229.72],
  [1103.47, -222.47],
] as const;

for (const high of [false, true]) {
  test(`west apron paint follows the existing court and the three footings stay out of the lanes (${high})`, () => {
    const scene = new Scene();
    const game = new Game();
    const c = new Campus(scene, game, high);
    const district = eastCampus(c);
    district.next();
    district.next();
    // Build the existing jambs and court before joining the detail module.
    const solids = game.obstacles.length;
    const first = scene.children.length;
    const seed = c.seed;
    c.place(15, 42, 0.69);
    c.base = 79;
    c.lot = "海韵园";
    c.rooftop = true;
    buildWestGateDetails(c);
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop, c.seed]).toEqual([
      15,
      42,
      0.69,
      79,
      "海韵园",
      true,
      seed,
    ]);
    const details = scene.children.slice(first);
    expect(details).toHaveLength(1);
    const stripe = (details[0] as Mesh).geometry.getAttribute("position");
    expect(stripe.count).toBeGreaterThan(110);
    expect(stripe.count).toBeLessThan(512);
    for (let i = 0; i < stripe.count; i++) {
      const x = stripe.getX(i),
        z = stripe.getZ(i);
      expect(stripe.getY(i) - terrainHeight(x, z)).toBeCloseTo(0.072, 3);
      expect(!!crossesRoad(x, z, -1, 0.9)).toBeFalse();
    }
    const solid = (u: number, v: number, r: number) => {
      const { x, z } = at(u, v);
      return game.solid(x, z, r);
    };
    for (let v = -9; v <= 9; v += 0.14) {
      for (const u of [-3.4, 0, 3.4]) expect(solid(u, v, 0.34)).toBeFalse();
      for (const u of [-2.9, 0, 2.9]) expect(solid(u, v, 1.05)).toBeFalse();
    }
    for (let u = -20; u <= 20; u += 0.21)
      for (const v of [4.41, 5.73, 7.1]) expect(solid(u, v, 1.05)).toBeFalse();
    const added = game.obstacles.slice(solids);
    expect(added).toHaveLength(3);
    const saved = { ...game.snapshot(), visited: [2, 6] };
    for (const { x, z, newFootprint } of added) {
      expect(newFootprint).toBeTrue();
      expect(game.solid(x, z, 0.34)).toBeTrue();
      expect(!!crossesRoad(x, z, -1, 0.9)).toBeFalse();
      game.restore({ ...saved, player: { x, z, yaw: westGate.yaw } });
      const relocated = game.snapshot();
      expect(relocated.visited).toEqual(saved.visited);
      expect(Math.hypot(relocated.player.x - x, relocated.player.z - z)).toBeLessThan(2.5);
      expect(game.solid(relocated.player.x, relocated.player.z, 0.34)).toBeFalse();
    }
    for (const [x, z] of recordedFeet) {
      const state = { ...saved, player: { x, z, yaw: 0.24 } };
      game.restore(state);
      expect(game.snapshot()).toEqual(state);
    }
  });

  test(`west gate keeps the through-view and foot/bike travel (${high})`, () => {
    const c = new Campus(new Scene(), new Game(), high);
    buildWestGateDetails(c);
    const material = new MeshBasicMaterial();
    const meshes = Array.from(c.bins, ([geometry, stamps]) => {
      const mesh = new InstancedMesh(geometry, material, stamps.length);
      for (const [i, { matrix }] of stamps.entries()) mesh.setMatrixAt(i, matrix);
      return mesh;
    });
    expect(meshes.find((mesh) => mesh.geometry === roof)?.count).toBe(1);
    expect(meshes.reduce((count, mesh) => count + mesh.count, 0)).toBeLessThan(48);
    const ray = new Raycaster();
    const aim = (eye: Vector3, target: Vector3) => {
      const direction = target.clone().sub(eye);
      ray.far = direction.length();
      ray.set(eye, direction.normalize());
      return ray.intersectObjects(meshes);
    };
    for (const [x, z] of recordedFeet.slice(0, 3)) {
      const eye = new Vector3(x, terrainHeight(x, z) + 1.61, z);
      for (const u of [-1.6, 0, 1.6])
        for (const y of [0.8, 1.6, 3.7]) expect(aim(eye, position(u, 15.44, y))).toHaveLength(0);
    }
    const [x, z] = recordedFeet[3];
    const eye = new Vector3(x, terrainHeight(x, z) + 1.61, z);
    const { y, z: face, w } = apartmentLettering;
    for (const u of [-w / 2, 0, w / 2]) {
      const p = gatePoint(apartmentHall, u, face);
      expect(
        aim(eye, new Vector3(p.x, terrainHeight(apartmentHall.x, apartmentHall.z) + y, p.z)),
      ).toHaveLength(0);
    }
    material.dispose();

    const { game } = c;
    for (const direction of [-1, 1]) {
      for (const cycle of [false, true]) {
        const start = at(0, -8.6 * direction);
        const end = at(0, 8.6 * direction);
        const yaw = Math.atan2(end.x - start.x, start.z - end.z);
        expect(game.teleport(start, yaw)).toBeTrue();
        if (game.biking !== cycle) game.toggleBike();
        const relocations = game.relocations;
        const passed = () => Math.hypot(game.player.x - start.x, game.player.z - start.z);
        for (let i = 0; i < 700 && passed() < 17.15; i++) game.tick(1 / 60, 0, 1, false, false);
        expect(passed()).toBeGreaterThanOrEqual(17.15);
        expect(game.relocations).toBe(relocations);
      }
    }
  });
}
