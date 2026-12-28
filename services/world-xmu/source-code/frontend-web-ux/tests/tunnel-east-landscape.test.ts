import { expect, test } from "bun:test";
import {
  DoubleSide,
  InstancedMesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Vector3,
  Vector2,
} from "three";
import { Campus, post } from "../src/pages/home/campus";
import { haiyunPortal } from "../src/pages/home/furong-portal";
import { Game } from "../src/pages/home/game";
import { canopy } from "../src/pages/home/plants";
import { terrainHeight, tunnelFloor, tunnelYaw, tunnelZ } from "../src/pages/home/relief";
import { buildTunnelEastLandscape } from "../src/pages/home/tunnel-east-landscape";

const axis = tunnelYaw + Math.PI / 2;
const mouth = 805.4;
const east = tunnelZ(mouth);
const at = (u: number, v: number) => ({
  x: mouth + u * Math.cos(axis) + v * Math.sin(axis),
  z: east - u * Math.sin(axis) + v * Math.cos(axis),
});
const target = (u: number, v: number, h: number) => {
  const { x, z } = at(u, v);
  return new Vector3(x, tunnelFloor + h, z);
};

const views = [
  {
    eye: [828.9, 19.67, -188.425],
    look: [827.921, 19.855, -188.336],
    fov: 44,
    aspect: 1600 / 1069,
    belt: 0.42,
  },
  {
    eye: [820.0, 19.59, -186.009],
    look: [819.01, 19.726, -186.029],
    fov: 49,
    aspect: 1600 / 1201,
    belt: 0.55,
  },
  {
    eye: [805.1, 19.46, -186.279],
    look: [806.086, 19.538, -186.425],
    fov: 54,
    aspect: 1600 / 1201,
  },
] as const;

const archAndApproach = [
  target(0, 1.2, 5.2),
  target(-3.75, 1.2, 3.3),
  target(3.75, 1.2, 3.3),
  target(-5.8, 1.1, 5.6),
  target(5.8, 1.1, 5.6),
  target(-7, 1.1, 4),
  target(7, 1.1, 4),
  target(-6.5, 5, 1.6),
  target(0.52, 7.15, 1.2),
  target(5.05, 7.3, 1.2),
];
const outward = [
  target(0.55, 7.15, 1.2),
  target(0.65, 16, 1.3),
  target(0.7, 29, 1.1),
  target(2.75, 34, 8),
];

