import { expect, test } from "bun:test";
import { Scene } from "three";
import { byKey, legacySites, metres, stampRange } from "../../backend-service/social-sites";
import { stops } from "../../backend-service/landmarks";
import { buildings } from "../src/pages/home/architecture";
import { travelTarget } from "../src/pages/home/atlas";
import { Campus } from "../src/pages/home/campus";
import { searchPlaces, walkStart, walkTarget } from "../src/pages/home/campus-index";
import { Game, groundLevel } from "../src/pages/home/game";
import { inside, map } from "../src/pages/home/geography";
import { walkingRoute } from "../src/pages/home/walking-route";

const numbers = [
  ["22783", 156122783],
  ["22794", 156122794],
  ["36218", 1345636218],
] as const;

test("the reviewed numbers find their existing passport buildings and exterior walking starts", () => {
  const game = new Game();
  buildings(new Campus(new Scene(), game, false));
  for (const [number, way] of numbers) {
    const key = "osm-" + way;
    const stamp = byKey.get(key)!;
    const fullWidth = number.replace(/\d/g, (digit) => String.fromCharCode(0xff10 + Number(digit)));
    const places = searchPlaces(number, "");
    expect(places.map((p) => p.key)).toEqual([key]);
    const place = places[0]!;
    expect(searchPlaces(fullWidth, "楼宇")).toEqual([place]);
    expect(searchPlaces(stamp.name, "")).toEqual([place]);
    expect(place.access?.label).toBe("待核名称");
    expect(place.name).toBe(stamp.name);
    expect(place.origin?.url).toBe("https://www.openstreetmap.org/way/" + way);
    const outline = map.buildings.find(([id]) => id === way)![2];
    const start = walkStart(place);
    expect(inside(outline, place.x, place.z)).toBe(true);
    expect(inside(outline, start.x, start.z)).toBe(false);
    expect(metres(stamp, { ...start, y: groundLevel(start.x, start.z) })).toBeLessThan(stampRange);
    const target = walkTarget(place);
    expect(target).toMatchObject({ key, name: stamp.name, x: start.x, z: start.z });
    expect(target.entrance).toBeUndefined();
    const path = walkingRoute(game, target);
    let result = path.next();
    while (!result.done) result = path.next();
    expect(result.value?.at(-1)).toMatchObject({ x: start.x, z: start.z });
  }
});

test("Qunxian Complex matches the map and passport while the two museum queries keep their own buildings", () => {
  const matches = searchPlaces("群贤楼群", "");
  const stop = stops[9]!;
  const key = legacySites[9]!;
  const place = matches[0]!;
  expect(matches.map((p) => p.key)).toEqual([key, "b382373"]);
  expect(matches[1]?.displayName).toBe("百年校史馆 · 群贤一");
  expect(place).toMatchObject({ key, name: stop.name, x: stop.x, z: stop.z });
  const start = travelTarget(new Game(), stop, 9);
  expect(walkStart(place)).toMatchObject({ x: start.x, z: start.z });
  expect(walkStart(place).yaw).toBeCloseTo(start.yaw, 5);
  expect(walkTarget(place).key).toBe(key);
  expect(byKey.get(key)?.name).toBe(stop.name);
  expect(searchPlaces("厦门大学百年校史馆", "")[0]?.key).toBe("b382373");
  expect(searchPlaces("鲁迅纪念馆", "")[0]?.key).toBe("b382375");
});
