import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import survey from "../../../data/survey/terrain/buildings.json" with { type: "json" };
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus, cube } from "../src/pages/home/campus";
import { map, type Outline } from "../src/pages/home/geography";
import { terrainHeight, tunnelFloor, tunnelZ } from "../src/pages/home/relief";
import { rows, schools } from "../src/pages/home/public-places";
import { shoppingRow } from "../src/pages/home/furong-shops";
import { teachingHall } from "../src/pages/home/teaching-halls";
import { span } from "../src/pages/home/geography";
import { Game } from "../src/pages/home/game";
import { terraceHouse } from "../src/pages/home/terrace-house";
import { twinPortal } from "../src/pages/home/apartment-portal";
import { apartmentHall } from "../src/pages/home/east-plan";
import { portalBuilding } from "../src/pages/home/passages";

// Independent dense samples on the exported footprints. Neither the reference
// centre height nor the generator's grid-intersection algorithm is used here.
function clearance(ring: Outline, bottom: number) {
  let worst = -Infinity;
  let a = ring.at(-1)!;
  for (const b of ring) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.19));
    for (let i = 0; i < n; i++)
      worst = Math.max(
        worst,
        bottom - (terrainHeight(a[0] + (dx * i) / n, a[1] + (dz * i) / n) - 0.034),
      );
    a = b;
  }
  return worst;
}

function corners(matrix: T.Matrix4, bounds: T.Box3): Outline {
  const { min, max } = bounds;
  const point = new T.Vector3();
  return [
    [min.x, min.z],
    [max.x, min.z],
    [max.x, max.z],
    [min.x, max.z],
  ].map(([u, v]) => {
    point.set(u!, min.y, v!).applyMatrix4(matrix);
    return [point.x, point.z];
  });
}