for (const high of [false, true]) {
  test(`east hillside frames the arch from the three registered views (high=${high})`, () => {
    const c = new Campus(new Scene(), new Game(), high);
    c.place(40, -51, 0.33);
    c.base = 79;
    c.lot = "芙蓉隧道";
    c.rooftop = true;
    const seed = c.seed;
    buildTunnelEastLandscape(c);
    expect([c.ox, c.oz, c.axis, c.base, c.lot, c.rooftop, c.seed]).toEqual([
      40,
      -51,
      0.33,
      79,
      "芙蓉隧道",
      true,
      seed,
    ]);
    expect([...c.bins.keys()]).toEqual([post, canopy]);
    expect(c.bins.get(canopy)!.length).toBeLessThan(high ? 1050 : 900);
    expect(c.bins.get(post)!.length).toBeLessThan(280);
    const material = new MeshBasicMaterial({ side: DoubleSide });
    const meshes = Array.from(c.bins, ([geometry, stamps]) => {
      const mesh = new InstancedMesh(geometry, material, stamps.length);
      for (const [i, { matrix, rooftop }] of stamps.entries()) {
        expect(rooftop).toBeFalse();
        mesh.setMatrixAt(i, matrix);
      }
      return mesh;
    });
    const crowns = meshes.find((mesh) => mesh.geometry === canopy)!;
    const ray = new Raycaster();
    for (const view of views) {
      const camera = new PerspectiveCamera(view.fov, view.aspect, 0.12, 75);
      camera.position.fromArray(view.eye);
      camera.lookAt(new Vector3().fromArray(view.look));
      camera.updateMatrixWorld();
      if ("belt" in view) {
        ray.far = 65;
        // Use the interior of each shared foliage card as a coverage proxy.
        // The source alpha map and lighting are evaluated in outdoor captures.
        for (const offset of [-0.86, -0.56, -0.28, 0, 0.28, 0.56, 0.86]) {
          const covered = [-0.012, 0, 0.012].some((delta) => {
            ray.setFromCamera(new Vector2(offset, view.belt + delta), camera);
            return ray
              .intersectObject(crowns)
              .some(({ uv }) => Math.hypot(uv!.x - 0.5, uv!.y - 0.5) < 0.37);
          });
          expect(covered, `${view.fov}° at ${offset}`).toBeTrue();
        }
      }
      for (const point of "belt" in view ? archAndApproach : outward) {
        ray.set(camera.position, point.clone().sub(camera.position).normalize());
        ray.far = camera.position.distanceTo(point);
        expect(ray.intersectObjects(meshes)).toHaveLength(0);
      }
    }
    material.dispose();
  });

  test(`roots follow the terrain and saves retain clear east-portal access (high=${high})`, () => {
    const game = new Game();
    const c = new Campus(new Scene(), game, high);
    c.place(mouth, east, axis);
    c.base = tunnelFloor;
    haiyunPortal(c);
    c.bins.clear();
    const before = game.obstacles.length;
    buildTunnelEastLandscape(c);
    const trunks = game.obstacles.slice(before);
    expect(trunks.length).toBeGreaterThan(28);
    expect(trunks.every((b) => b.newFootprint)).toBeTrue();
    const stems = c.bins
      .get(post)!
      .filter(({ matrix: { elements: e } }) => e[4] === 0 && e[6] === 0);
    expect(stems.length).toBe(trunks.length);
    const state = { ...game.snapshot(), visited: [2, 5] };
    for (const [i, { x, z }] of trunks.entries()) {
      const stem = stems[i]!.matrix.elements;
      expect(stem[12]).toBeCloseTo(x, 3);
      expect(stem[14]).toBeCloseTo(z, 3);
      expect(stem[13]! - stem[5]! / 2).toBeCloseTo(terrainHeight(x, z) - 0.26, 3);
      expect(game.solid(x, z, 0.34)).toBeTrue();
      game.restore({ ...state, player: { x, z, yaw: 0.6 } });
      const relocated = game.snapshot();
      expect(relocated.visited).toEqual(state.visited);
      expect(game.solid(relocated.player.x, relocated.player.z, 0.34)).toBeFalse();
      expect(Math.hypot(relocated.player.x - x, relocated.player.z - z)).toBeLessThan(2.5);
      game.restore(relocated);
      expect(game.snapshot()).toEqual(relocated);
    }
    // Actual mouth, red walkway and R16 exterior positions.
    for (let v = 4; v <= 11; v += 0.2) {
      const { x, z } = at(5.05, v);
      expect(game.solid(x, z, 0.34)).toBeFalse();
    }
    for (const [x, z] of [
      [820.23, -186.08],
      [828.76, -188.69],
      [834.82, -176.5],
    ] as const) {
      const original = { ...state, player: { x, z, yaw: 0.62 } };
      game.restore(original);
      expect(game.snapshot()).toEqual(original);
    }
    for (const direction of [-1, 1]) {
      const start = at(0, direction > 0 ? -6 : 24);
      expect(game.teleport(start, (direction * Math.PI) / 2 - tunnelYaw)).toBeTrue();
      const count = game.relocations;
      for (let i = 0; i < 650 && (game.player.x - start.x) * direction < 28; i++)
        game.tick(1 / 60, 0, 1, false, false);
      expect((game.player.x - start.x) * direction).toBeGreaterThan(27.9);
      expect(game.relocations).toBe(count);
      expect(game.underground).toBe(direction < 0);
    }
  });
}
