import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MeshBasicMaterial } from "three";
import review from "../../../test/实景增补/2013校庆影像复核.json";
import points from "../../../test/实景增补/2013校庆复核机位.json";
import { originalPlan } from "../src/edition";
import { allowed, initial } from "../src/navigation";
import { academicians, taibai, chuci } from "../src/cultural-stops";
import { arrivalAt, spotsFor } from "../src/photo-spots";
import { needed } from "../src/site";
import { Builder, type Library } from "../src/kit";
import { crossing } from "../src/lake-bridge";
import { bridge, memorialWall } from "../src/fixtures";
import { academicReliefs } from "../src/court-art";
import { bayWidth, bridgeBays, railOffset } from "../src/lake-plan";

test("Y13 adds dated evidence and accessible observation points without replacing old views", () => {
  for (const [name, hash] of [
    ["2013校庆影像复核", "b68fe00a7805c7bc43bfedc4a3f8aa14b988550dc6b33dce9ef1f88287514979"],
    ["2013校庆复核机位", "9af990f7746b68bd9917cf1460fcc0d0dee2e9a01cde96a5c7b356579787d42c"],
  ] as const) {
    const file = join(import.meta.dir, "../../../test/实景增补", name + ".json");
    expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(hash);
  }
  expect(review.编号).toBe(points.编号);
  expect(review.判读.find(([key]) => key === "Y13-03")?.[3]).toBe("E");
  const ids = Object.values(points.观察).flat();
  expect(points.视角.map(([key]) => key)).toEqual(ids);
  expect(new Set(ids).size).toBe(11);
  for (const [id, x, z] of points.视角)
    expect(allowed(Number(x), Number(z)), String(id)).toBeTrue();
});

test("both bridge rails face the pedestrian and leave the path clear at both quality levels", () => {
  const materials = Object.fromEntries(
    ["plain", "paving", "asphalt", "stone", "roof"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  for (const compact of [false, true]) {
    const b = new Builder({ materials } as unknown as Library, compact);
    crossing(b);
    const parts = [...b.items.values()];
    const lions = parts.find((set) => set.shape === "lionFacet");
    const lotus = parts.find((set) => set.shape === "lotus");
    if (originalPlan) {
      expect(lions).toBeUndefined();
      expect(lotus?.matrices).toHaveLength(2 * (bridgeBays + 1));
      continue;
    }
    const posts = 2 * (bridgeBays + 1);
    expect(lotus).toBeUndefined();
    expect(lions?.matrices).toHaveLength(36 * posts);
    // The facet at the tip of each nose projects towards the deck centre.
    for (let i = 0; i < posts; i++) {
      const side = i % 2 ? 1 : -1;
      const x = bridge.start + bayWidth * Math.floor(i / 2);
      const nose = lions!.matrices[i * 36 + 6]!.elements;
      expect(nose[12]).toBeCloseTo(x, 5);
      expect(nose[13] - bridge.top(x)).toBeGreaterThan(1.25);
      const inward = (nose[14] - bridge.z) * side;
      expect(inward).toBeLessThan(railOffset - 0.075);
      expect(inward).toBeGreaterThan(railOffset - 0.12);
      expect(allowed(x, bridge.z + side * 1.35)).toBeTrue();
    }
  }
});

test("Y13-05 shows a stone inscription and separate uneven casts above a walkable paved verge", () => {
  if (originalPlan) return;
  const [[ex, ez], [wx, wz]] = memorialWall;
  const length = Math.hypot(ex - wx, ez - wz);
  const dx = (ex - wx) / length,
    dz = (ez - wz) / length;
  const materials = Object.fromEntries(
    ["plain", "paving", "stone", "brick", "bronze", "wallCast", "wallStone"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  for (const low of [false, true]) {
    const b = new Builder({ materials } as unknown as Library, low);
    academicReliefs(b);
    const parts = [...b.items.values()];
    const rocks = parts.find((item) => item.shape === "historyRock");
    expect(rocks?.mat.name).toBe("wallStone");
    expect(rocks?.matrices).toHaveLength(1);
    expect(rocks!.matrices[0]!.elements[12]).toBeGreaterThan(ex - 2);
    const slabs = parts.find((item) => item.shape === "block" && item.mat.name === "stone");
    expect(
      slabs!.matrices.filter(({ elements: m }) => m[13] < 0.4 && m[5] > 0.2).length,
    ).toBeGreaterThan(30);
    const cast = parts.find((item) => item.mat.name === "wallCast" && item.shape === "block")!;
    const plaques = cast.matrices.filter(({ elements: m }) => m[13] < 0.8);
    expect(plaques).toHaveLength(18);
    const profiles = parts.find((set) => set.shape === "castPanel")!;
    expect(profiles.matrices).toHaveLength(18);
    const tops = new Set<number>();
    for (const { elements: m } of profiles.matrices) {
      const top = m[13] + m[5] / 2;
      if (top > 1.9) tops.add(Math.round(100 * top));
    }
    expect(tops.size).toBeGreaterThan(7);
    // Keep relief, stone edges, and noses within the 1.10 m collision strip.
    for (const { matrices } of parts)
      for (const { elements: m } of matrices) {
        if (m[13] + m[5] / 2 < 0.15) continue;
        const depth = (m[14] - wz) * dx - (m[12] - wx) * dz;
        const half = Math.hypot(m[8], m[10]) / 2;
        expect(Math.abs(depth) + half).toBeLessThanOrEqual(0.55001);
      }
    const paving = parts.find((item) => item.mat.name === "paving");
    expect(
      paving?.matrices.some(
        ({ elements: m }) => Math.hypot(m[0], m[2]) >= length - 0.05 && m[13] + m[5] / 2 >= 0.09,
      ),
    ).toBeTrue();
    for (let d = 0.25; d < length; d += 0.5) {
      const x = wx + d * dx,
        z = wz + d * dz;
      expect(allowed(x, z)).toBeFalse();
      for (const v of [1.1, 1.6, 2.05]) expect(allowed(x - v * dz, z + v * dx)).toBeTrue();
    }
  }
});

test("all eleven anniversary views enter the same ground station with the lake loaded", () => {
  const views = [academicians, taibai, chuci].flatMap((place) =>
    spotsFor(place.id).map((spot) => ({ place, spot })),
  );
  expect(views).toHaveLength(points.视角.length);
  expect(new Set(views.map((v) => v.spot.id)).size).toBe(views.length);
  for (const [i, { place, spot }] of views.entries()) {
    const [id, ...pose] = points.视角[i]!;
    const dest = arrivalAt(place, spot.id);
    expect([dest.x, dest.z, dest.heading, dest.pitch], String(id)).toEqual(pose as number[]);
    const spawn = initial(dest);
    expect([spawn.x, spawn.z]).toEqual([dest.x, dest.z]);
    expect(needed(spawn.x, spawn.z)).toBe("north");
    expect(spawn.flying).toBeFalse();
  }
  expect(arrivalAt(academicians, "pavilion")).toBe(academicians);
  expect(arrivalAt(taibai, "tablet")).toBe(taibai);
});
