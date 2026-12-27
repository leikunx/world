import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fileURLToPath } from "node:url";
import { alignHousing } from "../../frontend-web-ux/src/campus/housing";
import { coastalRows } from "../../frontend-web-ux/src/pages/home/coastal-row-plan";
import { Campus } from "../../frontend-web-ux/src/pages/home/campus";
import { apartmentCourts } from "../../frontend-web-ux/src/pages/home/apartment-courts";
import { sandboxWalls } from "../../frontend-web-ux/src/campus/walls";
import { yanwu } from "../../frontend-web-ux/src/pages/home/track-plan";
import { wallGround } from "../wall-ground";
import { splitCampus } from "../split-campus";
import { startingGround } from "../starting-ground";
import { unpackSiming } from "../../frontend-web-ux/src/pages/home/siming-transfer";
import { gridHeights, unpack } from "../../frontend-web-ux/src/pages/home/heightmap";
import { gradeBuildings } from "../../frontend-web-ux/src/pages/home/building-grades";
import { roofMap } from "../../frontend-web-ux/src/pages/home/blender-buildings";
import {
  apartmentNumbers,
  blockOutline,
  gableWings,
  residencePlan,
  staffPlan,
} from "../../frontend-web-ux/src/pages/home/east-plan";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";
import { Game } from "../../frontend-web-ux/src/pages/home/game";

const file = fileURLToPath(
  new URL("../../frontend-web-ux/public/assets/siming.glb", import.meta.url),
);
async function read(bytes: ArrayBuffer) {
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  const nodes: T.InstancedMesh[] = [];
  scene.traverse((child) => {
    if (child instanceof T.InstancedMesh) nodes.push(child);
  });
  return { scene, nodes };
}

// Check the GLB first. A retained eight-floor roof would conceal its
// replacement from both the player and the sandbox picking ray.
const rebuilt = residencePlan.filter((_, i) => [16, 17].includes(apartmentNumbers[i]!));
function expectOldWingsGone(roofs: ReturnType<typeof roofMap>) {
  expect(rebuilt).toHaveLength(4);
  for (const [x, z] of rebuilt) expect(roofs.surfaces.height(x, z) ?? 0).toBeLessThan(1);
}

test("gate and district preserve the complete graded GLB, including relocated roof surfaces", async () => {
  const full = await read(await Bun.file(file).arrayBuffer());
  const expected = gradeBuildings(full.scene);
  const { gate, district } = await splitCampus(file);
  const first = await read(unpackSiming(gate));
  const rest = await read(unpackSiming(district));
  const all = gridHeights.slice();
  const entrance = startingGround();
  const partial = unpack(entrance.cm, entrance.predictor);
  let kept = 0;
  try {
    gridHeights.set(partial);
    kept = gradeBuildings(first.scene, true);
  } finally {
    gridHeights.set(all);
  }
  expect(kept).toBeGreaterThan(0);
  expect(kept).toBeLessThan(expected / 4);
  expect(kept + gradeBuildings(rest.scene, true)).toBe(expected);
  const seen = new Set<number>();
  const roofs = roofMap();
  for (const node of [...first.nodes, ...rest.nodes]) {
    const index = node.userData.surveyGroup;
    expect(seen.has(index)).toBe(false);
    seen.add(index);
    const original = full.nodes[index]!;
    expect(node.userData.kind).toBe(original.userData.kind);
    expect(node.count).toBe(original.count);
    for (const attr of ["instanceMatrix", "instanceColor"] as const) {
      const a = node[attr]?.array,
        b = original[attr]?.array;
      expect(!!a).toBe(!!b);
      if (
        a &&
        b &&
        !Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(
          Buffer.from(b.buffer, b.byteOffset, b.byteLength),
        )
      )
        throw Error("Layer mismatch in " + index + " " + node.userData.kind + " " + attr);
    }
    roofs.index(node);
  }
  expect(seen.size).toBe(full.nodes.length);
  expectOldWingsGone(roofs);
  // 044: no hipped ridge inside the new gable or at its ends. The
  // existing concrete slab at the sixth-storey ceiling is retained.
  expect(gableWings).toHaveLength(6);
  for (const [x, z] of gableWings)
    expect(roofs.surfaces.height(x, z)! - terrainHeight(x, z)).toBeCloseTo(19.77, 2);
  const game = new Game();
  const extra = new Campus(new T.Scene(), game);
  apartmentCourts(extra, terrainHeight);
  for (const [geometry, batch] of extra.bins) {
    const items = batch.filter((item) => item.rooftop);
    if (!items.length) continue;
    const mesh = new T.InstancedMesh(geometry, new T.MeshLambertMaterial(), items.length);
    items.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
    roofs.index(mesh);
  }
  for (const [x, z] of rebuilt)
    expect(roofs.surfaces.height(x, z)! - terrainHeight(x, z)).toBeCloseTo(7 * 3.22 + 0.27, 2);
  // The ridge has constant height between both firewalls. Check both
  // slopes far from the centre, on both sizes of dorm and both bearings.
  for (const [x, z, a, w, d] of gableWings) {
    const top = (u: number, v: number) =>
      roofs.surfaces.height(
        x + Math.cos(a) * u + Math.sin(a) * v,
        z - Math.sin(a) * u + Math.cos(a) * v,
      )! - terrainHeight(x, z);
    for (const u of [0, w / 2 - 1, 1 - w / 2]) {
      expect(top(u, 0)).toBeCloseTo(22.19, 2);
      for (const sign of [-1, 1]) {
        const shoulder = top(u, (sign * d) / 4);
        expect(shoulder).toBeGreaterThan(20.8);
        expect(shoulder).toBeLessThan(21.3);
        expect(top(u, sign * (d / 2 - 0.25))).toBeLessThan(20.3);
      }
    }
  }
  game.roofHeight = roofs.height;
  game.roofSurface = roofs.surfaces.height;
  // A translation alone can leave the centre covered but the corners empty.
  for (const block of staffPlan) {
    for (const [x, z] of blockOutline(block)) {
      expect(roofs.surfaces.height(x, z), "residence corner " + [x, z]).toBeGreaterThan(
        terrainHeight(x, z) + 30,
      );
    }
  }
  for (const [x, z] of [...residencePlan, ...staffPlan]) {
    const roof = roofs.surfaces.height(x, z)!;
    expect(roof).toBeGreaterThan(terrainHeight(x, z) + 5);
    game.reset();
    game.restore({ ...game.snapshot(), player: { x, z, yaw: 0 }, flightY: roof + 12 });
    game.toggleFlight();
    for (let i = 0; i < 550; i++) game.tick(1 / 60, 0, 0, false, false);
    expect(game.onRoof).toBe(true);
    game.restore(game.snapshot());
    expect(game.onRoof).toBe(true);
    expect(game.height).toBeCloseTo(roof, 2);
  }
}, 15000);

