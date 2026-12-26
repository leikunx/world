import { expect, test } from "bun:test";
import * as T from "three";
import { createBasketball } from "../src/basketball";
import { indoorPull, netPull, ringHeight, rim } from "../src/basketball-plan";
import {
  gameCenter as c,
  courtCeiling,
  courtDisplays,
  gym,
  playingFloor,
  rackOffset,
  rackWidth,
  stands,
  threshold as y,
} from "../src/gym-plan";
import { gymEquipment } from "../src/gym-equipment";
import { indoorCourt } from "../src/hall-directory";
import { Builder, type Library } from "../src/kit";
import { gymRoom } from "../src/gym-room";
import { allowed, initial, readSave, surface, cameraBlocked } from "../src/navigation";

test("court props share the playing floor and two 3.05 m rims, with room for feet under both nets", () => {
  for (const low of [true, false]) {
    const materials = Object.fromEntries(
      ["plain", "clear", "lantern", "shadow", "mark"].map((name, id) => [name, { name, id }]),
    );
    const b = new Builder({ materials } as unknown as Library, low);
    gymEquipment(b);
    const buckets = Array.from(b.items.values());
    const hoops = buckets
      .filter((bucket) => bucket.shape === "hoop")
      .flatMap((bucket) => bucket.matrices);
    expect(hoops.length).toBe(2);
    expect(buckets.find((bucket) => bucket.mat.name === "clear")!.matrices.length).toBe(2);
    for (const m of hoops) {
      const p = new T.Vector3().setFromMatrixPosition(m);
      expect(Math.abs(p.x - c.x)).toBeCloseTo(rim, 5);
      expect(p.z).toBeCloseTo(c.z, 5);
      expect(p.y + 0.013).toBeCloseTo(y + ringHeight, 5);
      expect(allowed(p.x, p.z)).toBeTrue();
    }
    const parts = buckets
      .filter((b) => b.mat.name !== "shadow")
      .flatMap((b) =>
        b.matrices.map((m) => {
          if (!(m.determinant() > 0)) throw Error("Invalid Sculta assembly");
          return m.clone().invert();
        }),
      );
    const v = new T.Vector3();
    const clear = (x: number, z: number) => {
      expect(allowed(x, z)).toBeTrue();
      expect(surface(x, z)).toBeCloseTo(y);
      for (const h of [0.071, 1, 1.79]) {
        expect(
          parts.some((m) => {
            v.set(x, y + h, z).applyMatrix4(m);
            return Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) <= 0.5;
          }),
        ).toBeFalse();
      }
    };
    for (const side of [-1, 1]) {
      expect(allowed(c.x + side * rackOffset, c.z)).toBeFalse();
      for (let j = 0; j < 30; j++) clear(c.x + side * j * 0.5, c.z);
      for (const bank of stands) {
        expect(allowed(bank.x, bank.z)).toBeFalse();
        clear(bank.x, bank.z - bank.side * (bank.d / 2 + 0.36));
        clear(c.x + side * 15.95, bank.z);
      }
    }
    clear(indoorCourt.x, indoorCourt.z);
    // Include off-axis entries. One decorative column nearly bisected
    // the doorway while leaving the exact centre line clear.
    for (let i = -20; i <= 20; i++) clear(gym.x + i * 0.1, gym.back + 0.391);
    const shell = new Builder(
      {
        materials: {
          ...materials,
          stone: { id: 17, name: "stone" },
          glass: { id: 18, name: "glass" },
        },
      } as unknown as Library,
      low,
    );
    gymRoom(shell);
    for (const assembly of [shell, b]) {
      const corners = new T.Vector3();
      for (const bucket of assembly.items.values()) {
        if (bucket.shape !== "block" || bucket.mat.name === "shadow") continue;
        for (const matrix of bucket.matrices) {
          for (const u of [-0.5, 0.5])
            for (const v of [-0.5, 0.5])
              for (const w of [-0.5, 0.5]) {
                corners.set(u, v, w).applyMatrix4(matrix);
                if (corners.y < y + 0.23) continue;
                if (!cameraBlocked(corners.x, corners.y, corners.z))
                  throw new Error("Exposed camera edge " + corners.toArray().join(","));
              }
        }
      }
    }
    const lights = Array.from(shell.items.values()).find(
      (bucket) => bucket.mat.name === "lantern",
    )!;
    expect(lights.matrices.length).toBe(22);
    for (const m of lights.matrices) {
      const p = new T.Vector3().setFromMatrixPosition(m);
      const size = new T.Vector3().setFromMatrixScale(m);
      expect(p.y - size.y / 2).toBeGreaterThanOrEqual(courtCeiling + 0.14);
      expect(allowed(p.x, p.z, 11)).toBeTrue();
      expect(cameraBlocked(p.x, 11 + 1.81, p.z)).toBeFalse();
    }
  }
});

