import { test, expect } from "bun:test";
import { nearbyHall } from "../src/hall-plan";
import { bars, ringTrees, shuren, book } from "../src/cultural-stops";
import { spotsFor, arrivalAt } from "../src/photo-spots";
import { allowed, initial, surface } from "../src/navigation";
import { streetMap } from "../src/district/plan";
import { setStreets } from "../src/district/extent";
import { earlyBend, originalPlan } from "../src/edition";
import frames from "../../../test/实景增补/场景验收.json";
import portico from "../../../test/实景增补/S32-门廊全幅.json";
import west from "../../../test/dataset/034-四箴堂木刻展廊/02-标准视图/06-第一人称/相机参数.json";

test("the west gallery comparison keeps the registered position, sight line and lens", () => {
  const shot = spotsFor(shuren.id).find((s) => s.id === "west-gallery")!;
  const [x, z, heading, pitch] = shot.pose!;
  const [dx, dy, dz] = west.目标.map((n, i) => n - west.位置[i]!) as [number, number, number];
  expect([x, z]).toEqual([west.位置[0]!, west.位置[2]!]);
  expect(heading).toBeCloseTo((Math.atan2(dx, -dz) * 180) / Math.PI, 7);
  expect(pitch).toBeCloseTo((Math.atan2(dy, Math.hypot(dx, dz)) * 180) / Math.PI, 7);
  expect(shot.lens).toEqual([west.垂直视野度, ...west.裁面] as [number, number, number]);
});

test("named viewpoints are unique, match the locked cameras and enter on safe ground", () => {
  setStreets(streetMap);
  try {
    for (const [place, key] of [
      [bars, "S31"],
      [ringTrees, "S33"],
      [shuren, "S32"],
    ] as const) {
      const markers = spotsFor(place.id);
      const poses = frames.场景.find((s) => s.编号 === key)!.视角;
      expect(new Set(markers.map((s) => s.id)).size).toBe(markers.length);
      const captures = markers.filter((m) => m.id !== "portico");
      for (const [i, ref] of poses.entries()) {
        if (key === "S33" && (i === 0 || (earlyBend && i === 1))) continue;
        const marker = captures[i]!;
        const actual = marker.pose ?? [place.x, place.z, place.heading, place.pitch];
        expect([...actual], ref.编号).toEqual(ref.站位及朝向 as number[]);
      }
      for (const m of markers) {
        const p = arrivalAt(place, m.id),
          s = initial(p);
        expect(allowed(s.x, s.z), place.name + m.label).toBeTrue();
        expect(Number.isFinite(surface(s.x, s.z))).toBeTrue();
        expect(s.flying).toBeFalse();
        expect(Math.abs(s.pitch)).toBeLessThan(1.5);
        if (m.pose?.[4]) expect(m.walk).toBeDefined();
      }
    }
    expect([...(spotsFor(shuren.id).find((t) => t.id === "portico")?.pose ?? [])]).toEqual(
      portico.视角.slice(1) as number[],
    );
    expect(spotsFor(book.id)).toEqual([]);
    for (const id of ["window", "__proto__", "constructor", "999,999"])
      expect(arrivalAt(bars, id)).toBe(bars);
  } finally {
    setStreets(undefined);
  }
});

test("the open north door shows the exhibition from the square only when in view", () => {
  // The named stop and the original 005-06 eye both look into the portico.
  for (const [x, z, yaw] of [
    [111, -22, (-179 * Math.PI) / 180],
    [110, -23, Math.PI],
    [106, -20, Math.PI - 0.2],
  ] as const) {
    expect(nearbyHall(x, z, yaw)?.[0]).toBe(originalPlan ? undefined : "四箴堂");
    expect(nearbyHall(x, z, yaw + Math.PI)).toBeUndefined();
    expect(nearbyHall(x, z, -Math.PI / 2)).toBeUndefined();
  }
  expect(nearbyHall(110, -34, Math.PI)).toBeUndefined();
  expect(nearbyHall(143, -22, Math.PI)).toBeUndefined();
});

test("all Shuren viewpoints stage the exhibition on a cold visit", () => {
  for (const shot of spotsFor(shuren.id)) {
    const { x, z } = arrivalAt(shuren, shot.id);
    expect(nearbyHall(x, z)?.[0], shot.label).toBe("四箴堂");
  }
  expect(nearbyHall(110, -12)).toBeUndefined();
  expect(nearbyHall(97, -9.65)).toBeUndefined();
});
