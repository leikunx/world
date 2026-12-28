import { expect, test } from "bun:test";
import {
  haiyunStudentApproach,
  haiyunStudentArrival,
  haiyunStudentGate,
  haiyunStudentIndex,
  haiyunStudentKey,
} from "../../backend-service/landmarks";
import { around, legacySites, metres, siteById } from "../../backend-service/social-sites";
import { Game } from "../src/pages/home/game";
import {
  isPassportReference,
  passportArrivalSite,
  passportCandidates,
} from "../src/pages/home/passport-approach";
import { tunnelZ } from "../src/pages/home/relief";
import { StampBook } from "../src/pages/home/stamp-book";

function stand(game: Game, x: number, z: number, aboveTunnel = false) {
  game.player = { x, z, yaw: 0 };
  game.onOverpass = aboveTunnel;
  return around({ x, z, y: game.height }).map(({ site }) => site);
}

test("090 and both WC keys are references across the western levels and eastern surface", () => {
  const game = new Game();
  const office = siteById("b390010")!;
  const tunnel = siteById("s389686")!;
  for (const [x, z, above, focus] of [
    [-210.06, -118.55, false, "b390010"],
    [-196, tunnelZ(-196), true, "b390010"],
    [-207.2, -107.01, false, "p389976"],
    [834.82, -176.5, false, "p389978"],
  ] as const) {
    const raw = stand(game, x, z, above);
    expect(game.underground).toBe(false);
    expect(raw).toContain(focus === "p389978" ? tunnel : office);
    expect(isPassportReference(focus)).toBe(true);
    expect(passportCandidates(game, raw, focus).sites).toEqual([]);
    const nearby = passportCandidates(game, raw).sites;
    expect(nearby).not.toContain(tunnel);
    expect(nearby).not.toContain(office);
  }

  const raw = stand(game, -180.68, -118.14);
  expect(game.underground).toBe(true);
  expect(raw).toContain(office);
  expect(passportCandidates(game, raw)).toEqual({ sites: [tunnel], preferred: tunnel });
  expect(passportCandidates(game, raw, "b390010").sites).toEqual([]);
  expect(passportArrivalSite("p389976", [tunnel], tunnel)).toBeUndefined();
  expect(passportArrivalSite("p389978", [tunnel], tunnel)).toBeUndefined();
  expect(passportArrivalSite(16, [tunnel], tunnel)).toBe(tunnel);
  const beyond = stand(game, -175, tunnelZ(-175));
  expect(passportCandidates(game, beyond).sites).toEqual([]);
});

test("348 keeps residential stamps at home approaches and away from either side of the gate", () => {
  const game = new Game();
  const neighbouringHome = siteById("north-8")!;
  for (const [x, z] of [
    [900.73, -246.84],
    [899.77, -252.47],
  ] as const) {
    const raw = stand(game, x, z);
    expect(raw).not.toContain(neighbouringHome);
    // A stale client snapshot may still offer the residential stamp.
    expect(passportCandidates(game, [...raw, neighbouringHome]).sites).toEqual([]);
    expect(passportCandidates(game, raw).sites).toEqual([]);
    expect(passportCandidates(game, raw, "g-north").sites).toEqual([]);
  }
  const separateHomes = stand(game, 845.03, -309.86);
  const residence = siteById("haiyun-housing")!;
  const third = siteById("north-2")!;
  game.view = Math.atan2(842 - 845.03, -309.86 + 327);
  const towards = passportCandidates(game, separateHomes).sites;
  expect(towards).toContain(residence);
  expect(towards).toContain(third);
  expect(passportArrivalSite(residence.key, separateHomes)).toBe(residence);
  game.view += Math.PI;
  const away = passportCandidates(game, separateHomes).sites;
  expect(away).not.toContain(residence);
  expect(away).not.toContain(third);
});