test("all footprint shells and every scheduled footing meet the grass without moving the roof", async () => {
  const file = new URL("../public/assets/siming.glb", import.meta.url);
  const { scene } = await new GLTFLoader().parseAsync(await Bun.file(file).arrayBuffer(), "");
  const meshes: T.InstancedMesh[] = [];
  scene.traverse((m) => {
    if (m instanceof T.InstancedMesh) meshes.push(m);
  });
  const original = meshes.map((m) => m.instanceMatrix.array.slice());
  gradeBuildings(scene);
  const rings = new Map(map.buildings.map(([id, , p]) => ["OSM " + id, p]));
  const pose = new T.Matrix4();
  let adjusted = 0,
    shells = 0,
    worst = -Infinity,
    topError = 0;
  for (const [g, m] of meshes.entries()) {
    const ring = rings.get(m.userData.kind);
    const runs = survey.shifts[g]!;
    const bases = (survey.bases as Record<number, number[]>)[g] ?? [];
    const changed = new Set<number>();
    for (let k = 0; k < bases.length; k += 3) {
      const first = bases[k]!,
        last = first + bases[k + 1]!;
      for (let i = first; i < last; i++) changed.add(i);
    }
    if (!ring && changed.size === 0) continue;
    m.geometry.computeBoundingBox();
    const bounds = m.geometry.boundingBox!;
    let from = 0,
      to = 0;
    for (let k = 0; k < runs.length; k += 2) {
      const end = from + runs[k]!,
        mm = runs[k + 1];
      if (mm == null) {
        from = end;
        continue;
      }
      for (; from < end; from++, to++) {
        if (!ring && !changed.has(to)) continue;
        if (ring) shells++;
        if (changed.has(to)) adjusted++;
        m.getMatrixAt(to, pose);
        const before = original[g]!,
          pos = from * 16;
        const top = before[pos + 13]! + mm / 1000 + before[pos + 5]! * bounds.max.y;
        const e = pose.elements;
        topError = Math.max(topError, Math.abs(e[13] + e[5] * bounds.max.y - top));
        const gap = clearance(ring ?? corners(pose, bounds), e[13] + e[5] * bounds.min.y);
        if (gap > 0.001)
          throw Error(
            "Daylight under " + g + "/" + to + " (" + m.userData.kind + ") " + gap + " m",
          );
        worst = Math.max(worst, gap);
      }
    }
    expect(to).toBe(m.count);
  }
  // The independent Blender membership diff for five cut shells and Haiyun
  // retires these old full-height supports. Measure the new slabs below.
  const beforeHousing = 11106 - (55 + 50 + 38 + 36 + 32 + 3);
  // Comparing original GLB group and instance IDs, the new layout retires
  // 127 supports and adds 211. The second dining hall still needs its three
  // supports at the edge of its uphill landing (group 272, 944–946).
  // The one-piece terrace replaces 12 E01 supports and two W01 bases.
  // The refitted lane retires 226/1648 and adds four 0.1–0.2 m plinths
  // in group 231 (3838, 3928, 5509 and 5544). Check their ground contact
  // and roof levels with the other retained instances above.
  const lane = 4 - 1;
  // The latest terrain fit seats seven more blocks and a post at OSM
  // 560033621. Assert the actual supports as well as their total count.
  const supports = [
    [236, [457, 541, 542, 544, 545, 548, 549]],
    [395, [14]],
  ] as const;
  let additional = 0;
  for (const [group, indices] of supports) {
    const bases = survey.bases[group];
    for (const index of indices) {
      const run = bases.findIndex(
        (start, i) => i % 3 === 0 && start <= index && index < start + bases[i + 1]!,
      );
      expect(run).toBeGreaterThanOrEqual(0);
      expect(bases[run + 2]).toBe(index === 542 ? 3 : 2);
      additional++;
    }
  }
  // Retired footings of OSM 154987228 in the original unfiltered model,
  // counted by source group. The new two-wing foundation is checked separately.
  const ziqinFootings = 8 + 6 + 4 + 7; // 233, 345, 392, 654
  // Retire only the fifteen original supports in group 381 and the single
  // block in group 646. A curved public stand replaces the former window wall.
  expect(survey.redrawn["381"]).toEqual([20, 15]);
  expect(survey.redrawn["646"]).toEqual([0, 1]);
  const originalStand = 15 + 1;
  // In the old gate model, only the glazing bars (238) and the lower
  // blocks (693) had extended bases. Keep the rest of the group pinned.
  const oldGateSupports = 16 + 6;
  const oldHaibinSupports = 243; // 28 stepped blocks, indexed by the original room groups
  const oldMuseumSupports = 2; // the two relocated palm trunks in group 380
  expect(survey.shifts[693]).toEqual([6, null]);
  // Original GLB groups 273 (151, 152, 156, 172, 173, 177, 178),
  // 357 (0, 1) and 685 (3–6). Check the replacement piers below.
  const oldGatehouseSupports = 7 + 2 + 4;
  // Original Furong supports by source group 232/233/237 and 653–655,
  // after applying the historic grading omissions. Check the four new
  // galleries against actual ground samples in furong-houses.test.ts.
  const furongSupports = 82 + 54 + 42 + 7 + 4 + 4;
  // Only the bottom disks of the two towers had 20 cm extensions,
  // group 483 instances 0 and 132. Verify their new continuous bases.
  const legacyDisks = 2;
  expect(survey.redrawn["483"]).toEqual([0, 254]);
  expect("483" in survey.bases).toBe(false);
  // The school now supplies its own foundations. Supports removed with
  // the former GLB in groups 248, 252, 282, 350, 358, 663, 665 and 691.
  const artSupports = 30 + 176 + 34 + 16 + 3 + 2 + 45 + 37;
  expect(survey.redrawn["282"]).toEqual([0, 573]);
  expect(survey.redrawn["665"]).toEqual([0, 89]);
  expect(survey.redrawn["691"]).toEqual([0, 38]);
  // The pagodas replace one east shell and its 31 extended bases in
  // original groups 8, 226 and 385, plus the west plinth in group 485.
  // Both replacement plinths are checked against terrain in temple-pagodas.test.ts.
  const pagodaFootings = 1 + 26 + 4 + 1;
  const eastPagodaShell = 1;
  expect(survey.redrawn["8"]).toEqual([0, 1]);
  expect("8" in survey.bases).toBe(false);
  expect(adjusted).toBe(
    beforeHousing -
      127 +
      211 -
      12 -
      2 +
      lane +
      additional -
      ziqinFootings -
      originalStand -
      oldGateSupports -
      oldMuseumSupports -
      oldHaibinSupports -
      oldGatehouseSupports -
      furongSupports -
      legacyDisks -
      artSupports -
      pagodaFootings,
  );
  expect(shells + rows.length + schools.length).toBe(204 - eastPagodaShell);
  expect(topError).toBeLessThan(0.00005);
  expect(worst).toBeLessThan(0);
});