test("both sandbox streams replace the wings, East 25 and the 28 tiled residential blocks", async () => {
  const source = await read(await Bun.file(file).arrayBuffer());
  const { gate, district } = await splitCampus(file);
  const first = await read(unpackSiming(gate));
  const second = await read(unpackSiming(district));
  const moved = alignHousing(source.scene);
  // All 73 source parts of the twin-stair hall are replaced in both
  // streams. The neighbouring gate on the street keeps its own placement.
  const portal = 73;
  const oldRoofParts = 6 * (1 + 4);
  expect(moved).toBe(12864 - 1991 - portal - oldRoofParts);
  const oldGrandstand = [
    [340, 45, 1],
    [381, 20, 15],
    [646, 0, 1],
    [714, 0, 15],
  ] as const;
  for (const [idx, start, count] of oldGrandstand) {
    const part = [...first.nodes, ...second.nodes].find((n) => n.userData.surveyGroup === idx)!;
    expect(part.userData.redrawn).toEqual([start, count]);
    expect(source.nodes[idx]!.count).toBe(part.instanceMatrix.count - count);
  }
  // The independent source manifest puts 12,404 instances in the 23
  // Haibin lots and 1,020 in Haiyun W02–06. Check that both sets vanish
  // completely before drawing a single shared replacement at every site.
  const earlierRows = 12404 + 1020;
  // Manifest parts for OSM 154987227, 154987221, 156166982 and 154987217.
  const fourFurongHalls = 1384 + 1478 + 1196 + 1195;
  // Independent master membership. Two courses of 66 disks and 66
  // uprights per tower. The lower connecting block is a separate OSM lot.
  const oldTowers = [
    [209, 1901, 66],
    [210, 0, 66],
    [482, 0, 10],
    [483, 0, 254],
  ] as const;
  for (const [idx, start, count] of oldTowers) {
    const part = [...first.nodes, ...second.nodes].find((n) => n.userData.surveyGroup === idx)!;
    expect(part.userData.redrawn).toEqual([start, count]);
    expect(source.nodes[idx]!.count).toBe(part.instanceMatrix.count - count);
  }
  // 074, independent of the terrain generator. Runs can be adjacent to
  // demolished wings on neighbouring lots. Check membership, not run length.
  const oldCollege = [
    [248, 2165, 119],
    [252, 0, 1443],
    [253, 156, 3],
    [282, 0, 573],
    [350, 0, 34],
    [358, 0, 3],
    [405, 0, 32],
    [663, 61, 2],
    [665, 0, 81],
    [691, 0, 38],
    [738, 646, 67],
    [741, 0, 355],
  ] as const;
  // Raw master ranges for OSM 1520559235 and 1520559236. This includes the
  // 23 east tower instances that did not survive the walking terrain grade.
  const oldPagodas = [
    [8, 0, 1],
    [219, 431, 40],
    [226, 2372, 215],
    [385, 34, 8],
    [485, 0, 6],
    [486, 0, 1],
    [487, 0, 1],
    [488, 0, 1],
    [489, 0, 1],
    [490, 0, 1],
    [491, 0, 1],
    [601, 8, 1],
    [718, 654, 68],
  ] as const;
  const pagodaParts = oldPagodas.reduce((n, [, , amount]) => n + amount, 0);
  expect(pagodaParts).toBe(293 + 52);
  const collegeParts = oldCollege.reduce((n, [, , amount]) => n + amount, 0);
  expect(collegeParts).toBe(2750);
  for (const [group, start, count] of [...oldCollege, ...oldPagodas]) {
    const part = [...first.nodes, ...second.nodes].find((n) => n.userData.surveyGroup === group)!;
    const removed: number[] = part.userData.redrawn;
    let cursor: number = start;
    for (let i = 0; i < removed.length; i += 2) {
      if (removed[i]! > cursor) break;
      cursor = Math.max(cursor, removed[i]! + removed[i + 1]!);
    }
    expect(cursor, "archived instances in group " + group).toBeGreaterThanOrEqual(start + count);
  }
  const sailParts = 2 * 3 * 66;
  expect(coastalRows).toHaveLength(28);
  expect(
    source.nodes.reduce((count, node) => count + node.instanceMatrix.count - node.count, 0),
    // The earlier solid hall and the rectangular student centre must also
    // disappear from both streams before the shared replacement is drawn.
  ).toBe(
    1991 +
      609 +
      204 +
      2243 +
      303 +
      32 +
      earlierRows +
      portal +
      oldRoofParts +
      fourFurongHalls +
      sailParts +
      collegeParts +
      pagodaParts,
  );
  expect(alignHousing(first.scene.add(second.scene), true)).toBe(moved);
  for (const node of [...first.nodes, ...second.nodes]) {
    const original = source.nodes[node.userData.surveyGroup]!;
    expect(node.count).toBe(original.count);
    for (const key of ["instanceMatrix", "instanceColor"] as const) {
      const a = node[key]?.array,
        b = original[key]?.array;
      expect(!!a).toBe(!!b);
      if (a && b)
        expect(
          Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(
            Buffer.from(b.buffer, b.byteOffset, b.byteLength),
          ),
        ).toBe(true);
    }
  }
  const sandbox = roofMap();
  for (const node of source.nodes) sandbox.index(node);
  expectOldWingsGone(sandbox);
  for (const x of [642, 662, 681]) expect(sandbox.surfaces.height(x, 188)).toBeUndefined();
  const centre = yanwu.point(0, 52.45);
  expect(sandbox.surfaces.height(centre.x, centre.z)).toBeUndefined();
  for (const {
    id,
    lot: [x, z],
  } of coastalRows) {
    expect(sandbox.surfaces.height(x, z), "superseded roof " + id).toBeUndefined();
  }
  const pagodas = [
    [-821.6, -643.5],
    [-891.8, -682.15],
  ] as const;
  for (const [x, z] of pagodas) expect(sandbox.surfaces.height(x, z)).toBeUndefined();
  const { homes } = sandboxWalls(new T.MeshLambertMaterial(), wallGround());
  for (const mesh of homes) sandbox.index(mesh);
  for (const [x, z] of pagodas) {
    // Outside the finial rings and inside the top eave.
    expect(sandbox.surfaces.height(x + 0.8, z)).toBeCloseTo(21.51, 3);
  }
  for (const [x, z, y] of [
    [-1611.5, -106.9, 261],
    [-1718.6, -214.1, 300],
  ] as const) {
    // Probe inside each little crown. A residual cylinder would be metres
    // away at this elevation and a lowered cap would miss this ray.
    expect(sandbox.surfaces.height(x + 0.37, z + 0.6)).toBeCloseTo(y, 2);
  }
  for (const {
    id,
    lot: [x, z],
    floors,
  } of coastalRows) {
    expect(sandbox.surfaces.height(x, z), "tiled roof " + id).toBeGreaterThan(floors * 3);
  }
  const wing = yanwu.point(12, 52.45);
  const crest = sandbox.surfaces.height(centre.x, centre.z)!;
  expect(crest).toBeGreaterThan(sandbox.surfaces.height(wing.x, wing.z)! + 0.8);
  const shared = sandbox.surfaces.height(642, 188)!;
  expect(shared).toBeGreaterThan(20);
  for (const x of [632, 653, 661, 663, 670, 681])
    expect(sandbox.surfaces.height(x, 188)).toBeCloseTo(shared, 3);
  for (const [x, z] of rebuilt)
    expect(sandbox.surfaces.height(x, z)).toBeCloseTo(7 * 3.22 + 0.27, 2);
  for (const [x, z] of [...residencePlan, ...staffPlan]) {
    expect(sandbox.surfaces.height(x, z), "sandbox roof " + [x, z]).toBeGreaterThan(15);
  }
}, 15000);
