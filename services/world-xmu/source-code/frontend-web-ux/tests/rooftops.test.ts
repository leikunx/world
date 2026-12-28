import { drawTemplePagodas, templePagodaOutlines } from "../src/pages/home/temple-pagodas";
import { drawSails } from "../src/pages/home/sail-profile";
import { furongHouses } from "../src/pages/home/furong-plan";
import { furongHouse } from "../src/pages/home/furong-houses";
import {
  haiyunPortal,
  canopyHeight,
  canopyPitch,
  canopyStation,
} from "../src/pages/home/furong-portal";
import { baichengWings } from "../src/pages/home/gate-courts";
import { yanwu } from "../src/pages/home/track-plan";
import { fieldStand } from "../src/pages/home/field-stand";
import { rows, schools } from "../src/pages/home/public-places";
import { shoppingRow } from "../src/pages/home/furong-shops";
import { teachingHall } from "../src/pages/home/teaching-halls";
import { artCentre } from "../src/pages/home/academic";
import { artsBuildings } from "../src/pages/home/arts";
import { gradeBuildings } from "../src/pages/home/building-grades";
import { Campus } from "../src/pages/home/campus";
import { ziqin } from "../src/pages/home/ziqin";
import { southHall } from "../src/pages/home/jiannan";
import { fieldLevel } from "../src/pages/home/heightmap";
import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isSaveData } from "../../backend-service/save";
import { Game, distance } from "../src/pages/home/game";
import { inside, map, span } from "../src/pages/home/geography";
import { terrainHeight, tunnelFloor, tunnelYaw, tunnelZ } from "../src/pages/home/relief";
import { coastalRows } from "../src/pages/home/coastal-row-plan";
import { coastalRow } from "../src/pages/home/coastal-rows";
import { terraceHouse } from "../src/pages/home/terrace-house";
import { twinPortal } from "../src/pages/home/apartment-portal";
import { apartmentHall } from "../src/pages/home/east-plan";
import { roofMap } from "../src/pages/home/blender-buildings";

function advance(g: Game, frames: number, forward = 0) {
  for (let i = 0; i < frames; i++) g.tick(1 / 60, 0, forward, true, false);
}

function airborne(g: Game, x: number, z: number, y: number) {
  g.reset();
  g.restore({ ...g.snapshot(), player: { x, z, yaw: 0 }, view: 0, flightY: y });
}

