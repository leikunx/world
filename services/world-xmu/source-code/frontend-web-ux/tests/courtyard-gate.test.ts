import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game, type Point } from "../src/pages/home/game";
import { perimeter } from "../src/pages/home/perimeter";

const gates = [
  { id: 381, left: [-641.74, -700.51], right: [-638.72, -699.24], north: 1 },
  { id: 382, left: [-649.86, -577.21], right: [-646.89, -575.92], north: -1 },
] as const;

function gateGame() {
  const game = new Game();
  const scene = new Campus(new Scene(), game);
  scene.sign = () => {};
  perimeter(scene);
  return game;
}

function walk(game: Game, start: Point, yaw: number, hz: number, sample: (point: Point) => void) {
  expect(game.solid(start.x, start.z, 0.34)).toBe(false);
  Object.assign(game.player, { ...start, yaw });
  game.view = yaw;
  game.speed = 0;
  for (let i = 0; i < hz * 1.5; i++) {
    game.tick(1 / hz, 0, 1, false, false);
    const { x, z } = game.player;
    expect(game.solid(x, z, 0.34)).toBe(false);
    sample(game.player);
  }
}

test.each([...gates])("院门 $id 可从中线及两边双向通行", (gate) => {
  const game = gateGame();
  const [ax, az] = gate.left;
  const [bx, bz] = gate.right;
  const span = Math.hypot(bx - ax, bz - az);
  const ux = (bx - ax) / span;
  const uz = (bz - az) / span;
  const nx = gate.north * uz;
  const nz = -gate.north * ux;
  const cx = (ax + bx) / 2;
  const cz = (az + bz) / 2;
  for (const hz of [45, 60, 90]) {
    for (const offset of [-1.2, 0, 1.2]) {
      for (const side of [-1, 1]) {
        const x = cx + offset * ux + side * nx * 2.2;
        const z = cz + offset * uz + side * nz * 2.2;
        let crossing: number | undefined;
        let previousU = offset;
        let previousV = side * 2.2;
        walk(game, { x, z }, Math.atan2(-side * nx, side * nz), hz, (point) => {
          const u = (point.x - cx) * ux + (point.z - cz) * uz;
          const v = (point.x - cx) * nx + (point.z - cz) * nz;
          if (crossing === undefined && previousV * side > 0 && v * side <= 0) {
            crossing = previousU + (u - previousU) * (previousV / (previousV - v));
          }
          previousU = u;
          previousV = v;
        });
        expect(previousV * side).toBeLessThan(-1.5);
        expect(Math.abs(crossing!)).toBeLessThan(span / 2);
      }
    }
  }
});

test("国光三号从评测接触点沿门扇转角退出", () => {
  const game = gateGame();
  const eastContact = { x: -638.02, z: -700.91 };
  const westContact = { x: -641.24, z: -700.28 };
  for (const yaw of [3.66825467, 4.16325467, 4.34325467]) {
    walk(game, eastContact, yaw, 60, () => {});
    expect(game.player.x).toBeLessThan(-641);
    expect(game.player.z).toBeGreaterThan(-699);
  }
  for (const yaw of [4.04325467, 4.26825467]) {
    walk(game, westContact, yaw, 60, () => {});
    expect(game.player.x).toBeLessThan(-645);
    expect(game.player.z).toBeGreaterThan(-699);
  }
});

test("正面推开着的铁门时门扇仍有实体", () => {
  const game = gateGame();
  const leaves = game.obstacles.filter(({ gateLeaf }) => gateLeaf);
  expect(leaves).toHaveLength(4);
  for (const leaf of leaves) {
    const [a, b] = leaf.outline!;
    const length = Math.hypot(b![0] - a![0], b![1] - a![1]);
    const nx = (b![1] - a![1]) / length;
    const nz = (a![0] - b![0]) / length;
    const start = { x: leaf.x + nx * 0.74, z: leaf.z + nz * 0.74 };
    expect(game.solid(leaf.x, leaf.z, 0.34)).toBe(true);
    walk(game, start, Math.atan2(-nx, nz), 60, () => {});
    const delta = (game.player.x - leaf.x) * nx + (game.player.z - leaf.z) * nz;
    expect(delta).toBeGreaterThan(0.34);
  }
});
