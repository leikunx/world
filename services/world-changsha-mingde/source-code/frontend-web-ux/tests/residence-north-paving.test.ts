import { expect, test } from "bun:test";
import { BoxGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { linkLevel, residencePaths } from "../src/covered-plan";
import { coveredWalk } from "../src/covered-walk";
import { revisedGround } from "../src/edition";
import { grounds } from "../src/grounds";
import { Builder, type Library } from "../src/kit";
import { line, pathWidth } from "../src/site";

test.each([true, false])("the surveyed north paving continues under the bridge (low=%s)", (low) => {
  const materials = Object.fromEntries(
    [
      "plain",
      "flagstone",
      "path",
      "brick",
      "stone",
      "shadow",
      "lantern",
      "roof",
      "grass",
      "asphalt",
      "plaza",
      "paving",
    ].map((name) => [name, new MeshBasicMaterial({ name })]),
  );
  const geometry = new Map();
  const b = new Builder({ materials, geometry } as unknown as Library, low);
  grounds(b);
  coveredWalk(b);
  const box = new BoxGeometry();
  for (const { shape } of b.items.values()) geometry.set(shape, box);
  const ground = b.build("residence ground");
  ground.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
  function top(x: number, z: number) {
    ray.ray.origin.set(x, 0.15, z);
    const hit = ray.intersectObjects(ground.children, false)[0]!;
    return {
      finish: (hit.object as Mesh<BoxGeometry, MeshBasicMaterial>).material.name,
      y: hit.point.y,
    };
  }

  const north = residencePaths[0]!;
  const south = residencePaths[1]!;
  const way = line(470178231).slice(-4);
  const inset = pathWidth("footway") / 2 - 0.12;
  for (const [index, [x, z]] of way.slice(1).entries()) {
    const [startX, startZ] = way[index]!;
    for (const t of [0.04, 0.25, 0.5, 0.75, 0.95]) {
      const u = startX + (x - startX) * t;
      const v = startZ + (z - startZ) * t;
      const underBridge = Math.abs(u - north.x) < north.width / 2;
      for (const dz of [-inset, 0, inset]) {
        // At the final junction the vehicle slab can begin slightly west of the node.
        if (u > way.at(-1)![0] - 0.2) continue;
        const face = top(u, v + dz);
        expect(face.finish).toBe(underBridge && !revisedGround ? "flagstone" : "path");
        expect(face.y).toBeCloseTo(underBridge ? linkLevel : 0.065, 6);
      }
    }
  }
  for (const [x, z] of [
    [north.x, north.z],
    [north.x, north.z + north.depth / 2 - 0.4],
    [south.x, south.z],
  ] as const) {
    const face = top(x, z);
    expect(face.finish).toBe("flagstone");
    expect(face.y).toBeCloseTo(linkLevel, 6);
  }
  const [roadX, roadZ] = line(470178201)[1]!;
  expect(top(roadX, roadZ).finish).toBe("asphalt");
});