test("only an older save at a new stand or upright moves to the adjacent aisle", () => {
  const data = { v: 1, ...initial(), visited: ["gym", "gate"], dusk: true };
  for (const { x, z, d } of [
    ...stands.filter((bank) => bank.side < 0 && Math.abs(bank.x - c.x) < 25),
    { x: c.x - rackOffset, z: c.z, d: rackWidth },
    { x: c.x + rackOffset, z: c.z, d: rackWidth },
  ]) {
    for (const layout of [2, 3]) {
      const point = readSave(JSON.stringify({ ...data, x, z, layout }))!;
      expect(allowed(point.x, point.z)).toBeTrue();
      expect(Math.hypot(point.x - x, point.z - z)).toBeLessThan(d / 2 + 0.35);
      expect(point.dusk).toBeTrue();
      expect(point.visited).toEqual(data.visited);
      expect(readSave(JSON.stringify({ v: 1, ...point, layout: 4 }))).toEqual(point);
    }
    expect(readSave(JSON.stringify({ ...data, x, z, layout: 4 }))).toBeUndefined();
  }
});

test("indoor and outdoor scores and nets are independent across changes of venue", () => {
  for (const low of [true, false]) {
    const team = createBasketball(low);
    const camera = new T.PerspectiveCamera();
    camera.position.set(indoorCourt.x, y + 1.62, indoorCourt.z);
    camera.lookAt(c.x - rim, y + 1.65, c.z);
    const batches = team.root.children.slice();
    expect(team.tick(0, false, camera, true)).toBeTrue();
    expect((team.root.getObjectByName("篮球") as T.InstancedMesh).count).toBe(1);
    expect(team.shoot()).toBeTrue();
    expect(team.pending()).toBeTrue();
    expect(team.tick(0.05, false, new T.OrthographicCamera(), true)).toBeFalse();
    expect(team.pending()).toBeFalse();
    team.tick(0.08, false, camera, false);
    expect(team.pending()).toBeFalse();
    team.tick(0.09, false, camera, true);
    expect(team.pending()).toBeTrue();
    let spring = 0;
    for (let n = 1; n < 120; n++) {
      team.tick(n / 25, false, camera, true);
      spring = Math.max(spring, indoorPull.value);
      expect(netPull.value).toBe(0);
    }
    expect(spring).toBeGreaterThan(0.8);
    expect(team.pending()).toBeFalse();
    expect(team.score()).toEqual({ attempts: 1, makes: 1 });
    expect(team.tick(5, false, new T.OrthographicCamera(), true)).toBeFalse();
    expect(team.shoot()).toBeFalse();
    expect(team.tick(6, false, camera, false)).toBeFalse();
    expect(team.score()).toEqual({ attempts: 0, makes: 0 });
    expect(team.tick(7, false, camera, true)).toBeTrue();
    expect(team.score()).toEqual({ attempts: 1, makes: 1 });
    batches.forEach((mesh, i) => expect(team.root.children[i]).toBe(mesh));
  }
});

