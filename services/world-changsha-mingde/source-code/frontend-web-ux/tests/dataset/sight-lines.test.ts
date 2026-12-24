import { expect, test } from "bun:test";
import { Box3, Ray, Vector3 } from "three";
import { locate } from "../../src/atlas/catalog";
import { viewpoint } from "../../src/atlas/camera";
import { arbor, memorialWall } from "../../src/fixtures";
import { pavilionBays } from "../../src/lake-plan";

test("the library cannot hide the selected pavilion, commemorative wall or bridge", () => {
  const library = locate("library")!;
  const block = new Box3().setFromPoints(
    library.outline!.flatMap(([x, z]) => [
      new Vector3(x, 0, z),
      new Vector3(x, library.height!, z),
    ]),
  );
  // Parallel sight lines from each feature towards the atlas camera.
  const check = (key: string, angle: number, points: number[][]) => {
    const p = viewpoint(locate(key)!, angle);
    const direction = new Vector3(Math.sin(p.yaw), Math.tan(p.pitch), Math.cos(p.yaw)).normalize();
    for (const point of points)
      expect(
        new Ray(new Vector3(...point), direction).intersectsBox(block),
        key + " / " + angle + " / " + point.join(","),
      ).toBe(false);
  };
  for (let i = 0; i < 3; i++) {
    check("chuci", i, [
      [arbor[0], 0.15, arbor[1] + 4.1],
      ...pavilionBays.map((b) => [b.x, 0.3, b.z]),
    ]);
  }
  check(
    "academicians",
    0,
    memorialWall.map(([x, z]) => [x, 0.3, z]),
  );
  check("taibai", 0, [
    [115, 0.2, -101.6],
    [128, 1, -101.6],
    [140, 0.2, -101.6],
  ]);
});
