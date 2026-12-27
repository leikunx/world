import { expect, test } from "bun:test";
import { Box3, InstancedMesh, Scene, Vector3 } from "three";
import { roofMap } from "../src/pages/home/blender-buildings";
import { Campus } from "../src/pages/home/campus";
import { chemistryAnnexBuilding } from "../src/pages/home/chemistry-annex";
import { chemistryAnnex } from "../src/pages/home/chemistry-fronts";
import { hallPoint } from "../src/pages/home/chemistry-plan";
import { chemistryMasonry } from "../src/pages/home/chemistry-plinth";
import { Game } from "../src/pages/home/game";

function build(high: boolean, preview = false) {
  const scene = new Scene();
  scene.userData.localSurvey = preview;
  const game = new Game();
  const campus = new Campus(scene, game, high);
  campus.place(10, 20, 0.12);
  campus.base = 6;
  campus.lot = "saved frame";
  chemistryAnnexBuilding(campus);
  return { campus, game };
}

for (const high of [false, true]) {
  test("the southwest annex retains the short porch and closes its glass, high=" + high, () => {
    const { campus, game } = build(high);
    expect([campus.ox, campus.oz, campus.axis, campus.base, campus.lot]).toEqual([
      10,
      20,
      0.12,
      6,
      "saved frame",
    ]);
    const front = chemistryAnnex;
    const [x, z] = front.walk as [number, number];
    const localDepth = () =>
      (game.player.x - front.x) * front.sin + (game.player.z - front.z) * front.cos;
    expect(game.walkTo({ x, z }, -front.yaw)).toBe(true);
    for (let i = 0; i < 250; i++) game.tick(1 / 60, 0, 1, high, false);
    expect(localDepth()).toBeGreaterThan(1);
    expect(localDepth()).toBeLessThan(1.15);
    expect(game.height).toBeCloseTo(front.base + 0.31, 3);
    for (let i = 0; i < 200 && localDepth() < 5.5; i++) game.tick(1 / 60, 0, -1, high, false);
    expect(localDepth()).toBeGreaterThanOrEqual(5.5);
    expect(game.footSupport).toBeUndefined();
  });
}

test("the original graded apron and planters remain single boxes with aligned collisions", () => {
  for (const preview of [false, true]) {
    const { campus, game } = build(false, preview);
    const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
    const parts = campus.bins.get(campus.block)!;
    for (const { x, z, top, width, depth } of chemistryMasonry) {
      const exact = parts.filter(({ matrix }) => {
        const p = new Vector3();
        const scale = new Vector3();
        p.setFromMatrixPosition(matrix);
        scale.setFromMatrixScale(matrix);
        return (
          Math.hypot(p.x - x, p.z - z) < 0.02 &&
          Math.abs(scale.x - width) < 0.003 &&
          Math.abs(scale.z - depth) < 0.003
        );
      });
      expect(exact).toHaveLength(1);
      expect(unit.clone().applyMatrix4(exact[0]!.matrix).max.y).toBeCloseTo(top, 3);
      expect(
        game.obstacles.filter(
          (part) => part.wallTop === top && Math.hypot(part.x - x, part.z - z) < 0.003,
        ),
      ).toHaveLength(1);
    }
  }
});

test("the tapered annex leaves the hall-side passage free and contributes a pitched roof", () => {
  const { campus, game } = build(false);
  for (const v of [-21, -17, -10, -4, 1, 8, 15]) {
    const { x, z } = hallPoint(-13.48, v);
    expect(game.solid(x, z, 0.34)).toBe(false);
  }
  const roofs = roofMap();
  for (const [geometry, parts] of campus.bins) {
    const caps = parts.filter(({ rooftop }) => rooftop);
    if (!caps.length) continue;
    const positions = geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i += 3) {
      const heights = [positions.getY(i), positions.getY(i + 1), positions.getY(i + 2)];
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.5);
    }
    const mesh = new InstancedMesh(geometry, undefined, caps.length);
    caps.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    roofs.index(mesh);
  }
  const front = chemistryAnnex;
  const roofAt = (v: number) =>
    roofs.surfaces.height(front.x + front.sin * v, front.z + front.cos * v);
  expect(roofAt(-5)).toBeGreaterThan(roofAt(-1)! + 0.8);
  expect(roofAt(1)).toBeUndefined();
});
