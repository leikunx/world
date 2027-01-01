import { expect, test } from "bun:test";
import { campusPlaces, searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { libraryPoint } from "../src/pages/home/library-frame";
import { nearGate, spawn } from "../src/pages/home/opening-route";
import { libraryShot, postcardScenes } from "../src/pages/home/postcard-scenes";
import registry from "../src/pages/home/reference-views.json" with { type: "json" };
import { terrainHeight } from "../src/pages/home/relief";
import { stairStarts } from "../src/pages/home/stair-starts";

const name = "思明校区图书馆总馆";

test("022 keeps its map pin and redirects both entrance names to the east stair", () => {
  const pin = campusPlaces.find((p) => p.key === "b382413")!;
  expect(pin).toMatchObject({ name: "图书馆", x: -837.5, z: -477.1, view: "?place=" + name });
  const [start, heading] = stairStarts[name]!;
  expect(start.x).toBeCloseTo(-772.570567, 5);
  expect(start.z).toBeCloseTo(-460.527344, 5);
  expect(heading).toBeCloseTo(-1.198170334, 7);
  for (const query of [name, "图书馆", "图书馆正门", "图书馆南门", "图书馆楼梯", "总馆"]) {
    const [place] = searchPlaces(query, "文化");
    expect(place?.key).toBe(pin.key);
    expect(place?.name).toBe("图书馆");
    expect(walkStart(place!)).toEqual(walkStart(pin));
    expect(walkStart(place!).yaw).toBeCloseTo(heading, 7);
    for (const direct of [false, true]) {
      const target = walkTarget(place!, direct);
      expect(target).toMatchObject(start);
      expect(target.entrance?.x).toBeCloseTo(-786.261773, 5);
      expect(target.entrance?.z).toBeCloseTo(-465.879062, 5);
      // Neither the frozen R03 endpoint nor the north-side candidate is the new stop.
      expect(Math.hypot(target.x + 834, target.z + 433.3)).toBeGreaterThan(3);
      expect(Math.hypot(target.x + 837.6, target.z + 519.1)).toBeGreaterThan(3);
    }
  }
});

test("the library forecourt and both flights need the district before movement", () => {
  for (const u of [-7, 0, 7]) {
    for (const v of [0, 5, 10, 12.64, 14.7, 20, 34]) {
      expect(nearGate(libraryPoint(u, v))).toBe(false);
    }
  }
  expect(nearGate(spawn.player)).toBe(true);
  expect(nearGate(spawn.car)).toBe(true);
});

test("022 photos and postcards keep their own crops on the same oblique facade", () => {
  const scene = postcardScenes.find((p) => p.id === "library")!;
  expect(scene.name).toBe("图书馆正门");
  expect(scene.aliases).toContain("图书馆南门");
  expect(scene.views).toHaveLength(3);
  type Shot = [...(typeof scene.views)[number]];
  const photos = registry[name] as Shot[];
  expect(photos).toHaveLength(3);
  // SIM-1 eye and target checks computed from the mapped edge of way 409154036.
  const shots = [...photos.map(libraryShot), ...scene.views];
  const expected = [
    [-761.809506, 1.72, -440.537858, -784.14418, 10, -465.8029, 53],
    [-753.390506, 1.72, -470.316381, -784.741868, 10, -461.527064, 48],
    [-757.389163, 1.62, -454.593126, -783.467649, 10, -464.786875, 68],
    [-747.144043, 1.68, -450.588439, -784.585299, 9.9, -465.22375, 58],
    [-768.625783, 2.25, -450.567712, -779.640214, 5.5, -463.59141, 62],
    [-773.354173, 14.44, -464.290901, -784.585299, 13.94, -465.22375, 30],
  ];
  for (const [i, [x, y, z, tx, ty, tz, fov]] of shots.entries()) {
    const actual = [x, y - terrainHeight(x, z), z, tx, ty - terrainHeight(tx, tz), tz, fov];
    expected[i]!.forEach((value, j) => expect(actual[j]).toBeCloseTo(value, 5));
  }
});
