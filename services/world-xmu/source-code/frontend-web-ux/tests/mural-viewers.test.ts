import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { Crowd } from "../src/pages/home/crowd";
import { angleDiff, Game } from "../src/pages/home/game";
import { dragonBoat } from "../src/pages/home/mural-catalog";
import { borePoint, boreStation, muralY, wallPoint } from "../src/pages/home/mural-space";
import { MuralCrowd, muralGlance, dragonBoatFrame } from "../src/pages/home/mural-viewers";
import { tunnelYaw, tunnelZ } from "../src/pages/home/relief";

const dt = 1 / 60;
const edge = dragonBoat.station + dragonBoat.width / 2;
const [lookX, , lookZ] = wallPoint(dragonBoat, 0.21, muralY);
const stationOf = ({ x, z }: { x: number; z: number }) => boreStation(x, z);

function at(station: number, right: number) {
  const [x, , z] = borePoint(station, right, 0);
  return { x, z };
}

test("companions walk side by side, turn toward the painting outside its edge, and resume", () => {
  const crowd = new MuralCrowd();
  const [inside, outside] = crowd.viewers;
  let paired = 0;
  let watching = 0;
  let glance = 0;
  let furthest = -Infinity;
  for (let frame = 0; frame < 60 * 64; frame++) {
    crowd.step(dt);
    for (const person of crowd.viewers) {
      const station = stationOf(person);
      const shoulder = person.z - tunnelZ(person.x);
      if (shoulder <= 1.15 || shoulder >= 3.1 || station <= edge + 0.46)
        throw new Error("A mural viewer left the shoulder beyond the painting");
      if (person.pause && person.pace < 0.075) {
        const target = Math.atan2(lookX - person.x, person.z - lookZ);
        expect(Math.abs(angleDiff(target, person.yaw))).toBeLessThan(0.21);
      }
      glance = Math.max(glance, Math.abs(muralGlance(person)));
      furthest = Math.max(furthest, station);
    }
    const gap = Math.hypot(inside.x - outside.x, inside.z - outside.z);
    if (inside.pace > 0.45 && outside.pace > 0.45 && gap > 0.58 && gap < 1.25) paired++;
    if (inside.pause > 0.2 && outside.pause > 0.2 && inside.pace < 0.08 && outside.pace < 0.08)
      watching++;
  }
  expect(paired).toBeGreaterThan(60 * 25);
  expect(watching).toBeGreaterThan(60 * 3);
  expect(glance).toBeGreaterThan(0.26);
  expect(furthest).toBeGreaterThan(edge + 15);
});

test("ordinary campus walkers keep their ids, paths and stepping", () => {
  const base = new Crowd();
  base.addSanjiaStudent();
  const crowd = new MuralCrowd();
  for (let frame = 0; frame < 90; frame++) {
    base.step(dt);
    crowd.step(dt);
  }
  for (const original of base.people.filter((p) => !p.tunnel)) {
    const actual = crowd.people[original.id]!;
    expect([actual.x, actual.z, actual.distance, actual.yaw, actual.route]).toEqual([
      original.x,
      original.z,
      original.distance,
      original.yaw,
      original.route,
    ]);
  }
});

test("visitors end their pause when approached and preserve the middle lane in both directions", () => {
  const game = new Game();
  const crowd = (game.crowd = new MuralCrowd());
  for (let frame = 0; frame < 60 * 4; frame++) crowd.step(dt);
  const [inside] = crowd.viewers;
  expect(inside.pause).toBeGreaterThan(0.7);
  const yaw = Math.PI / 2 - tunnelYaw;
  game.player = { ...at(stationOf(inside) - 1.5, 1.52), yaw };
  game.view = yaw;
  expect(game.underground).toBe(true);
  crowd.step(dt, game);
  expect(inside.pause).toBe(0);

  for (const direction of [-1, 1]) {
    const start = edge - 3 * direction + 1.4;
    const heading = direction === 1 ? yaw : yaw + Math.PI;
    game.player = { ...at(start, 0), yaw: heading };
    game.view = heading;
    game.speed = 0;
    const contacts = crowd.contacts;
    for (let frame = 0; frame < 60 * 6; frame++) game.tick(dt, 0, 1, false, false);
    expect(crowd.contacts).toBe(contacts);
    expect(direction * (stationOf(game.player) - start)).toBeGreaterThan(7);
  }
});

test("head-on mural framing only excludes a foreground figure capable of blanking the art", () => {
  const camera = new PerspectiveCamera(43.41, 1.6, 0.12, 2399.7);
  camera.position.set(...borePoint(dragonBoat.station, -0.65, muralY));
  camera.lookAt(new Vector3(...wallPoint(dragonBoat, 0.5, muralY)));
  camera.updateMatrixWorld();
  const crowd = new MuralCrowd([]);
  expect(crowd.observe(camera, true)).toBe(true);

  const close = { ...at(dragonBoat.station, 0.05), tunnel: true, scale: 1 };
  expect(crowd.obscuresDragonBoat(close)).toBe(true);
  expect(crowd.obscuresDragonBoat({ ...close, tunnel: false })).toBe(false);
  expect(crowd.obscuresDragonBoat({ ...close, ...at(dragonBoat.station, 2.45) })).toBe(false);
  expect(crowd.obscuresDragonBoat({ ...close, ...at(dragonBoat.station + 1.2, 0.05) })).toBe(false);
  for (const person of crowd.viewers) expect(crowd.obscuresDragonBoat(person)).toBe(false);

  camera.position.set(...borePoint(dragonBoat.station, -0.65, 3.1));
  camera.lookAt(new Vector3(...wallPoint(dragonBoat, 0.5, muralY)));
  camera.updateMatrixWorld();
  expect(crowd.observe(camera, true)).toBe(true);
  expect(crowd.obscuresDragonBoat(close)).toBe(false);

  camera.lookAt(new Vector3(...borePoint(dragonBoat.station + 8, -0.65, muralY)));
  camera.updateMatrixWorld();
  expect(crowd.observe(camera, true)).toBe(false);
  expect(crowd.obscuresDragonBoat(close)).toBe(false);
});

test("a viewer resumes and leaves the sightline when the walking lens approaches", () => {
  const crowd = new MuralCrowd();
  for (let frame = 0; frame < 240; frame++) crowd.step(dt);
  const [viewer] = crowd.viewers;
  expect(viewer.pause).toBeGreaterThan(0.7);
  const art = new Vector3(...wallPoint(dragonBoat, 0.5, muralY));
  const camera = new PerspectiveCamera(43.41, 1.6, 0.12, 2399.7);
  camera.position.set(
    viewer.x + (viewer.x - art.x) * 0.21,
    art.y,
    viewer.z + (viewer.z - art.z) * 0.21,
  );
  camera.lookAt(art);
  camera.updateMatrixWorld();
  expect(crowd.observe(camera, true)).toBe(true);
  expect(crowd.obscuresDragonBoat(viewer)).toBe(true);
  for (let frame = 0; frame < 75; frame++) crowd.step(dt);
  expect(viewer.pause).toBe(0);
  expect(crowd.obscuresDragonBoat(viewer)).toBe(false);
  expect(Math.hypot(viewer.x - camera.position.x, viewer.z - camera.position.z)).toBeGreaterThan(
    1.6,
  );
});

test("the viewer sight lines use the exact dragon boat catalogue frame", () => {
  expect(dragonBoatFrame.station).toBeCloseTo(dragonBoat.station, 8);
  expect(dragonBoatFrame.side).toBe(dragonBoat.side);
  expect(dragonBoatFrame.width).toBe(dragonBoat.width);
});
