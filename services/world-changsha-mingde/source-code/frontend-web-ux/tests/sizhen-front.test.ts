import { expect, test } from "bun:test";
import { edition, landscapeRevision } from "../src/edition";
import { guided } from "../src/guided";
import { Builder, type Library } from "../src/kit";
import { airBase, allowed, cameraBlocked, initial, readSave, surface } from "../src/navigation";
import { hallLevel, hallX, northLobby } from "../src/shuren-plan";
import { shurenCanopy } from "../src/shuren-shell";
import { furnishShuren, tablets } from "../src/sizhen";
import { trails, trailTrip } from "../src/trails";

const finishes = [
  "plain",
  "brick",
  "glass",
  "stone",
  "roof",
  "lantern",
  "clear",
  "bronze",
  "lacquer",
  "leaves",
  "shadow",
  "paving",
];
const materials = Object.fromEntries(finishes.map((name, id) => [name, { id, name }]));
const library = { materials } as unknown as Library;

if (!edition) {
  for (const low of [true, false]) {
    test(
      "the current 四箴堂 entrance has three plaques and square glazing " +
        (low ? "mobile" : "desktop"),
      () => {
        const b = new Builder(library, low);
        shurenCanopy(b);
        const front = Array.from(b.items.values()).flatMap(({ mat, matrices, shape }) =>
          matrices.map(({ elements: m }) => ({
            shape,
            mat: mat.name,
            x: m[12]!,
            y: m[13]!,
            z: m[14]!,
            w: Math.abs(m[0]!),
            h: m[5]!,
          })),
        );
        const plaques = front.filter(
          ({ z, w, h }) => z < northLobby.face && w === 0.756 && h === 0.8,
        );
        expect(plaques.map(({ x }) => x)).toEqual([112.08, 110, 107.92]);
        expect(
          plaques.every(({ y }) => y > northLobby.head && y + 0.4 < northLobby.eave),
        ).toBeTrue();
        expect(
          front.some(
            ({ mat, y, z, w }) =>
              mat === "brick" && z === northLobby.face && y > northLobby.head && w > 20,
          ),
        ).toBeTrue();
        expect(front.some(({ shape, y }) => shape === "gable" && y < 7)).toBeTrue();
        expect(
          front.filter(
            ({ mat, x, z, h }) =>
              mat === "glass" && x > hallX + northLobby.halfBay && z < northLobby.face && h > 2.8,
          ),
        ).toHaveLength(3);
        const awards = front.filter(
          ({ x, z, w, h }) =>
            x > hallX + northLobby.halfBay && z < northLobby.face && w === 0.565 && h === 0.23,
        );
        expect(awards.length).toBeGreaterThan(24);
        expect(new Set(awards.map(({ y }) => y)).size).toBeGreaterThan(3);
        expect(
          front.filter(({ z, w }) => z === northLobby.glazing - 0.061 && w === 0.063),
        ).toHaveLength(11);
        expect(front.filter(({ mat }) => mat === "lantern")).toHaveLength(0);
      },
    );
  }

  test("the north vestibule keeps the walking lanes open and blocks flight through its glazing and roof", () => {
    for (const x of [106.3, 110, 113.7])
      for (const z of [-1.2, 0.01, 0.62, 0.94, 1.46, 1.95, 2.5])
        expect(allowed(x, z), x + " / " + z).toBeTrue();
    expect(allowed(hallX, northLobby.glazing, 1.52)).toBeTrue();
    expect(allowed(hallX, northLobby.glazing, 2)).toBeFalse();
    expect(cameraBlocked(hallX, 4.12, northLobby.glazing)).toBeTrue();
    expect(allowed(120.13, northLobby.face, 2)).toBeFalse();
    expect(allowed(120.13, northLobby.face, 5)).toBeFalse();
    expect(allowed(120.13, northLobby.face, northLobby.ridge - airBase + 0.12)).toBeTrue();
  });

  test("R12 reaches every frozen waypoint in both directions and leaves the S18 reading position available", () => {
    const b = new Builder(library, false);
    const byTablets = furnishShuren(b, tablets);
    const path = trails.find(({ id }) => id === "R12")!.path;
    for (const reverse of [false, true]) {
      const { start, dest } = trailTrip("R12", reverse)!;
      const state = initial(start);
      const reached = new Set([state.x + "," + state.z]);
      const guide = guided(state, dest, () => {})!;
      let reading = false;
      let finished = false;
      for (let frame = 0; frame < 3600; frame++) {
        finished = !guide.frame(1 / 60);
        reached.add(state.x + "," + state.z);
        if (!reading && state.x === 110 && state.z === 7.6) {
          reading = byTablets(state.x, state.z);
          expect(surface(state.x, state.z)).toBe(hallLevel);
        }
        if (finished) break;
      }
      expect(finished).toBeTrue();
      expect([state.x, state.z, state.rise]).toEqual([dest.x, dest.z, 0]);
      expect(path.every(([x, z]) => reached.has(x + "," + z))).toBeTrue();
      expect(reading).toBeTrue();
    }
  });

  test("a previously clear flight save can move clear of the new north wall at its original altitude", () => {
    const saved = {
      ...initial(),
      v: 1,
      layout: 6,
      landscape: landscapeRevision - 1,
      x: 120.13,
      z: northLobby.face,
      altitude: 2,
      flying: true,
      dusk: true,
      visited: ["gate"],
    };
    expect(allowed(saved.x, saved.z, saved.altitude)).toBeFalse();
    expect(readSave(JSON.stringify({ ...saved, landscape: landscapeRevision }))).toBeUndefined();
    expect(
      readSave(JSON.stringify({ ...saved, landscape: landscapeRevision + 1 })),
    ).toBeUndefined();
    const loaded = readSave(JSON.stringify(saved))!;
    expect(loaded).toBeDefined();
    expect(allowed(loaded.x, loaded.z, loaded.altitude)).toBeTrue();
    expect(Math.hypot(loaded.x - saved.x, loaded.z - saved.z)).toBeLessThan(1);
    expect(loaded).toMatchObject({
      altitude: saved.altitude,
      flying: true,
      dusk: true,
      visited: ["gate"],
    });
    expect(readSave(JSON.stringify({ ...saved, x: 103.37, z: -1.02 }))).toBeUndefined();
    const reader = { ...saved, x: 110, z: 7.6, altitude: 0, flying: false };
    expect(readSave(JSON.stringify(reader))).toMatchObject({
      x: reader.x,
      z: reader.z,
      altitude: 0,
    });
  });
}
