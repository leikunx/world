import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import views from "../../../test/实景增补/S33-屈子湖北岸.json";
import { bridge } from "../src/fixtures";
import { railOffset, railDepth } from "../src/lake-plan";
import { originalPlan } from "../src/edition";
import { gap, inside, pond, boundary, findPlace } from "../src/site";
import { spotsFor, arrivalAt } from "../src/photo-spots";
import { trees } from "../src/plantings";
import { allowed, initial, readSave } from "../src/navigation";
import { pixel, sportsPhoto } from "./sports-photo";
import distant from "../../../test/实景增补/S33-远景林带.json";

const bank = trees.filter((t) => t.bank);
test("walk into every registered distant tree view, landing on the bank for the overhead", () => {
  const frames = ["lake", "gate"].flatMap((id) =>
    spotsFor(id).map((spot) => ({ place: findPlace(id)!, spot })),
  );
  expect(frames.map(({ spot }) => spot.id)).toEqual([
    "bridge-north",
    "east-bank",
    "pond-top",
    "east-wall",
  ]);
  for (const [i, { spot, place }] of frames.entries()) {
    const [name, ...pose] = views.视角[i]!;
    expect(spot.pose?.slice(), String(name)).toEqual(pose as number[]);
    const dest = arrivalAt(place, spot.id);
    const ground = pose[4] ? views.视角[1]!.slice(1) : pose;
    expect([dest.x, dest.z, dest.heading, dest.pitch]).toEqual(ground as number[]);
    const spawn = initial(dest);
    expect(spawn.flying).toBeFalse();
    expect(allowed(spawn.x, spawn.z)).toBeTrue();
    expect(inside(spawn.x, spawn.z, boundary)).toBeTrue();
    if (spot.walk) expect(inside(spawn.x, spawn.z, pond)).toBeFalse();
  }
  expect(arrivalAt(findPlace("gate")!, "pond-top")).toBe(findPlace("gate")!);
});
test("the north pond retains a clear path beside the F4 foliage seen between the roofs", () => {
  const path = join(import.meta.dir, "../../../test/实景增补/S33-屈子湖北岸.json");
  expect(createHash("sha256").update(readFileSync(path)).digest("hex")).toBe(
    "46924ca8a234a7efe1a9c7ffd0b5991003c8696dfb04331b7e0056d8285e35c3",
  );
  for (const [id, x, z, , , height] of views.视角)
    expect(allowed(Number(x), Number(z), Number(height ?? 0)), String(id)).toBeTrue();
  if (originalPlan) {
    expect(bank).toHaveLength(0);
    return;
  }
  const cam = sportsPhoto();
  const zone = distant.远景.find(([id]) => id === "F4")![2];
  if (!Array.isArray(zone)) throw Error("Missing F4 outline");
  const outline = zone.map(([x, y]) => [x!, y!] as const);
  const overlaps = bank.filter((t) => inside(...pixel(cam, t.x, t.y + 0.655 * t.h, t.z), outline));
  expect(overlaps.length).toBeGreaterThan(0);
  for (const { x, z, plot } of bank) {
    expect(plot).toBeUndefined();
    expect(inside(x, z, boundary)).toBeTrue();
    expect(inside(x, z, pond)).toBeFalse();
    expect(Math.min(...pond.slice(1).map((p, i) => gap(x, z, pond[i]!, p)))).toBeGreaterThanOrEqual(
      1,
    );
    expect(allowed(x, z)).toBeFalse();
  }
  // Follow the centre line and both verges of the 7.5 m road to Chengde.
  for (let i = 0; i <= 120; i++) {
    const x = 145.55 + i / 120,
      z = -130.7 + (29.1 * i) / 120;
    // The west verge meets the bridge's north rail. Its collision must
    // remain in place even though the new trees leave the road clear.
    for (const dx of [-3.3, 0, 3.3]) {
      const meetsRail =
        x + dx < bridge.end && Math.abs(z - (bridge.z - railOffset)) < railDepth / 2 + 0.31;
      expect(allowed(x + dx, z)).toBe(!meetsRail);
    }
  }
});
test("restore old poses on the same bank, including low flights, but reject invalid new saves", () => {
  for (const { x, z } of bank)
    for (const altitude of [0, 1.5]) {
      const pose = {
        ...initial(),
        v: 1,
        layout: 6,
        x,
        z,
        altitude,
        flying: altitude > 0,
        visited: ["gate", "lake"],
        dusk: true,
        yaw: 1.23,
      };
      for (const landscape of [undefined, 1]) {
        const saved = readSave(JSON.stringify({ ...pose, landscape }))!;
        expect(saved).toBeDefined();
        expect(saved.visited).toEqual(pose.visited);
        expect(saved.yaw).toBe(pose.yaw);
        expect(saved.dusk).toBeTrue();
        expect(saved.flying).toBe(pose.flying);
        expect(saved.altitude).toBe(pose.altitude);
        expect(allowed(saved.x, saved.z, saved.altitude)).toBeTrue();
        expect(inside(saved.x, saved.z, pond)).toBeFalse();
        expect(Math.hypot(saved.x - x, saved.z - z)).toBeLessThan(1);
      }
      expect(readSave(JSON.stringify({ ...pose, landscape: 2 }))).toBeUndefined();
    }
});
