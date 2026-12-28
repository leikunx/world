import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { edition, landscapeRevision, originalPlan, revisedGround } from "../src/edition";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import { allowed, footstep, initial, landOrFly, readSave, surface } from "../src/navigation";
import {
  deckHalf,
  galleryLevel,
  hallLevel,
  hallX,
  northFace,
  northLanding,
  northLobby,
  northRamp,
  northStairs,
  returnLength,
} from "../src/shuren-plan";
import { shurenCanopy, shurenDeck } from "../src/shuren-shell";
import { furnishShuren, tablets } from "../src/sizhen";
import { trails, trailTrip } from "../src/trails";

const finishes = [
  "plain",
  "brick",
  "clear",
  "glass",
  "stone",
  "roof",
  "lantern",
  "bronze",
  "lacquer",
  "leaves",
  "shadow",
  "paving",
];
const materials = Object.fromEntries(finishes.map((name, i) => [name, { id: -1 - i, name }]));
const library = { materials } as unknown as Library;
const cube = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

if (!edition) {
  test("the current three plaques and door remain aligned above the low landing", () => {
    const b = new Builder(library, false);
    shurenCanopy(b);
    const plaques = [...b.items.values()].flatMap(({ matrices }) =>
      matrices.filter(
        ({ elements: m }) => m[13]! > northLobby.head && m[14] === northLobby.face - 0.361,
      ),
    );
    expect(plaques).toHaveLength(3);
    const [left, title, right] = plaques.map(({ elements: m }) => m[12]!);
    expect(left).toBeGreaterThan(hallX);
    expect(right).toBeLessThan(hallX);
    expect(left! - title!).toBeCloseTo(title! - right!, 8);
    expect(title).toBeCloseTo(revisedGround ? 109.1 : hallX, 8);
    expect(surface(hallX, northLobby.glazing)).toBeCloseTo(hallLevel);
    expect(allowed(hallX, northLobby.glazing)).toBeTrue();
    expect(allowed(hallX + northLobby.sideLight, northLobby.glazing)).toBeFalse();
  });

  test.each([false, true])("stair, apron and ramp meshes match both foot profiles (%s)", (low) => {
    const b = new Builder(library, low);
    shurenDeck(b);
    const blocks = [...b.items.values()]
      .filter(({ shape, mat }) => shape === "block" && mat.name === "stone")
      .flatMap(({ matrices }) =>
        matrices.map((matrix) => ({
          matrix,
          inverse: matrix.clone().invert(),
          box: cube.clone().applyMatrix4(matrix),
        })),
      );
    const { west, east, apron, front, base } = northLanding;
    const treads = blocks
      .filter(
        ({ box }) =>
          Math.abs(box.min.x - west) < 1e-8 &&
          Math.abs(box.max.x - east) < 1e-8 &&
          box.min.z >= front - 1e-8 &&
          box.max.z <= northFace + 1e-8,
      )
      .sort((a, c) => a.box.min.z - c.box.min.z);
    expect(treads).toHaveLength(3);
    expect(hallLevel).toBeCloseTo(0.585);
    expect(west).toBeLessThan(northLobby.west);
    expect(east).toBeGreaterThan(hallX + northLobby.halfBay);
    for (const [i, { box }] of treads.entries()) {
      expect(box.min.z).toBeCloseTo(northStairs[i]!.edge, 8);
      expect(box.max.z).toBeCloseTo(northStairs[i + 1]?.edge ?? northFace, 8);
      expect(box.max.y).toBeCloseTo(base + (i + 1) * 0.145, 8);
      expect(surface(hallX, (box.min.z + box.max.z) / 2)).toBeCloseTo(box.max.y, 8);
    }
    const approach = blocks.find(({ box }) => Math.abs(box.min.z - apron) < 1e-8);
    expect(approach?.box.max.y).toBeCloseTo(base);
    expect(surface(hallX, (apron + front) / 2)).toBeCloseTo(base);

    const ramps = blocks.filter(({ matrix }) => Math.abs(matrix.elements[1]!) > 0.1);
    expect(ramps).toHaveLength(3);
    for (const { matrix, inverse } of ramps) {
      for (const u of [-0.49, -0.2, 0, 0.23, 0.49]) {
        const point = new Vector3(u, 0.5, 0).applyMatrix4(matrix);
        expect(surface(point.x, point.z)).toBeCloseTo(point.y, 8);
        expect(
          cube.containsPoint(
            new Vector3(point.x, surface(point.x, point.z) - 0.025, point.z).applyMatrix4(inverse),
          ),
        ).toBeTrue();
      }
    }
  });

  test("the west slope reaches the door landing and keeps a grounded path both ways", () => {
    const z = -1.87;
    const from = northRamp.west - 0.2;
    const to = hallX;
    const n = Math.ceil((to - from) / 0.06);
    for (const reverse of [false, true]) {
      const start = reverse ? to : from;
      const end = reverse ? from : to;
      const state = { ...initial(), x: start, z };
      for (let i = 1; i <= n; i++) {
        const x = start + ((end - start) * i) / n;
        const before = surface(state.x, state.z);
        expect(footstep(state, x, z), x + " / " + z).toBeTrue();
        expect(Math.abs(surface(x, z) - before)).toBeLessThan(0.06);
      }
    }
    const middle = (northRamp.west + northRamp.east) / 2;
    for (const barrier of [northRamp.front, northRamp.back])
      expect(allowed(middle, barrier)).toBeFalse();
    const landed = { ...initial(), x: middle, z };
    expect(landOrFly(landed)).toBeTrue();
    expect(landOrFly(landed)).toBeTrue();
    expect(landed.altitude).toBe(0);
    expect(landed.rise).toBe(0);
  });

  test("save migration keeps altitude, current floor clearance and the visitor's progress", () => {
    for (const { x, z, altitude } of [
      { x: 100, z: -2.28, altitude: 0 },
      { x: hallX, z: northLobby.glazing, altitude: 1.52 },
    ]) {
      const save = {
        ...initial(),
        x,
        z,
        altitude,
        v: 1,
        layout: 6,
        landscape: 8,
        flying: altitude > 0,
        dusk: true,
        visited: ["gate"],
      };
      expect(allowed(x, z, altitude)).toBeFalse();
      const state = readSave(JSON.stringify(save))!;
      expect(state).toMatchObject({ altitude, dusk: true, visited: ["gate"] });
      expect(Math.hypot(state.x - x, state.z - z)).toBeLessThan(0.6);
      expect(allowed(state.x, state.z, altitude)).toBeTrue();
      expect(readSave(JSON.stringify({ ...save, landscape: landscapeRevision }))).toBeUndefined();
    }
    expect(surface(hallX - deckHalf, 11.4)).toBeCloseTo(hallLevel);
    expect(surface(hallX - deckHalf - returnLength, 11.4)).toBeCloseTo(galleryLevel);
  });
} else {
  test("comparison editions retain their own floors and the old north and west steps", () => {
    expect(northStairs).toHaveLength(8);
    if (originalPlan) {
      expect(surface(hallX, northFace)).toBeCloseTo(0.35);
      return;
    }
    expect(hallLevel).toBeCloseTo(1.423);
    for (const { edge, top } of northStairs) expect(surface(hallX, edge + 0.01)).toBeCloseTo(top);
    const westHeights = Array.from({ length: 8 }, (_, i) =>
      surface(hallX - deckHalf - (i - 0.5) * 0.34, 11.4),
    );
    expect(new Set(westHeights).size).toBe(8);
  });
}

test("R12 runs every waypoint in both directions and leaves the reader usable", () => {
  const b = new Builder(library, false);
  const read = furnishShuren(b, tablets);
  const waypoints = trails.find(({ id }) => id === "R12")!.path;
  for (const reverse of [false, true]) {
    const { start, dest } = trailTrip("R12", reverse)!;
    const state = initial(start);
    const reached = new Set([state.x + "," + state.z]);
    const guide = guided(state, dest, () => {})!;
    let finished = false;
    for (let frame = 0; frame < 3600 && !finished; frame++) {
      const before = surface(state.x, state.z);
      finished = !guide.frame(1 / 60);
      expect(Math.abs(surface(state.x, state.z) - before)).toBeLessThan(0.24);
      reached.add(state.x + "," + state.z);
    }
    expect(finished).toBeTrue();
    expect([state.x, state.z, state.rise]).toEqual([dest.x, dest.z, 0]);
    expect(waypoints.every(([x, z]) => reached.has(x + "," + z))).toBeTrue();
  }
  expect(read(hallX, 7.6)).toBeTrue();
  expect(read(hallX, -5.7)).toBeFalse();
});