test("saved flyers keep their altitude behind a new display and over the court, with cameras outside fixtures", () => {
  for (const [x, z, altitude] of [
    [-70.4, 21, 0],
    [-59.9, 21, 0],
    [-61.625, 36, 4.5],
    [-65.68, 36, 3.5],
    [-70.4, 22.19, 4.2],
    [courtDisplays[0]!.frame[0], playingFloor.end - 1.013, 5.5],
    [c.x - 10.22, playingFloor.end - 1.15, 7.89],
    // Eyes at the curtain, sash and light beam above the north doors.
    [-48.623, 20.759, 6.7095],
    [-44.6, 20.723, 5.3205],
    [-82.9463, 20.96397, 8.3115],
    [gym.x, 20.7, 11],
  ] as const) {
    expect(allowed(x, z, altitude)).toBeFalse();
    // At the seats the eyes clear the backrest but the legs do not.
    if (altitude) expect(cameraBlocked(x, altitude + (z === 22.19 ? 0.12 : 1.81), z)).toBeTrue();
    for (const layout of [undefined, 2, 3]) {
      const data = {
        ...initial(),
        v: 1,
        x,
        z,
        flying: altitude > 0,
        altitude,
        layout,
        visited: ["gate", "gym"],
        dusk: true,
      };
      const pose = readSave(JSON.stringify(data))!;
      expect(allowed(pose.x, pose.z, altitude)).toBeTrue();
      expect(pose.altitude).toBe(altitude);
      if (altitude) expect(cameraBlocked(pose.x, altitude + 1.81, pose.z)).toBeFalse();
      expect(pose.flying).toBe(data.flying);
      expect(pose.z).toBeGreaterThan(gym.back);
      expect(pose.z).toBeLessThan(playingFloor.end);
      expect(surface(pose.x, pose.z)).toBeCloseTo(y);
      expect(pose.visited).toEqual(data.visited);
    }
  }
});

test("the clear opening has headroom and only legacy positions inside the old lintel are recovered", () => {
  const pose = (x: number, z: number, layout: number) =>
    readSave(JSON.stringify({ ...initial(), v: 1, layout, x, z, altitude: 6.5, flying: true }));
  for (const x of [gym.x - 2.08, gym.x, gym.x + 2.08]) {
    expect(allowed(x, gym.back + 0.45)).toBeTrue();
    expect(allowed(x, gym.back + 0.45, 4.2)).toBeTrue();
    expect(pose(x, 20.694, 3)).toBeUndefined();
    expect(pose(x, 20.696, 4)).toBeUndefined();
    const moved = pose(x, 20.696, 3)!;
    expect(moved.x).toBe(x);
    expect(moved.altitude).toBe(6.5);
    expect(moved.z).toBeGreaterThan(21.1);
    expect(moved.z).toBeLessThan(21.4);
  }
  expect(pose(gym.x + 2.1, 20.7, 3)).toBeUndefined();
});

test("one tap during a pass, an automatic shot or a rebound is honored on the next catch", () => {
  for (const start of [1.65, 2.06, 3.6, 4.32, 5.15, 5.6, 6.1]) {
    const team = createBasketball(true);
    const camera = new T.PerspectiveCamera();
    camera.position.set(indoorCourt.x, y + 1.62, indoorCourt.z);
    camera.lookAt(c.x - rim, y + 1.65, c.z);
    const tick = (seconds: number) => team.tick(seconds, false, camera, true);
    for (let i = 0; i <= Math.floor(start * 20); ++i) tick(i / 20);
    expect(team.ready()).toBeFalse();
    expect(team.shoot()).toBeTrue();
    expect(team.waiting()).toBeTrue();
    expect(team.shoot()).toBeFalse();
    expect(team.score()).toEqual({ attempts: 0, makes: 0 });
    team.tick(start + 1, false, new T.OrthographicCamera(), true);
    expect(team.pending()).toBeFalse();
    tick(start + 2);
    expect(team.pending()).toBeTrue();
    // Neither the automatic basket nor taps before the return should count.
    for (let i = 1; i <= 200 && team.pending(); ++i) {
      expect(team.shoot()).toBeFalse();
      tick(start + 2 + i / 20);
      if (team.waiting()) expect(team.score().attempts).toBe(0);
    }
    expect(team.pending()).toBeFalse();
    expect(team.ready()).toBeTrue();
    expect(team.score()).toEqual({ attempts: 1, makes: 1 });
    expect(team.shoot()).toBeTrue();
  }
});
