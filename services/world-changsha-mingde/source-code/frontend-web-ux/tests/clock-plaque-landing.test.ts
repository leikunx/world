import { expect, test } from "bun:test";
import { Color, MeshLambertMaterial, PerspectiveCamera, Raycaster, Vector3 } from "three";
import { angleIndex, catalog, landing, locate, search } from "../src/atlas/catalog";
import { clockPlaqueHref, clockPlaqueLabel, isClockPlaqueSearch } from "../src/atlas/clock-plaque";
import { revisedGround } from "../src/edition";
import { tower } from "../src/gate";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { allowed, surface } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";

const geometry = scultaSolids(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);

for (const [key, solid] of geometry) geometry.set(key, normalizedSolid(solid));

test("the clock plaque link frames all four east-facing panels from the first frame", () => {
  const query = new URL(clockPlaqueHref, "http://localhost").searchParams;
  const landmark = locate(query.get("place"))!;
  const stop = landing(landmark, angleIndex(query.get("angle")));
  expect(landmark.no).toBe(30);
  expect(query.get("view")).toBe("first");
  expect([stop.x, stop.z, stop.heading]).toEqual([87, -34, -90]);
  expect(allowed(stop.x, stop.z)).toBeTrue();

  const materials = Object.fromEntries(
    ["plain", "brick", "clear", "glass", "gallery", "stone", "lantern", "roof"].map((name) => [
      name,
      new MeshLambertMaterial({ name }),
    ]),
  );
  const plaques = new Color(0x49261c);
  for (const low of [true, false]) {
    const builder = new Builder({ materials, geometry } as unknown as Library, low);
    const document = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({}) },
    });
    try {
      tower(builder);
    } finally {
      if (document) Object.defineProperty(globalThis, "document", document);
      else Reflect.deleteProperty(globalThis, "document");
    }
    const blocks = builder.items.get("block:" + materials.plain!.id)!;
    const faces = blocks.matrices.filter((_, i) => blocks.colors[i]!.equals(plaques));
    expect(faces).toHaveLength(4);

    const towerModel = builder.build("钟楼");
    towerModel.updateMatrixWorld();
    const eye = new Vector3(stop.x, surface(stop.x, stop.z) + 1.69, stop.z);
    for (const matrix of faces) {
      const sight = new Vector3(0, 0, 0.5).applyMatrix4(matrix).sub(eye);
      const distance = sight.length();
      const ray = new Raycaster(eye, sight.normalize(), 0, distance + 0.02);
      const [hit] = ray.intersectObjects(towerModel.children);
      expect(hit).toBeDefined();
      // The letter layer is a few millimetres in front of the board.
      expect(hit!.distance).toBeGreaterThan(distance - 0.03);
    }

    if (revisedGround) {
      const fascia = towerModel.getObjectByName("钟楼 · block · plain");
      for (let i = 1; i < faces.length; i++) {
        const left = faces[i - 1]!;
        const right = faces[i]!;
        for (const across of [1 / 3, 2 / 3]) {
          const tintAt = (fromTop: number) => {
            const y = 0.5 - fromTop;
            const leftEdge = new Vector3(0.5, y, 0.5).applyMatrix4(left);
            const rightEdge = new Vector3(-0.5, y, 0.5).applyMatrix4(right);
            const sight = leftEdge.lerp(rightEdge, across).sub(eye);
            const distance = sight.length();
            const ray = new Raycaster(eye, sight.normalize(), 0, distance + 0.2);
            const [hit] = ray.intersectObjects(towerModel.children);
            expect(hit?.object).toBe(fascia);
            return blocks.colors[hit!.instanceId!]!;
          };

          // The rectified b38cb0528a05, 525d2ab6d665 and d9663d0c2043
          // views put the darker course across 36–62% of the plaques' height.
          const stone = tintAt(0.33);
          const course = tintAt(0.5);
          expect(course.r).toBeLessThan(stone.r * 0.85);
          expect(course.g).toBeLessThan(stone.g * 0.85);
          expect(course.b).toBeLessThan(stone.b);
          expect(tintAt(0.39).equals(course)).toBeTrue();
          expect(tintAt(0.6).equals(course)).toBeTrue();
          expect(tintAt(0.66).equals(stone)).toBeTrue();
        }
      }
    }

    // The walk uses 78° in portrait and 57° from an aspect ratio of 0.84.
    for (const [fov, aspect] of [
      [57, 0.84],
      [78, 0.35],
    ]) {
      const camera = new PerspectiveCamera(fov, aspect, 0.12, 1070);
      camera.position.copy(eye);
      camera.rotation.set((stop.pitch * Math.PI) / 180, (-stop.heading * Math.PI) / 180, 0, "YXZ");
      camera.updateMatrixWorld();
      for (const matrix of faces)
        for (const x of [-0.5, 0.5])
          for (const y of [-0.5, 0.5]) {
            const corner = new Vector3(x, y, 0.5).applyMatrix4(matrix).project(camera);
            expect(Math.max(Math.abs(corner.x), Math.abs(corner.y))).toBeLessThan(0.9);
          }
    }
  }
});

test("both spellings keep place 030 in the atlas and the plaque link opens the current model", () => {
  const passage = locate("030")!;
  for (const term of ["明德树人", "明德樹人"]) {
    expect(isClockPlaqueSearch(" " + term + " ")).toBeTrue();
    expect(search(catalog, term, "", "")[0]).toBe(passage);
  }
  expect(isClockPlaqueSearch("乐诚堂架空层")).toBeFalse();
  const query = new URL(clockPlaqueHref, "http://localhost").searchParams;
  expect(query.has("edition")).toBeFalse();
  for (const oldEdition of ["2012", "memory", "plan"])
    expect(clockPlaqueLabel(oldEdition)).toStartWith("看现状");
  expect(clockPlaqueLabel("")).toBe("看乐诚堂钟楼四牌");

  const original = new URLSearchParams("place=passage&angle=2&view=first");
  const exact = locate(original.get("place"))!;
  expect(exact).toBe(passage);
  expect(exact.viewpoints).toEqual([
    [62, -34],
    [87, -34],
    [60, -40],
  ]);
  for (let angle = 0; angle < exact.viewpoints.length; angle++) {
    const stop = landing(exact, angle);
    expect([stop.x, stop.z]).toEqual([...exact.viewpoints[angle]!]);
    expect(stop.pitch).toBe(2);
  }
});