test("an offset rotated foundation follows the slope, not its parent's centre height", () => {
  const c = new Campus(new T.Scene(), new Game());
  c.place(-895, -453, 0.4);
  c.base = terrainHeight(-895, -453);
  c.support(5, 4, -2, 53, 8, 22, "#ddd", 0.65);
  const m = c.bins.get(cube)![0]!.matrix;
  cube.computeBoundingBox();
  const e = m.elements,
    p = c.project(5, -2);
  expect(e[12]).toBeCloseTo(p.x, 6);
  expect(e[14]).toBeCloseTo(p.z, 6);
  expect(e[13] + e[5] / 2).toBeCloseTo(c.base + 8, 6);
  expect(clearance(corners(m, cube.boundingBox!), e[13] - e[5] / 2)).toBeLessThan(0);
});

test("Furong's west building rests on the north cut without closing the vault", () => {
  const c = new Campus(new T.Scene(), new Game());
  portalBuilding(c);
  cube.computeBoundingBox();
  const parts = c.bins.get(cube)!;
  const bounds = cube.boundingBox!;
  const frame = new T.Matrix4()
    .makeRotationY(0.195)
    .setPosition(-189.15, tunnelFloor + 6.55, -121.95);
  const foundations = new Set<T.Matrix4>();
  // Footing transforms at 6d3490c20, in the overbuild's local frame.
  for (const [y, z, height, depth] of [
    [-3.35, -3.875, 6.74, 5.5],
    [-0.615, 2.75, 1.27, 7.75],
  ] as const) {
    const expected = frame
      .clone()
      .multiply(new T.Matrix4().makeTranslation(0, y, z))
      .scale(new T.Vector3(14.92, height, depth));
    const matches = parts.filter(({ matrix }) =>
      matrix.elements.every((value, i) => Math.abs(value - expected.elements[i]!) < 0.000001),
    );
    expect(matches).toHaveLength(1);
    const { matrix } = matches[0]!;
    foundations.add(matrix);
    const ring = corners(matrix, bounds);
    const e = matrix.elements;
    const bottom = e[13] - e[5] / 2;
    expect(e[13] + e[5] / 2).toBeGreaterThanOrEqual(tunnelFloor + 6.55);
    expect(clearance(ring, bottom)).toBeLessThan(0);
    // The opening is straight, so its signed distance is affine on each face.
    if (bottom < tunnelFloor + 5.2)
      for (const [x, z] of ring) expect(tunnelZ(x) - z).toBeGreaterThan(4.1);
  }
  const details = parts.filter(({ matrix }) => !foundations.has(matrix));
  expect(details.length).toBeGreaterThan(0);
  for (const { matrix } of details) {
    if (new T.Box3().copy(bounds).applyMatrix4(matrix).min.y >= tunnelFloor + 5.2) continue;
    const offsets = [bounds.min.y, bounds.max.y].flatMap((y) =>
      corners(matrix, new T.Box3(bounds.min.clone().setY(y), bounds.max)).map(
        ([x, z]) => tunnelZ(x) - z,
      ),
    );
    expect(Math.min(...offsets) > 4.1 || Math.max(...offsets) < -4.1).toBe(true);
  }
  for (let x = -200; x <= -180; x += 0.5) {
    for (const offset of [-3, 0, 3]) expect(c.game.solid(x, tunnelZ(x) + offset, 0.34)).toBe(false);
  }
});