test("parachutes land and relaunch on every modeled building footprint in the real campus GLB", async () => {
  const file = Bun.file(new URL("../public/assets/siming.glb", import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(await file.arrayBuffer(), "");
  const roofs = roofMap();
  const count = gradeBuildings(scene);
  // The west gable now replaces 516 original GLB parts. Include its
  // actual roof batches in both the inventory and the landing checks.
  const centre = new Campus(new T.Scene(), new Game());
  const outline = map.buildings.find(([id]) => id === 154987231)![2];
  const box = span(outline);
  centre.base = terrainHeight(box.x, box.z);
  centre.lot = "OSM 154987231";
  centre.sign = () => {};
  artCentre(centre);
  // The terrain-dependent Jiannan entrance and stands share the new stair mesh.
  const hall = new Campus(new T.Scene(), new Game());
  hall.base = fieldLevel;
  hall.lot = "OSM 560033573";
  hall.sign = () => {};
  southHall(hall);
  const centreWing = new Campus(new T.Scene(), new Game());
  centreWing.lot = "OSM 154987228";
  ziqin(centreWing);
  const material = new T.MeshBasicMaterial();
  let replacements = 0;
  const restored = new Campus(new T.Scene(), new Game());
  for (const site of [...rows, ...schools]) {
    const [, h, p] = map.buildings.find(([id]) => id === site.lot)!;
    const { x, z } = span(p),
      base = terrainHeight(x, z);
    if ("shops" in site) shoppingRow(restored, site, base, h);
    else teachingHall(restored, site, base, h);
    expect(restored.rooftop).toBe(false);
  }
  const east25 = new Campus(new T.Scene(), new Game());
  terraceHouse(east25, terrainHeight);
  expect([...east25.bins.values()].flat().filter((item) => item.rooftop)).toHaveLength(15);
  const ribbon = new Campus(new T.Scene(), new Game());
  for (const row of coastalRows) coastalRow(ribbon, terrainHeight, row);
  const grandstand = new Campus(new T.Scene(), new Game());
  grandstand.place(yanwu.x, yanwu.z, -yanwu.angle);
  grandstand.base = terrainHeight(yanwu.x, yanwu.z);
  fieldStand(grandstand);
  const seaGate = new Campus(new T.Scene(), new Game());
  seaGate.place(-283.3, 155, 0.113);
  baichengWings(seaGate);
  const eastPortal = new Campus(new T.Scene(), new Game());
  eastPortal.base = tunnelFloor;
  eastPortal.place(805.4, tunnelZ(805.4), tunnelYaw + Math.PI / 2);
  haiyunPortal(eastPortal);
  expect(eastPortal.rooftop).toBeFalse();
  expect([...eastPortal.bins.values()].flat().filter((item) => item.rooftop)).toHaveLength(3);
  const gatehouse = new Campus(new T.Scene(), new Game());
  twinPortal(gatehouse, terrainHeight);
  // Central slab, two roofs, four balcony slabs and two caps.
  expect([...gatehouse.bins.values()].flat().filter((p) => p.rooftop)).toHaveLength(9);
  const waterside = new Campus(new T.Scene(), new Game());
  furongHouses.forEach(([x, z], i) => {
    waterside.base = terrainHeight(x, z);
    furongHouse(waterside, i + 1);
    expect(waterside.rooftop).toBeFalse();
  });
  // Three pavilions per block and 3, 3, 2, 1 lower segments per side.
  expect([...waterside.bins.values()].flat().filter((p) => p.rooftop)).toHaveLength(30);
  // Each tower now has a closed, tapered shell. Only the glass can
  // support the pilot. Index both actual surfaces alongside the GLB.
  const twinTowers = new Campus(new T.Scene(), new Game());
  drawSails(twinTowers, terrainHeight);
  expect([...twinTowers.bins.values()].flat().filter((p) => p.rooftop)).toHaveLength(2);
  const pagodas = new Campus(new T.Scene(), new Game());
  drawTemplePagodas(pagodas, terrainHeight);
  expect(pagodas.rooftop).toBeFalse();
  expect([...pagodas.bins.values()].flat().filter((item) => item.rooftop)).toHaveLength(18);
  const arts = new Campus(new T.Scene(), new Game());
  arts.sign = () => {};
  artsBuildings(arts);
  // Includes the A stair tower and both vent lids on the performance wing.
  expect([...arts.bins.values()].flat().filter((item) => item.rooftop)).toHaveLength(29);
  for (const source of [
    arts,
    pagodas,
    twinTowers,
    waterside,
    gatehouse,
    centre,
    hall,
    restored,
    east25,
    ribbon,
    centreWing,
    grandstand,
    seaGate,
    eastPortal,
  ]) {
    for (const [geometry, items] of source.bins) {
      const selected = items.filter((item) => item.rooftop);
      if (!selected.length) continue;
      const mesh = new T.InstancedMesh(geometry, material, selected.length);
      selected.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
      if (source === centre) replacements += selected.length;
      roofs.index(mesh);
    }
  }
  // Five public ground floors replace 1,848 kit parts. The survey still
  // supplies the roofs. Pin the actual inventory, including both teaching
  // wings, so a missing instance cannot pass under a tolerance threshold.
  expect([...restored.bins.values()].flat().filter((item) => item.rooftop)).toHaveLength(8);
  // Four eight-storey wings give way to the seven-storey courts of 16
  // and 17. Twenty of their 1,991 pieces were already omitted by the grade.
  const oldWings = 518 + 491 * 3 - 20;
  // The E01 and W01 halves of East 25 are superseded by one runtime roof.
  const terraceHalves = 609 + 204;
  // Membership diff of the 28 complete N, A, E and YW blocks. Include
  // replacement roof surfaces in both landing and relaunch tests.
  const formerHaibin = 13424;
  for (const {
    lot: [x, z],
  } of coastalRows) {
    expect(roofs.surfaces.height(x, z)).toBeGreaterThan(terrainHeight(x, z) + 13);
  }
  // All 303 old Ziqin parts belong to the superseded south-facing block.
  // Check its new oblique entrance canopy before testing every surveyed lot.
  const oldZiqin = 303;
  const oldStand = 32; // box, disk and fifteen pairs of supports and windows
  // Six rumble strips, six pairs of stubs and caps, two posts and two
  // roof halves are replaced in the game. Check all three new pitches.
  const oldTunnelParts = 6 + 6 * 2 + 2 + 2;
  for (const [x, z, y] of [
    [0.57 - 1.96, canopyStation, canopyHeight + 0.0305 / Math.cos(canopyPitch)],
    [0.57 + 1.96, canopyStation, canopyHeight + 0.0305 / Math.cos(canopyPitch)],
    [-4.48, 6, 2.24 + 0.053 / Math.cos(0.15)],
  ] as const) {
    const p = eastPortal.project(x, z);
    expect(roofs.surfaces.height(p.x, p.z)).toBeCloseTo(tunnelFloor + y, 3);
  }
  const oldMuseumTrunks = 2; // group 380, instances 86 and 89
  const oldGateDetails = 14 + 6 + 14 + 16 + 6 + 8; // Baicheng wings, glazing, Qunxian trees and trim
  const oldNorthGateStripes = 10; // Haiyun North forecourt paint now follows grade
  for (const side of [-1, 1]) {
    const roof = seaGate.project(side * 13.74, 0);
    const balcony = seaGate.project(side * 8.96, 0);
    const base = terrainHeight(seaGate.ox, seaGate.oz);
    expect(roofs.surfaces.height(roof.x, roof.z)).toBeCloseTo(base + 9.66, 3);
    expect(roofs.surfaces.height(balcony.x, balcony.z)).toBeCloseTo(base + 4.48, 3);
  }
  const crest = yanwu.point(0, 52.45);
  expect(roofs.surfaces.height(crest.x, crest.z)).toBeGreaterThan(grandstand.base + 6);
  expect(roofs.surfaces.height(-479, -139)).toBeGreaterThan(25);
  // 73 parts are superseded. Group 273, instance 194 is the large
  // entrance apron which the old grading already omitted.
  const oldGatehouse = 44 - 1 + 2 + 5 + 3 + 19;
  // In the original master each of 66 courses has a disk, a band
  // and an upright. split-campus.test.ts checks membership by group.
  const oldTowerParts = 2 * 66 * 3;
  // The arts rebuild replaces 2,750 survey parts. Six at the SE corner
  // were already omitted by the old terrain grading.
  const oldArts = 2750 - 6;
  // East OSM 1520559235 lost 23 parts to the original grade. West
  // 1520559236 retained all 52. The sandbox checks all 345 raw parts.
  const oldPagodas = 293 - 23 + 52;
  expect(count).toBe(
    189819 -
      oldPagodas -
      oldArts -
      oldTowerParts -
      oldZiqin -
      oldStand -
      oldGateDetails -
      oldNorthGateStripes -
      oldMuseumTrunks -
      oldTunnelParts -
      (529 + 385 + 354 + 297 + 283 + 50) -
      oldWings -
      terraceHalves -
      formerHaibin -
      oldGatehouse -
      (1384 + 1478 + 1196 + 1195) -
      6 * (1 + 4),
  );
  expect(replacements).toBe(403);
  scene.traverse((node) => {
    if (node instanceof T.InstancedMesh) roofs.index(node);
  });
  const g = new Game();
  g.roofHeight = roofs.height;
  g.roofSurface = roofs.surfaces.height;
  // The nine eaves are landable. The finial is decorative.
  for (const { id, outline } of templePagodaOutlines) {
    const x = outline.reduce((sum, [u]) => sum + u, 0) / outline.length;
    const z = outline.reduce((sum, [, v]) => sum + v, 0) / outline.length;
    const base = Math.max(terrainHeight(x, z), ...outline.map(([u, v]) => terrainHeight(u, v)));
    const tip = base + 21.51;
    expect(g.roofSurface(x, z), "upper eaves " + id).toBeCloseTo(tip, 3);
    airborne(g, x, z, tip + 15);
    g.toggleFlight();
    advance(g, 600);
    expect(g.onRoof).toBeTrue();
    expect(g.height).toBeCloseTo(tip, 3);
    const saved = g.snapshot();
    expect(isSaveData(saved)).toBeTrue();
    g.restore(saved);
    expect(g.onRoof).toBeTrue();
    expect(g.height).toBeCloseTo(tip, 3);
    g.toggleFlight();
    advance(g, 180);
    expect(g.height).toBeGreaterThan(tip + 12);
  }
  // The highest part of each roof is offset toward the northwest.
  // A parachute must land on the crown, survive a reload and take off.
  // The flat foundation follows the terrain at the original lot centre.
  for (const [x, z, h, baseX, baseZ] of [
    [-1610, -105.6, 261, -1587.65, -87],
    [-1717.25, -213.55, 300, -1696.55, -204.55],
  ] as const) {
    expect(g.roofSurface(x, z, true)).toBeCloseTo(h + terrainHeight(baseX, baseZ), 3);
    const tip = g.roofSurface(x, z)!;
    airborne(g, x, z, tip + 15);
    g.toggleFlight();
    advance(g, 600);
    expect(g.onRoof).toBeTrue();
    expect(g.height).toBeCloseTo(tip, 3);
    const saved = g.snapshot();
    expect(isSaveData(saved)).toBeTrue();
    g.restore(saved);
    expect(g.onRoof).toBeTrue();
    expect(g.height).toBeCloseTo(tip, 3);
    g.toggleFlight();
    advance(g, 180);
    expect(g.height).toBeGreaterThan(tip + 12);
  }
  // Check both round caps and both sides of the new entry, including
  // the replacement rooftop batches submitted to the real flight grid.
  for (const [i, [x, z, yaw, width]] of furongHouses.entries()) {
    const base = terrainHeight(x, z);
    const offset = width / 2 - 5.5;
    for (const u of [-offset, 0, offset]) {
      const east = x + Math.cos(yaw) * u,
        south = z - Math.sin(yaw) * u;
      const h = g.roofSurface!(east, south);
      if (h === undefined) throw Error("Missing pavilion " + i + " " + u);
      expect(h).toBeGreaterThan(base + (i === 1 || i === 2 ? 18 : i === 3 ? 13 : 15));
      expect(h).toBeLessThan(base + 20);
      airborne(g, east, south, h + 14);
      g.toggleFlight();
      advance(g, 600);
      expect(g.onRoof).toBeTrue();
      expect(g.height).toBeCloseTo(h, 3);
      g.restore(g.snapshot());
      expect(g.onRoof).toBeTrue();
      g.toggleFlight();
      advance(g, 180);
      expect(g.height).toBeGreaterThan(h + 12);
    }
  }
  const gateBase = terrainHeight(apartmentHall.x, apartmentHall.z);
  for (const [u, v, h] of [
    [0, -7, 20.605],
    [-10.7, 0, 23.222],
    [10.7, 0, 23.222],
    [-16, -8, 16.375],
    [16, -8, 16.375],
  ] as const) {
    const p = gatehouse.project(u, v);
    expect(g.roofSurface(p.x, p.z)).toBeCloseTo(gateBase + h, 3);
    airborne(g, p.x, p.z, gateBase + h + 13);
    g.toggleFlight();
    advance(g, 600);
    expect(g.onRoof).toBe(true);
    expect(g.height).toBeCloseTo(gateBase + h, 3);
    g.restore(g.snapshot());
    expect(g.onRoof).toBe(true);
    g.toggleFlight();
    advance(g, 180);
    expect(g.height).toBeGreaterThan(gateBase + h + 12);
  }
  // Independent world coordinates on the two pitches. Flying above
  // the western stair must encounter the high end, not a flat GLB lid.
  const west = { x: -731.97, z: -157.25 };
  const east = { x: -676.7, z: -133.89 };
  const landing = roofs.surfaces.height(west.x, west.z, true)!;
  expect(landing).toBeGreaterThan(centre.base + 20);
  expect(landing).toBeGreaterThan(roofs.surfaces.height(east.x, east.z)! + 3);
  airborne(g, west.x, west.z, landing + 18);
  g.toggleFlight();
  advance(g, 600);
  expect(g.onRoof).toBe(true);
  expect(g.height).toBeCloseTo(landing, 3);
  g.restore(g.snapshot());
  expect(g.onRoof).toBe(true);
  expect(g.height).toBeCloseTo(landing, 3);
  g.toggleFlight();
  advance(g, 180);
  expect(g.height).toBeGreaterThan(landing + 12);

  const missing: number[] = [];
  for (const [id, , polygon] of map.buildings) {
    if (map.buildingUses[id] === "stadium") continue; // open basketball court
    const box = span(polygon);
    let reached = false;
    for (let k = 0; k < 100; k++) {
      const x = box.x + (((k % 10) - 5) * box.w) / 10;
      const z = box.z + ((Math.floor(k / 10) - 5) * box.d) / 10;
      if (!inside(polygon, x, z)) continue;
      const y = g.roofSurface(x, z);
      if (y === undefined || y < terrainHeight(x, z) + 2) continue;
      airborne(g, x, z, y + 18);
      g.toggleFlight();
      if (!g.approachingRoof) continue;
      advance(g, 36);
      expect(g.falling && !g.biking && g.canopy > 0).toBe(true);
      const saved = g.snapshot();
      expect(isSaveData(saved)).toBe(true);
      g.restore(saved);
      expect(g.approachingRoof).toBe(true);
      advance(g, 1300);
      expect(g.onRoof).toBe(true);
      expect(g.biking || g.boating || g.underground || g.flying).toBe(false);
      expect(g.height).toBeCloseTo(g.roofSurface(g.player.x, g.player.z)!, 4);
      const roof = g.snapshot();
      expect(isSaveData(roof)).toBe(true);
      g.restore(roof);
      expect(g.onRoof).toBe(true);
      expect(g.snapshot()).toEqual(roof);
      const start = g.height;
      g.toggleFlight();
      expect(g.height).toBe(start);
      advance(g, 180);
      expect(g.height).toBeGreaterThan(start + 12);
      expect(g.flying && !g.onRoof).toBe(true);
      reached = true;
      break;
    }
    if (!reached) missing.push(id);
  }
  expect(missing).toEqual([]);

  // Neither half of the old shell nor the gap between them may remain.
  const slab = g.roofSurface(642, 188)!;
  expect(slab).toBeGreaterThan(terrainHeight(642, 187) + 20);
  for (const x of [632, 642, 653, 661, 663, 670, 681]) {
    expect(g.roofSurface(x, 188)).toBeCloseTo(slab, 3);
  }
  airborne(g, 662, 188, slab + 12);
  g.toggleFlight();
  advance(g, 420);
  expect(g.onRoof).toBe(true);
  expect(g.height).toBeCloseTo(slab, 3);
  g.restore(g.snapshot());
  expect(g.onRoof).toBe(true);
  g.toggleFlight();
  expect(g.flying).toBe(true);

  // Song'en Tower has a mast rising through the centre of its upper terrace.
  const mast = { x: -757, z: -337 };
  const terrace = g.roofSurface(mast.x, mast.z)!;
  expect(terrace).toBeGreaterThan(80);
  expect(g.roofSurface(mast.x, mast.z, true)).toBeUndefined();
  airborne(g, mast.x, mast.z, terrace + 18);
  expect(g.overRoof).toBe(true);
  g.toggleFlight();
  advance(g, 420);
  expect(g.onRoof).toBe(true);
  expect(distance(g.player, mast)).toBeGreaterThan(0.8);
  expect(g.height).toBeCloseTo(terrace, 3);
  g.restore(g.snapshot());
  g.view = -Math.PI / 2;
  advance(g, 120, 1);
  expect(g.onRoof).toBe(true);
  expect(g.player.x).toBeGreaterThan(mast.x + 0.8);
}, 15000);

test("walk on pitched tiles, stop before the edge, and return to the street by map", () => {
  const g = new Game();
  g.roofSurface = (x, z) =>
    Math.abs(x + 800) < 5 && Math.abs(z + 310) < 4 ? 15 - 0.4 * (z + 310) : undefined;
  g.roofHeight = () => 21;
  airborne(g, -800, -310, 40);
  g.toggleBike();
  g.toggleFlight();
  expect(g.biking || g.boating).toBe(false);
  advance(g, 300);
  expect(g.onRoof).toBe(true);
  expect(g.height).toBe(15);
  expect(g.toggleBike()).toContain("屋顶");
  expect(g.canEnter || g.biking).toBe(false);
  const roof = g.snapshot();
  expect(roof.rooftop).toBe(true);
  for (const extra of [
    { driving: true },
    { boating: true },
    { biking: true },
    { onOverpass: true },
    { flightY: 40 },
    { rooftop: 999 },
  ])
    expect(isSaveData({ ...roof, ...extra })).toBe(false);
  advance(g, 120, 1);
  expect(g.height).toBeGreaterThan(16.3);
  expect(g.player.z).toBeGreaterThan(-314);
  const edge = { ...g.player };
  advance(g, 90, 1);
  expect(distance(edge, g.player)).toBe(0);
  expect(g.onRoof).toBe(true);
  g.toggleFlight();
  g.toggleFlight();
  expect(g.onRoof && !g.flying).toBe(true);
  expect(g.teleport({ x: -763.11, z: -518.05 })).toBe(true);
  expect(g.onRoof || g.flying).toBe(false);
  expect(g.snapshot().rooftop).toBeUndefined();
  g.roofSurface = () => undefined;
  g.roofHeight = () => 0;
  g.restore(roof);
  expect(g.onRoof).toBe(false);
  expect(g.height).toBe(terrainHeight(g.player.x, g.player.z));
});

test("an aborted approach releases the roof and a changed model cannot leave a floating pilot", () => {
  const g = new Game();
  g.roofSurface = () => 11;
  airborne(g, -800, -310, 33);
  g.toggleBike();
  g.toggleFlight();
  advance(g, 80);
  const glide = g.snapshot();
  expect(glide.rooftop && glide.resumeWing).toBe(true);
  g.toggleFlight();
  expect(g.biking && g.flying && !g.approachingRoof).toBe(true);
  expect(g.snapshot().rooftop).toBeUndefined();
  g.roofSurface = () => undefined;
  g.restore(glide);
  advance(g, 540);
  expect(g.onRoof || g.biking || g.flying).toBe(false);
  expect(g.height).toBe(terrainHeight(g.player.x, g.player.z));
});
