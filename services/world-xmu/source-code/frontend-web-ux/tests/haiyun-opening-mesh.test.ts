import { expect, test } from "bun:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { openingAreas } from "../../development-automation/opening-areas";
import { startingGround } from "../../development-automation/starting-ground";
import { readRegion } from "../src/pages/home/area-frame";
import { terrainTiles, type TerrainSelection } from "../src/pages/home/grades";
import { grid, gridHeights, unpack } from "../src/pages/home/heightmap";
import { readArea } from "../src/pages/home/opening-area";
import { gridHeight } from "../src/pages/home/relief";
import { sportsPoint } from "../src/pages/home/sports-coordinates";
import { replaceSportsEdge, sportsEdgeHeight } from "../src/pages/home/sports-edge";

// A dev page starts with every cell present. Exercise the actual exporter, the
// cut in the coarse mesh, and the triangles on both sides of a district swap.
const visits = [
  ["5,-4", 4, 107, 4, 115],
  ["5,-3", 3, 205, 3, 210],
  ["6,-3", 6, 295, 4, 245],
] as const;
const witnesses = [
  [4, 115],
  [4.25, 208.54],
  [4.5, 222],
  [4.2, 230],
  [4, 245],
  [4.2, 257],
  [4.2, 258],
] as const;
const point = (u: number, v: number) => {
  const [x, z] = sportsPoint(u, v);
  return { x, z };
};

function faces(tile: TerrainSelection, sample: typeof gridHeight) {
  const meshes: Mesh[] = [];
  for (const coarse of terrainTiles(tile)) {
    const fine = replaceSportsEdge(coarse, grid, sample);
    meshes.push(new Mesh(coarse));
    if (fine) meshes.push(new Mesh(fine));
  }
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 150);
  return (u: number, v: number) => {
    const { x, z } = point(u, v);
    // Independent of player height. A missing or stale triangle must not be
    // hidden by snapping the ray to the height returned by the same sampler.
    ray.ray.origin.set(x, 100, z);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit || !Number.isFinite(hit.point.y)) throw Error("Missing Haiyun ground at " + [u, v]);
    return hit.point.y;
  };
}

test("Haiyun opening tiles and rebuilt ground agree across gate, court and track visits", () => {
  const frames: Uint8Array[] = [];
  const index = openingAreas((_, data) => ({
    bytes: data.length,
    files: [String(frames.push(data) - 1)],
  }));
  const regions = visits.map(([key, a, b]) => {
    const area = readArea(index, point(a, b));
    expect(area?.key).toBe(key);
    return readRegion(key, frames[Number(area!.parts.files[0])]!);
  });
  const gate = startingGround();
  const first = unpack(gate.cm, gate.predictor);
  const full = gridHeights.slice();
  const direct = faces(false, gridHeight);
  const expected = witnesses.map(([u, v]) => direct(u, v));
  const failures: {
    visit: string;
    point: number[];
    face: number;
    support: number;
    direct: number;
  }[] = [];
  const compare = (
    visit: string,
    u: number,
    v: number,
    face: number,
    support: number,
    reference: number,
  ) => {
    if (
      !Number.isFinite(support) ||
      Math.abs(face - support) >= 0.04 ||
      Math.abs(face - reference) > 1e-5
    )
      failures.push({ visit, point: [u, v], face, support, direct: reference });
  };
  try {
    for (const [n, key] of ["gate", ...visits.map(([name]) => name)].entries()) {
      gridHeights.set(first);
      // The HUD reads the gate grid before loadGround. For a restored save
      // buildVicinity installs rows into that same buffer first.
      const sample = (x: number, z: number) => gridHeight(x, z);
      const support = (u: number, v: number) => {
        const [x, z] = sportsPoint(u, v);
        return sportsEdgeHeight(x, z, grid, sample) ?? sample(x, z);
      };
      if (n === 0) {
        support(3, 210);
      } else {
        const {
          region: { tile },
          heights,
        } = regions[n - 1]!;
        const { i, j, dx, dz } = tile;
        for (let r = 0; r <= dz; r++) {
          const start = r * (dx + 1);
          gridHeights.set(heights.subarray(start, start + dx + 1), (j + r) * (grid.cols + 1) + i);
        }
        const [, a, b, u, v] = visits[n - 1]!;
        const early = support(u, v);
        const opening = faces(tile, sample);
        if (!readArea(index, point(a, b))!.covers(point(u, v)))
          throw Error("Outside opening coverage " + key);
        compare(key + " opening", u, v, opening(u, v), early, direct(u, v));
      }
      gridHeights.set(full);
      const rebuilt = faces(false, sample);
      for (const [i, [u, v]] of witnesses.entries()) {
        compare(key + " rebuilt", u, v, rebuilt(u, v), support(u, v), expected[i]!);
      }
    }
  } finally {
    gridHeights.set(full);
  }
  expect(failures).toEqual([]);
}, 30000);