test("all five cut shells rest on continuous plinths with their original roof heights", () => {
  expect([...rows, ...schools].map((s) => s.lot).sort((a, b) => a - b)).toEqual([
    154987220, 154987222, 154987226, 156122773, 1345636219,
  ]);
  cube.computeBoundingBox();
  for (const site of [...rows, ...schools]) {
    const [, h, ring] = map.buildings.find(([id]) => id === site.lot)!;
    const { x, z } = span(ring),
      base = terrainHeight(x, z);
    const c = new Campus(new T.Scene(), new Game());
    if ("shops" in site) shoppingRow(c, site, base, h);
    else teachingHall(c, site, base, h);
    // Narrow trims, raised floors and ceiling lights cannot stand in
    // for a load-bearing shell. Inspect the actual instance matrices.
    const boxes = [...c.bins]
      .filter(([shape]) => shape instanceof T.BoxGeometry)
      .flatMap(([, items]) => items);
    const body = boxes.filter(({ matrix }) => {
      const size = new T.Vector3().setFromMatrixScale(matrix);
      const top = matrix.elements[13] + size.y / 2;
      return (
        Math.abs(size.x - site.width) < 0.01 &&
        size.z > 10 &&
        size.y > 1 &&
        (Math.abs(top - site.floor) < 0.01 || Math.abs(top - base - h) < 0.01)
      );
    });
    expect(body).toHaveLength(2);
    for (const { matrix } of body) {
      const e = matrix.elements,
        bottom = e[13] - e[5] / 2,
        top = e[13] + e[5] / 2;
      if (bottom > site.floor) {
        expect(top).toBeCloseTo(base + h, 5);
        expect(bottom - site.floor).toBeGreaterThan(3.1);
      } else {
        expect(top).toBeCloseTo(site.floor, 5);
        expect(clearance(corners(matrix, cube.boundingBox!), bottom)).toBeLessThan(0);
      }
    }
  }
});

test("East 25 has one grounded plinth and three stair roofs on the shared slab", () => {
  const c = new Campus(new T.Scene(), new Game(), true);
  terraceHouse(c, terrainHeight);
  cube.computeBoundingBox();
  const parts = c.bins.get(cube)!;
  const bases = parts.filter(
    ({ matrix }) => matrix.elements[0]! > 57 && matrix.elements[5]! > 1 && matrix.elements[5]! < 10,
  );
  expect(bases).toHaveLength(1);
  const plinth = bases[0]!.matrix;
  const e = plinth.elements;
  expect(clearance(corners(plinth, cube.boundingBox!), e[13] - e[5] / 2)).toBeLessThan(0);
  const roofs = parts.filter(
    ({ matrix, rooftop }) => rooftop && matrix.elements[0]! > 3.9 && matrix.elements[0]! < 4.1,
  );
  expect(roofs).toHaveLength(3);
  const [west, mid, east] = roofs.map(({ matrix }) => matrix.elements);
  expect(mid![12] - west![12]).toBeCloseTo(19.4, 1);
  expect(east![12] - mid![12]).toBeCloseTo(19.4, 1);
  expect(east![13]).toBe(west![13]);
});

test("Haiyun gatehouse returns, piers, corner columns and round stairs extend to the slope", () => {
  const c = new Campus(new T.Scene(), new Game(), true);
  twinPortal(c, terrainHeight);
  const ground = terrainHeight(apartmentHall.x, apartmentHall.z);
  let checked = 0;
  for (const [geometry, items] of c.bins) {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    for (const { matrix } of items) {
      const e = matrix.elements;
      if (e[5]! < 3.9 || e[13]! + e[5]! * box.min.y > ground + 0.005) continue;
      const gap = clearance(corners(matrix, box), e[13]! + e[5]! * box.min.y);
      expect(gap, [e[12], e[14]].join("/")).toBeLessThan(0);
      checked++;
    }
  }
  expect(checked).toBe(20);
});
