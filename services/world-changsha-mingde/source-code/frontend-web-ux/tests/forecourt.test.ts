import { expect, test } from "bun:test";
import {
  IcosahedronGeometry,
  MeshBasicMaterial,
  OrthographicCamera,
  Vector3,
  type BufferGeometry,
} from "three";
import { landing, locate, search, catalog } from "../src/atlas/catalog";
import { picker } from "../src/atlas/picking";
import { viewpoint } from "../src/atlas/camera";
import { libraryBorder } from "../src/courts";
import { revisedGround } from "../src/edition";
import { guardian } from "../src/east-lions";
import {
  forecourtStones,
  lionPlinth,
  offset,
  libraryCrossing,
  libraryEndPost,
  libraryBeds,
} from "../src/fixtures";
import { walkLocation } from "../src/hud";
import { inscribedStones } from "../src/inscribed-stones";
import { Builder, type Library } from "../src/kit";
import { allowed, cameraBlocked, initial, move } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";

const kit = scultaSolids(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
function corners(g: BufferGeometry) {
  const positions = g.getAttribute("position");
  return Array.from({ length: positions.count }, (_, i) =>
    new Vector3()
      .fromBufferAttribute(positions, i)
      .toArray()
      .map((x) => Math.round(x * 1e6))
      .join(","),
  ).sort();
}

test("both device tiers keep the 20-face Baicheng low carving on each turned plinth", () => {
  expect(kit.has("lionBody")).toBe(false);
  expect(kit.has("lionMask")).toBe(false);
  const facet = kit.get("lionFacet")!;
  expect(corners(facet)).toEqual(corners(new IcosahedronGeometry(1, 0)));
  const plain = new MeshBasicMaterial({ name: "plain" });
  for (const side of [-1, 1]) {
    const { frame, base, scale } = lionPlinth(side);
    function build(low: boolean) {
      const b = new Builder({ materials: { plain } } as unknown as Library, low);
      guardian(b, side);
      return [...b.items.values()];
    }
    const parts = build(false);
    expect(build(true)).toEqual(parts);
    const stone = parts.find((p) => p.shape === "block")!,
      carving = parts.find((p) => p.shape === "lionFacet")!;
    expect(stone.matrices).toHaveLength(5);
    expect(carving.matrices).toHaveLength(36);
    expect(
      parts.reduce((n, p) => n + (p.matrices.length * kit.get(p.shape)!.index!.count) / 3, 0),
    ).toBe(780);
    const eyes = carving.matrices.filter((_, i) => carving.colors[i]!.getHex() === 0x665844);
    expect(eyes).toHaveLength(2);
    for (const [i, m] of eyes.entries()) {
      const [x, z] = offset(frame, (i ? 1 : -1) * 0.164 * scale, 0.386 * scale);
      const eye = new Vector3().setFromMatrixPosition(m);
      expect(eye.distanceTo(new Vector3(x, base + 2.21 * scale, z))).toBeLessThan(1e-6);
    }
    const nose = new Vector3().setFromMatrixPosition(carving.matrices[6]!);
    expect(nose.x).toBeGreaterThan(frame[0] + 0.46);
    expect((nose.z - frame[1]) * side).toBeLessThan(0);
    // The closest corner of either stepped plinth clears the east brickwork.
    for (const a of [-1, 1])
      for (const d of [-1, 1])
        expect(offset(frame, (a * 1.14 * scale) / 2, (d * 1.26 * scale) / 2)[0]).toBeGreaterThan(
          155 + 6.85 / 2,
        );
  }
});
test("three distinct rocks keep a planar inscription face, closed edges and a non-flat back", () => {
  for (const s of forecourtStones) {
    const m = kit.get(s.shape)!,
      positions = m.getAttribute("position"),
      index = m.index!;
    const counts = new Map<string, number>();
    const point = (i: number) => new Vector3().fromBufferAttribute(positions, index.getX(i));
    let area = 0;
    for (let i = 0; i < index.count; i += 3) {
      const a = point(i),
        b = point(i + 1),
        c = point(i + 2);
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const) {
        const key = [u.toArray().join(","), v.toArray().join(",")].sort().join("|");
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      if (a.z === 0.5 && b.z === 0.5 && c.z === 0.5) area += b.sub(a).cross(c.sub(a)).z / 2;
    }
    expect(
      [...counts.values()].every((n) => n === 2),
      s.id,
    ).toBe(true);
    expect(area).toBeGreaterThan(0.35);
    expect(
      new Set(Array.from({ length: positions.count }, (_, i) => positions.getZ(i))).size,
    ).toBeGreaterThan(2);
  }
});
test("the history stone's tall foliage stays behind its inscribed face at both detail levels", () => {
  const material = new MeshBasicMaterial();
  const library = {
    materials: { leaves: material, plain: material, stone: material },
  } as unknown as Library;
  const {
    frame: [x, z],
    width,
    depth,
  } = forecourtStones[1];
  for (const low of [true, false]) {
    const b = new Builder(library, low);
    inscribedStones(b);
    const leaves = [...b.items.values()].find(({ shape }) => shape === "sprig")!;
    const background = leaves.matrices.filter(
      ({ elements }) => Math.abs(elements[14] - z) < width / 2 && elements[13] > 1,
    );
    expect(background.length).toBeGreaterThan(0);
    for (const { elements } of background) {
      // A sprig lies on a square card with a central fold rising to z = 0.91.
      const front =
        elements[12] +
        Math.max((Math.abs(elements[0]) + Math.abs(elements[4])) / 2, 0.91 * elements[8]);
      expect(front).toBeLessThan(x + depth / 2);
    }
  }
});
test("either lion and each stone can be picked from above, visited and approached without passing through", () => {
  const camera = new OrthographicCamera(-4, 4, 4, -4, 0.1, 50);
  const click = picker({ clientWidth: 800, clientHeight: 800 } as HTMLCanvasElement, camera);
  camera.up.set(0, 0, -1);
  for (const [term, id] of [
    ["白城低模", "gate-lions"],
    ["校训题石", "motto-stone"],
    ["明德方兴", "history-stone"],
    ["止於至善", "virtue-stone"],
  ] as const) {
    const l = locate(id)!;
    expect(search(catalog, term, "", "")[0]).toBe(l);
    for (let n = 0; n < 3; n++) {
      const entry = landing(l, n);
      const [x, y, z] = entry.pin;
      const pose = viewpoint(l, n);
      expect([pose.x, pose.z]).toEqual([x, z]);
      camera.position.set(x, 20, z);
      camera.lookAt(x, 0, z);
      camera.updateMatrixWorld();
      const hit = click.at(400, 400);
      expect(hit?.landmark.place.id, id).toBe(id);
      expect(hit?.angle).toBe(id === "gate-lions" && n === 2 ? 2 : 0);
      expect(allowed(x, z)).toBe(false);
      expect(cameraBlocked(x, y - 0.5, z)).toBe(true);
      const st = initial(entry);
      expect(walkLocation(st, { place: entry }).pin).toEqual(entry.pin);
      if (id === "gate-lions" || n === 0) expect(walkLocation(st).pin).toEqual(entry.pin);
      st.yaw = Math.atan2(x - st.x, st.z - z);
      for (let i = 0; i < 16; i++) {
        move(st, 0.1, 1, 0, 0, true);
        expect(Math.hypot(st.x - x, st.z - z)).toBeGreaterThan(0.8);
        expect(allowed(st.x, st.z)).toBe(true);
      }
    }
  }
  for (let x = 150; x < 165; x += 0.15)
    for (const z of [-35, -34, -33]) expect(allowed(x, z)).toBe(true);
});

test("both ends of the library promenade keep the entire width of the paved crossing clear", () => {
  const material = new MeshBasicMaterial();
  const grass = new MeshBasicMaterial();
  const library = { materials: { stone: material, leaves: material, grass } } as unknown as Library;
  for (const low of [true, false])
    for (const sign of [1, -1]) {
      const b = new Builder(library, low);
      let samples = 0;
      libraryBorder(b, sign, () => ++samples / 5);
      expect(samples).toBe(4);
      const crossing = libraryCrossing(sign);
      expect(crossing).toBeCloseTo(sign < 0 ? -67.98 : -1.87);
      const parts = [...b.items.values()];
      expect(parts.find((p) => p.shape === "column" && p.mat === material)!.matrices).toHaveLength(
        2,
      );
      const ground = parts.find((p) => p.shape === "column" && p.mat === grass);
      if (revisedGround) expect(ground?.matrices).toHaveLength(2);
      else expect(ground).toBeUndefined();
      expect(parts.find((p) => p.shape === "plinth")!.matrices).toHaveLength(3);
      for (const part of parts)
        for (const m of part.matrices) {
          const e = m.elements;
          // Project each normalized bounding box onto the ramp's transverse axis.
          const span = (Math.abs(e[2]) + Math.abs(e[6]) + Math.abs(e[10])) * 0.5;
          expect(Math.abs(e[14] - crossing) - span).toBeGreaterThan(2.3);
        }
      for (let x = 78; x < 85; x += 0.2)
        for (let j = -23; j <= 23; j++) {
          const z = crossing + j * 0.1;
          expect(allowed(x, z)).toBe(true);
          expect(cameraBlocked(x, 1.5, z)).toBe(false);
        }
      for (const bed of libraryBeds(sign)) {
        expect(allowed(bed.x, bed.z)).toBe(false);
        expect(cameraBlocked(bed.x, 1.5, bed.z)).toBe(true);
        expect(allowed(bed.postX, bed.postZ)).toBe(false);
        for (const matrix of parts.find((p) => p.shape === "plinth")!.matrices) {
          const relative = new Vector3(bed.x, 0, bed.z).applyMatrix4(matrix.clone().invert());
          const distance = Math.hypot(
            Math.max(0, Math.abs(relative.x) - 0.5) *
              new Vector3().setFromMatrixColumn(matrix, 0).length(),
            Math.max(0, Math.abs(relative.z) - 0.5) *
              new Vector3().setFromMatrixColumn(matrix, 2).length(),
          );
          expect(distance).toBeGreaterThan(bed.radius);
        }
      }
      const post = libraryEndPost(sign);
      expect(allowed(post.x, post.z)).toBe(false);
      expect(allowed(post.x, post.z + sign * (post.depth / 2 + 0.32))).toBe(true);
    }
});
