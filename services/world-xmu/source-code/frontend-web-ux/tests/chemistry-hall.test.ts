import { expect, test } from "bun:test";
import { Box3, Color, InstancedMesh, Scene, Vector3 } from "three";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Campus } from "../src/pages/home/campus";
import { buildChemistryHall } from "../src/pages/home/chemistry-hall";
import { Game } from "../src/pages/home/game";
import { walks } from "../src/pages/home/walk-surfaces";

const plan = { width: 24, depth: 21, top: 12.12, recess: 1.05 };
const frame = [-1052, -389, Math.PI / 2] as const;

function district(high: boolean) {
  const game = new Game();
  const campus = new Campus(new Scene(), game, high);
  const signs: string[] = [];
  campus.sign = (text) => {
    signs.push(text);
  };
  campus.place(...frame);
  campus.base = 8.38;
  campus.lot = "existing hall authoring geometry";
  buildChemistryHall(campus, plan);
  return { campus, game, signs };
}

test("the hall keeps the current campus frame and leaves the source recording intact", () => {
  const { campus, signs } = district(false);
  expect([campus.ox, campus.oz, campus.axis]).toEqual([...frame]);
  expect(campus.base).toBe(8.38);
  expect(campus.lot).toBe("existing hall authoring geometry");
  expect(campus.rooftop).toBe(false);
  expect(signs).toEqual(["化学报告厅"]);
  const other = new Campus(new Scene(), new Game());
  other.scene.userData.recordLot = () => {
    throw Error("runtime hall recorded to source");
  };
  buildChemistryHall(other, plan);
  expect(other.bins.size).toBe(0);
  expect(other.game.obstacles).toHaveLength(0);
});

test("the low terracotta roof supplies a sloping contact surface", () => {
  const { campus } = district(true);
  const roofs = roofMap();
  for (const [geometry, parts] of campus.bins) {
    const caps = parts.filter(({ rooftop }) => rooftop);
    if (!caps.length) continue;
    const mesh = new InstancedMesh(geometry, undefined, caps.length);
    caps.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    roofs.index(mesh);
  }
  const center = campus.project(0, -plan.depth / 2);
  const front = campus.project(0, -1);
  const outside = campus.project(0, 2);
  const crown = roofs.surfaces.height(center.x, center.z);
  const slope = roofs.surfaces.height(front.x, front.z);
  expect(crown).toBeCloseTo(plan.top + 9.58, 3);
  expect(slope).toBeGreaterThan(plan.top + 6.52);
  expect(slope).toBeLessThan(crown! - 2);
  expect(roofs.surfaces.height(outside.x, outside.z)).toBeUndefined();
});

for (const high of [false, true]) {
  test(`the facade piers and closed glass meet the shared landing, high=${high}`, () => {
    const { campus, game } = district(high);
    const walk = walks(campus);
    walk.landing(campus, 0, 0.915, plan.width, 3.93, plan.top);
    const doorGlass = new Color("#31515b");
    const panes = campus.bins.get(campus.block)!.filter(({ color }) => color.equals(doorGlass));
    const cube = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
    expect(panes).toHaveLength(4);
    for (const { matrix } of panes) {
      const box = cube.clone().applyMatrix4(matrix);
      expect(box.max.x - frame[0]).toBeCloseTo(-plan.recess, 3);
      expect(box.min.y).toBeGreaterThanOrEqual(plan.top - 0.001);
    }
    const start = campus.project(0, 2.2);
    expect(game.walkTo(start, -frame[2])).toBe(true);
    for (let i = 0; i < 180; i++) game.tick(1 / 60, 0, 1, high, false);
    const stoppedAt = game.player.x - frame[0];
    expect(stoppedAt).toBeGreaterThanOrEqual(-plan.recess + 0.12 + 0.34 - 0.005);
    expect(stoppedAt).toBeLessThan(-0.5);
    expect(game.height).toBeCloseTo(plan.top, 3);

    const pier = campus.project(3.36, -0.21);
    const corridor = campus.project(12.1, 1.42);
    const plinth = campus.project(0, -0.45);
    expect(game.solid(pier.x, pier.z, 0.34)).toBe(true);
    expect(game.solid(corridor.x, corridor.z, 0.34)).toBe(false);
    expect(walk.blocked(plinth.x, plinth.z, plan.top - 3, plan.top - 1, 0.34)).toBe(true);
    expect(walk.blocked(plinth.x, plinth.z, plan.top + 0.04, plan.top + 1.8, 0.34)).toBe(false);
  });
}