test("landmark 17 and the server distance grid use the same student entrance strip", () => {
  const game = new Game();
  const stamp = siteById(haiyunStudentKey)!;
  const entrance = siteById("b392915")!;
  expect(legacySites[haiyunStudentIndex]).toBe(haiyunStudentKey);
  expect(stamp).toMatchObject({
    ...haiyunStudentArrival,
    walkX: haiyunStudentArrival.x,
    walkZ: haiyunStudentArrival.z,
  });

  const before = stand(game, 887.27, -219.85);
  expect(before).not.toContain(stamp);
  expect(metres(stamp, { ...game.subject, y: game.height })).toBe(Infinity);
  expect(passportArrivalSite(haiyunStudentIndex, before)).toBeUndefined();
  for (const across of [-3.49, 0, 3.49]) {
    const { x, z, yaw } = haiyunStudentGate;
    for (const front of [2.41, 7.49]) {
      const p = {
        x: x + Math.cos(yaw) * across + Math.sin(yaw) * front,
        z: z - Math.sin(yaw) * across + Math.cos(yaw) * front,
      };
      const raw = stand(game, p.x, p.z);
      expect(haiyunStudentApproach(p.x, p.z)).toBe(true);
      expect(raw).toContain(stamp);
      expect(metres(stamp, { ...p, y: game.height })).toBe(0);
      expect(passportCandidates(game, raw).preferred).toBe(stamp);
    }
  }
  const raw = stand(game, haiyunStudentArrival.x, haiyunStudentArrival.z);
  expect(raw).toContain(entrance);
  expect(passportArrivalSite(haiyunStudentIndex, raw)).toBe(stamp);
  expect(passportCandidates(game, raw, entrance.key).preferred).toBeUndefined();
  game.biking = true;
  expect(passportCandidates(game, raw).sites).not.toContain(stamp);
  const inner = { x: haiyunStudentGate.x, z: haiyunStudentGate.z };
  expect(stand(game, inner.x, inner.z)).not.toContain(stamp);
  expect(metres(stamp, { ...haiyunStudentArrival, y: stamp.ceiling + 1 })).toBe(Infinity);
});

test("P361 through P364 do not award archival or neighbouring marks during a reference route", () => {
  const game = new Game();
  for (const [key, x, z] of [
    ["osm-560033608", -208.26, -94.64],
    ["osm-560033610", -200.42, -145.18],
    ["osm-560033611", -198.5, -131.87],
    ["osm-560033613", -236.8, -159.88],
    ["osm-560033613", -247.88, -176.54],
  ] as const) {
    const raw = stand(game, x, z);
    const reference = siteById(key)!;
    expect(raw).toContain(reference);
    const neutral = passportCandidates(game, raw);
    expect(neutral.sites).not.toContain(reference);
    expect(isPassportReference(key)).toBe(true);
    const selected = passportCandidates(game, raw, key);
    expect(selected.sites).toEqual([]);
    expect(passportArrivalSite(-1, selected.sites, selected.preferred)).toBeUndefined();
    expect(passportArrivalSite(key, raw)).toBeUndefined();
  }
  const residence = siteById("b389988")!;
  const home = passportCandidates(game, stand(game, -237.71, -215.38), residence.key);
  expect(home.sites).toContain(residence);
  expect(passportArrivalSite(residence.key, home.sites)).toBe(residence);
});

test("existing office, tunnel, student and archived marks survive reopening the passport", () => {
  const marks = ["b390010", "s389686", haiyunStudentKey, "osm-560033613"].map((site, index) => ({
    site,
    at: 1766400000000 + 1000 * index,
    together: false,
    online: false,
  }));
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let saved = JSON.stringify({ marks });
  Object.defineProperty(globalThis, "localStorage", {
    value: {
      getItem: () => saved,
      setItem: (_key: string, value: string) => {
        saved = value;
      },
    },
    configurable: true,
  });
  try {
    const book = new StampBook();
    for (const mark of marks) expect(book.marks.get(mark.site)).toEqual(mark);
    book.save();
    const reopened = new StampBook();
    for (const mark of marks) expect(reopened.marks.get(mark.site)).toEqual(mark);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
