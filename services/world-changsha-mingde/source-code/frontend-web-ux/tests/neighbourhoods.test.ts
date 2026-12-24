import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { BoxGeometry, Matrix4, Texture, Vector3 } from "three";
import { landing, search } from "../src/atlas/catalog";
import { viewpoint } from "../src/atlas/camera";
import { onSite, setStreets, streetMap } from "../src/district/extent";
import { samples } from "../src/district/heights";
import { neighbourhoods } from "../src/district/neighbourhoods";
import { blocks, clear, lots, streetMap as district } from "../src/district/plan";
import { plaqueLayout, plaqueMeshes } from "../src/district/signs";
import { allowed, initial, landOrFly, move, readSave } from "../src/navigation";
import { gap, inside, rad } from "../src/site";

const lotsById = new Map(lots.map((l) => [l.id, l]));
const find = (term: string) => search(neighbourhoods, term, "周边街区", "")[0];
const plaques = plaqueLayout();

test("the street index stays independent of map, graphics and mesh downloads", async () => {
  const bundle = await Bun.build({
    entrypoints: [resolve(import.meta.dir, "../src/district/neighbourhoods.ts")],
    minify: true,
    target: "browser",
  });
  expect(bundle.success).toBeTrue();
  expect(bundle.outputs).toHaveLength(1);
  expect(bundle.outputs[0]!.size).toBeLessThan(12000);
});

test("each searchable place points to a distinct named OSM parcel or individual footprint", () => {
  expect(neighbourhoods).toHaveLength(48);
  expect(new Set(neighbourhoods.map((l) => l.place.id)).size).toBe(48);
  expect(new Set(neighbourhoods.map((l) => l.osm)).size).toBe(48);
  for (const [category, count] of [
    ["小区", 22],
    ["学校", 3],
    ["楼栋", 23],
  ] as const)
    expect(search(neighbourhoods, "", "周边街区", category)).toHaveLength(count);
  for (const name of [
    "鑫远熙山",
    "天城湖光山色",
    "湘水熙园",
    "湘园社区",
    "天心实验小学",
    "钱隆学府",
    "青山小区",
  ])
    expect(find(name)?.place.name).toBe(name);
  expect(find("鑫远御文台一期")?.place.id).toBe("yuwentai-1");
  expect(find("鑫远御文台二期")?.place.id).toBe("yuwentai-2");
  const parcel = lotsById.get(1289401757)!;
  expect([parcel.name, parcel.kind]).toEqual(["", "residential"]);
  for (const item of neighbourhoods) {
    const lot = lotsById.get(Number(item.osm))!;
    const [x, , z] = item.place.pin;
    expect(inside(x, z, lot.p)).toBeTrue();
    expect(find(item.osm!)).toBe(item);
    if (lot.kind === "building") {
      expect(inside(x, z, parcel.p)).toBeTrue();
      expect(item.category).toBe("楼栋");
      const n = lot.id - 651691428;
      expect(lot.name).toBe(n < 13 ? String(n + 1) : "ABCDEFGHIJ"[n - 13]!);
      expect(item.place.id).toBe("building-" + lot.name.toLowerCase());
      for (const suffix of ["栋", "号楼", "座", "幢"]) expect(find(lot.name + suffix)).toBe(item);
    } else {
      expect(item.place.name).toBe(lot.name);
      expect(lot.kind).toBe(item.category === "学校" ? "school" : "residential");
    }
  }
});

test("all 144 bird's-eye views land outside campus with room to walk, fly and resume", () => {
  const original = streetMap();
  setStreets(district);
  try {
    for (const item of neighbourhoods) {
      const [tx, , tz] = item.place.pin;
      expect(new Set(item.viewpoints.map((v) => v.join(","))).size).toBe(3);
      for (const [i, point] of item.viewpoints.entries()) {
        const pose = viewpoint(item, i);
        expect([pose.x, pose.z, pose.span]).toEqual([tx, tz, item.span]);
        const p = landing(item, i);
        expect([p.x, p.z]).toEqual([...point]);
        const state = initial(p);
        expect(state.yaw).toBeCloseTo(Math.atan2(tx - p.x, p.z - tz), 6);
        expect(onSite(p.x, p.z)).toBeFalse();
        expect(readSave(JSON.stringify({ v: 1, ...state }))).toEqual(state);
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4;
          expect(allowed(p.x + Math.cos(a), p.z + Math.sin(a))).toBeTrue();
        }
        expect(landOrFly(state)).toBeTrue();
        expect(landOrFly(state)).toBeTrue();
        for (let j = 0; j < 6; j++) move(state, 0.1, 1, 0, 0);
        expect(Math.hypot(state.x - p.x, state.z - p.z)).toBeCloseTo(3.12, 5);
      }
    }
  } finally {
    setStreets(original);
  }
});

