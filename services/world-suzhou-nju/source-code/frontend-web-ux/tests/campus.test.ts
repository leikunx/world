import { test, expect } from "bun:test";
import {
  inside,
  approach,
  nearest,
  landmarks,
  options,
  route,
  findPlace,
  searchPlaces,
  spawn,
  distance,
  saveKey,
} from "../places";
import { gates, shuttle, Run, seconds, isProgress, mergeProgress } from "../journeys";
import { TourClock } from "../tour-clock";
test("explicit campus routes and aliases", () => {
  const read = (path: string) => route(new URL(path, "https://world-suzhou-nju.leikunx.com"));
  expect(read("/").map).toBe(false);
  for (const path of ["/sky_view", "/sky-view", "/sky_view/"]) {
    expect(read(path).map).toBe(true);
    expect(read(path + "?place=01").color).toBe(false);
    expect(read(path + "?mode=whitebox").color).toBe(false);
    for (const name of ["sandbox", "sandsandbox"])
      expect(read(path + "?mode=" + name).color).toBe(true);
  }
  expect(read("/campus?mode=sandbox").color).toBe(true);
  expect(saveKey).toMatch(/^nju-suzhou:/);
});
test("the 64 source records, landing points and 20 stamps are distinct", () => {
  expect(options).toHaveLength(64);
  expect(new Set(options.map((p) => p.key)).size).toBe(64);
  expect(new Set(landmarks).size).toBe(20);
  for (const place of options) {
    expect(findPlace(place.key)).toBe(place);
    expect(inside(place.landing!.x, place.landing!.z)).toBe(true);
  }
  expect(findPlace("renyuan")?.name).toBe("仁园");
  expect(searchPlaces("图书馆").some((p) => p.key === "04")).toBe(true);
  expect(searchPlaces("01").some((p) => p.name === "北大楼")).toBe(true);
  expect(isProgress({ stamps: ["24"], photos: ["01"], best: 42 })).toBe(true);
  for (const stamps of [["34", "34"], ["xmu"], null])
    expect(isProgress({ stamps, photos: [], best: null })).toBe(false);
});
test("each mapped landing is selectable while only stamps count as nearby landmarks", () => {
  expect(searchPlaces("").slice(0, landmarks.length)).toEqual(landmarks);
  for (const place of options) {
    const landing = place.landing!;
    expect(approach(place, inside)).toBe(landing);
    expect(nearest(landing, options).place).toBe(place);
    expect(nearest(landing).place === place).toBe(landmarks.includes(place));
  }
});
test("two visits preserve both stamp collections and the faster time", () => {
  const latest = { stamps: ["04", "01"], photos: ["04"], best: 26 };
  const earlier = { stamps: ["01", "24"], photos: ["04", "01"], best: 34 };
  const combined = mergeProgress(latest, earlier);
  expect(combined).toEqual({ stamps: ["04", "01", "24"], photos: ["04", "01"], best: 26 });
  expect(mergeProgress(combined, earlier)).toEqual(combined);
  expect(mergeProgress(earlier, latest).best).toBe(26);
  expect(mergeProgress({ ...earlier, best: null }, latest).best).toBe(26);
  expect(mergeProgress(latest, { ...earlier, best: null }).best).toBe(26);
});
test("time trial requires the three in order and excludes pauses", () => {
  const trial = new Run(10);
  expect(gates.map((g) => g.name)).toEqual(["南门", "仪典草坪", "西区图书馆"]);
  expect(trial.advance(gates[2], 1000)).toBeUndefined();
  expect(trial.advance(gates[0], 3000)).toBe("pass");
  trial.pause(4500);
  expect(trial.advance(gates[1], 8000)).toBeUndefined();
  trial.resume(100000);
  expect(trial.advance(gates[1], 100500)).toBe("pass");
  expect(trial.advance(gates[2], 115000)).toBe("finish");
  expect(trial.elapsed(120000)).toBeCloseTo(19.49);
  expect(new Run(0).advance(spawn, seconds * 1000)).toBe("expired");
  expect(distance(shuttle.at(-1)!, gates[2])).toBe(0);
});
test("the library must be reached before 48 seconds of active play", () => {
  const attempt = (arrival: number) => {
    const trial = new Run(0);
    expect(trial.advance(gates[0], 12000)).toBe("pass");
    trial.pause(14000);
    trial.resume(74000);
    expect(trial.advance(gates[1], 90000)).toBe("pass");
    const result = trial.advance(shuttle.at(-1)!, arrival);
    expect(trial.elapsed(120000)).toBe((arrival - 60000) / 1000);
    return result;
  };
  expect(attempt(107999)).toBe("finish");
  expect(attempt(108000)).toBe("expired");
});
test("tour clock ignores queued frames that predate resume and never overshoots", () => {
  const time = new TourClock();
  time.resume(10);
  expect(time.advance(60010)).toBeCloseTo(0.5);
  time.resume(80000);
  expect(time.advance(79800)).toBeCloseTo(0.5);
  time.skip(80001);
  expect(time.progress).toBeCloseTo(7 / 12);
  expect(time.advance(150000)).toBe(1);
  time.reset();
  expect(time.progress).toBe(0);
});
