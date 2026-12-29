import { expect, test } from "bun:test";
import { Guest, Street } from "../src/social-presence";
import { motion, validMotion, type Down, type Motion } from "../src/social-protocol";

const coupe: Motion = {
  x: 0,
  y: 2,
  z: 1,
  yaw: 0,
  speed: 0,
  mode: "car",
  avatar: "lanyu",
  skin: 0,
  electric: false,
};

test("only a driving pose can carry a garage edition, with both original cars unchanged", () => {
  for (const electric of [false, true]) {
    const legacy = { ...coupe, electric };
    expect(validMotion(legacy)).toBe(true);
    expect(motion(legacy)).toStrictEqual(legacy);
  }
  for (let edition = 1; edition <= 24; edition++) {
    const pose = { ...coupe, edition };
    expect(validMotion(pose)).toBe(true);
    expect(motion(pose)).toStrictEqual(pose);
  }
  for (const edition of [0, -1, 25, 2.5, NaN, Infinity, null, "1"])
    expect(validMotion({ ...coupe, edition } as Motion)).toBe(false);
  for (const mode of ["foot", "flight", "bike", "boat", "chute"] as const)
    expect(validMotion({ ...coupe, mode, edition: 1 })).toBe(false);
  expect(validMotion({ ...coupe, electric: true, edition: 1 })).toBe(false);
});

test("a stationary driver changing cars sends a fresh appearance, movement alone sends steps", () => {
  const street = new Street();
  const frames: Down[] = [];
  const watcher = new Guest(
    { id: "0000000001", name: "Walker" },
    (frame) => {
      frames.push(JSON.parse(frame));
      return true;
    },
    () => {},
  );
  const driver = new Guest(
    { id: "0000000002", name: "Driver" },
    () => true,
    () => {},
  );
  street.add(watcher);
  street.add(driver);
  street.move(watcher, { ...coupe, mode: "foot", x: 5 });
  let now = 0;
  function send(pose: Motion) {
    street.move(driver, pose);
    street.flush((now += 200));
    return frames.splice(0);
  }
  for (const pose of [coupe, { ...coupe, edition: 1 }, { ...coupe, edition: 24 }, coupe]) {
    expect(send(pose)).toEqual([{ type: "peers", actors: [{ ...driver.me, ...pose }] }]);
    expect(send(pose)).toEqual([]);
  }
  expect(send({ ...coupe, x: 1 })).toEqual([{ type: "steps", updates: [[0, 1, 2, 1, 0, 0]] }]);
});