test("every plaque fits its mapped wall and faces an unobstructed first landing", () => {
  expect(new Set(plaques.map((p) => String(p.way)))).toEqual(
    new Set(neighbourhoods.map((l) => l.osm!)),
  );
  for (const { way, x, y, z, yaw, w, h, category, name } of plaques) {
    const lot = lotsById.get(way)!;
    const { place } = find(String(way))!;
    expect(name).toBe(place.name);
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const wall = blocks.find((b) => inside(x - 0.16 * s, z - 0.16 * c, b.ring))!;
    expect(wall.mapped).toBeTrue();
    const source = lotsById.get(wall.id);
    if (source?.kind === "building") {
      expect(wall.ring).toEqual(source.p);
    } else {
      const sample = samples.find(([record]) => record === wall.record)!;
      expect(sample[1]).toBe(way);
      expect(wall.ring.flat()).toEqual(sample[4].map((dm) => dm / 10));
    }
    if (category === "楼栋") expect(wall.id).toBe(way);
    else expect(inside(wall.x, wall.z, lot.p)).toBeTrue();
    expect(wall.h).toBeGreaterThan(y + h / 2);
    for (const t of [-w / 2 - 0.06, w / 2 + 0.06]) {
      const errors = wall.ring.map((a, i, ring) =>
        gap(x + t * c, z - t * s, a, ring[(i + 1) % ring.length]!),
      );
      expect(Math.min(...errors)).toBeLessThan(0.02);
    }
    const dx = place.x - x,
      dz = place.z - z;
    const d = Math.hypot(dx, dz);
    expect((dx * s + dz * c) / d).toBeGreaterThan(0.75);
    expect(
      (-dx * Math.sin(place.heading * rad) + dz * Math.cos(place.heading * rad)) / d,
    ).toBeGreaterThan(0.999);
    for (let t = 0.7; t < d; t += 0.25)
      expect(clear(x + (t * dx) / d, z + (t * dz) / d, 0)).toBeTrue();
  }
});

test("two meshes share one atlas with outward faces, inset UVs and no overlapping labels", () => {
  const atlas = new Texture();
  const [backs, faces] = plaqueMeshes(new BoxGeometry(), atlas, plaques);
  expect(backs.count).toBe(48);
  expect(faces.material.map).toBe(atlas);
  expect(faces.geometry.index!.count).toBe(48 * 6);
  const normal = faces.geometry.getAttribute("normal");
  const uv = faces.geometry.getAttribute("uv");
  for (const [i, { x, y, z, yaw, sx, sy, sw }] of plaques.entries()) {
    const direction = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const matrix = new Matrix4();
    backs.getMatrixAt(i, matrix);
    expect(
      new Vector3()
        .setFromMatrixPosition(matrix)
        .distanceTo(new Vector3(x, y, z).addScaledVector(direction, 0.08)),
    ).toBeLessThan(0.001);
    for (let j = 4 * i; j < 4 * i + 4; j++) {
      expect(new Vector3().fromBufferAttribute(normal, j).dot(direction)).toBeGreaterThan(0.999);
      expect(Math.abs(uv.getX(j) * 2048 - sx - sw / 2)).toBeCloseTo(sw / 2, 3);
      expect(Math.abs((1 - uv.getY(j)) * 1280 - sy - 59)).toBeCloseTo(59, 3);
    }
    expect(sx >= 5 && sy >= 5 && sx + sw <= 2043 && sy + 118 <= 1275).toBeTrue();
    for (const b of plaques.slice(0, i))
      expect(
        Math.abs(b.sy - sy) >= 128 || sx >= b.sx + b.sw + 10 || b.sx >= sx + sw + 10,
      ).toBeTrue();
  }
});
