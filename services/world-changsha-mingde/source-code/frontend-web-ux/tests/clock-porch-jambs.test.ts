import { expect, test } from "bun:test";
import {
  Color,
  MeshLambertMaterial,
  MeshPhongMaterial,
  Raycaster,
  Scene,
  ShaderLib,
  Vector3,
  Vector4,
} from "three";
import { tower } from "../src/gate";
import { clockGalleryInterior } from "../src/clock-gallery";
import { clockGallery, galleryLevel } from "../src/clock-gallery-plan";
import { revisedGround, landscapeRevision } from "../src/edition";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { allowed, canStand, footstep, initial, readSave, surface } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";

const geometry = scultaSolids(
  await Bun.file(new URL("../src/assets/architecture.glb", import.meta.url)).arrayBuffer(),
);
for (const [name, solid] of geometry) geometry.set(name, normalizedSolid(solid));

for (const low of [true, false]) {
  test(`the inner tower jambs carry east-facing boards (${low ? "low" : "high"} quality)`, () => {
    const materials = Object.fromEntries(
      [
        "plain",
        "brick",
        "clear",
        "glass",
        "gallery",
        "stone",
        "lantern",
        "roof",
        "bronze",
        "lacquer",
      ].map((name) => [name, new MeshLambertMaterial({ name })]),
    );
    const builder = new Builder({ materials, geometry } as unknown as Library, low);
    const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: { createElement: () => ({}) },
    });
    try {
      tower(builder);
      if (revisedGround) clockGalleryInterior(builder);
    } finally {
      if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
      else Reflect.deleteProperty(globalThis, "document");
    }

    const plain = builder.items.get("block:" + materials.plain!.id)!;
    const stone = builder.items.get("block:" + materials.stone!.id)!;
    const boardTint = new Color(0x302623);
    const jambTint = new Color(0xd9d5c9);
    if (!revisedGround) {
      expect(plain.colors.some((c) => c.equals(boardTint))).toBeFalse();
      return;
    }
    const boards = plain.matrices.flatMap((matrix, id) =>
      plain.colors[id]!.equals(boardTint) ? [{ matrix, id }] : [],
    );
    const jambs = stone.matrices.filter((_, i) => stone.colors[i]!.equals(jambTint));
    expect(boards).toHaveLength(2);
    expect(jambs).toHaveLength(2);

    const model = builder.build("钟楼");
    model.updateMatrixWorld();
    const eye = new Vector3(87, surface(87, -34) + 1.69, -34);
    for (const { matrix, id } of boards) {
      const center = new Vector3().setFromMatrixPosition(matrix);
      const side = Math.sign(center.z + 34);
      const jamb = jambs.find((entry) => Math.sign(entry.elements[14]! + 34) === side)!;
      const boardBack = new Vector3(0, 0, -0.5).applyMatrix4(matrix);
      const jambFront = new Vector3(0, 0, 0.5).applyMatrix4(jamb);
      expect(boardBack.x).toBeCloseTo(jambFront.x, 5);
      for (const solid of [matrix, jamb]) {
        const inner = new Vector3(side * 0.5, 0, 0).applyMatrix4(solid);
        expect(Math.abs(inner.z + 34)).toBeGreaterThanOrEqual(3.18);
      }
      for (const y of [-0.35, 0, 0.35]) {
        const point = new Vector3(0, y, 0.5).applyMatrix4(matrix);
        const sight = point.sub(eye);
        const distance = sight.length();
        const ray = new Raycaster(eye, sight.normalize(), 0, distance + 0.002);
        const first = ray.intersectObjects(model.children)[0];
        // Check the new lettered face and the flush wooden board behind it.
        expect(first?.object.name).toBe("钟楼 · block · decal");
        expect(distance - first!.distance).toBeLessThan(0.025);
        const timber = ray
          .intersectObjects(model.children)
          .find((hit) => hit.object.name === "钟楼 · block · plain");
        expect(timber?.instanceId).toBe(id);
      }
    }
  });
}

test("the tower remains walkable in both directions and restores saved low flights", () => {
  const via: readonly (readonly [number, number])[] = revisedGround
    ? [
        [87, -34],
        [79, -34],
        [75.3, -34],
        [74.75, -31.65],
        [70.8, -31.65],
        [67.8, -31.65],
        [65.86, -34],
        [62, -34],
      ]
    : [
        [87, -34],
        [62, -34],
      ];
  const routes = [
    ...via.slice(1).map((b, i) => [via[i]!, b] as const),
    [
      [65.86, -40.6],
      [65.86, -25.12],
    ],
    [
      [79, revisedGround ? -36.81 : -37.299],
      [75.5, revisedGround ? -36.81 : -37.299],
    ],
    [
      [79, revisedGround ? -31.19 : -30.701],
      [75.5, revisedGround ? -31.19 : -30.701],
    ],
  ] as const;
  for (const [a, b] of routes) {
    for (const [start, end] of [
      [a, b],
      [b, a],
    ] as const) {
      const state = { ...initial(), x: start[0], z: start[1] };
      for (let i = 0; i <= 200; i++) {
        const t = i / 200;
        expect(
          footstep(state, start[0] + t * (end[0] - start[0]), start[1] + t * (end[1] - start[1])),
        ).toBeTrue();
      }
      expect([state.x, state.z, state.rise]).toEqual([end[0], end[1], 0]);
    }
  }

  const x = 74;
  const z = -34;
  if (revisedGround) {
    expect(surface(x, z)).toBeCloseTo(1.255, 5);
    expect(canStand(x, z, 0)).toBeFalse();
    for (let u = 68; u <= 83.5; u += 0.125)
      for (const altitude of [0, 0.25, 1, 4.8]) {
        const pose = {
          ...initial(),
          v: 1,
          layout: 6,
          x: u,
          z,
          altitude,
          flying: altitude > 0,
          visited: ["gate"],
          dusk: true,
        };
        // Every sample was clear in the old vault. Only those obstructed by
        // the new stairs, soffit or display may move on a version transition.
        for (const landscape of [7, 8, 9, 10]) {
          const restored = readSave(JSON.stringify({ ...pose, landscape }));
          expect(restored, `${landscape}/${u}/${altitude}`).toBeDefined();
          expect(restored).toMatchObject({
            flying: pose.flying,
            visited: pose.visited,
            dusk: true,
            rise: 0,
          });
          expect(allowed(restored!.x, restored!.z, restored!.altitude)).toBeTrue();
          if (allowed(u, z, altitude)) expect(restored).toMatchObject({ x: u, z, altitude });
          const current = readSave(
            JSON.stringify({ ...pose, ...restored, landscape: landscapeRevision }),
          );
          expect(current).toEqual(restored);
        }
        if (!allowed(u, z, altitude))
          expect(
            readSave(JSON.stringify({ ...pose, landscape: landscapeRevision })),
          ).toBeUndefined();
      }
    return;
  }
  for (let u = 68; u <= 83.5; u += 0.125)
    for (const altitude of [0.25, 1]) expect(allowed(u, z, altitude)).toBeTrue();
  expect(canStand(x, z, 0)).toBeTrue();
  expect(surface(x, z)).toBeCloseTo(0.095, 5);
  for (const altitude of [0, 0.25, 1]) {
    const state = { ...initial(), x, z, altitude, flying: altitude > 0 };
    expect(allowed(x, z, altitude)).toBeTrue();
    const restored = readSave(JSON.stringify({ ...state, v: 1, layout: 6, landscape: 9 }));
    expect(restored).toMatchObject({ x, z, altitude, flying: altitude > 0, rise: 0 });
  }
});

test("the clock gallery floor projects the installed cabinet feet from two viewpoints", () => {
  const materials = Object.fromEntries(
    ["plain", "brick", "clear", "glass", "stone", "lantern", "bronze", "lacquer"].map((name) => [
      name,
      new MeshLambertMaterial({ name }),
    ]),
  );
  const builder = new Builder({ materials } as unknown as Library, true);
  clockGalleryInterior(builder);
  const floors = [...builder.items.values()].filter(({ mat }) => mat.name === "clock-floor");
  expect(floors).toHaveLength(1);
  const { mat: floor, matrices: slabs } = floors[0]!;
  expect(slabs).toHaveLength(1);
  if (!(floor instanceof MeshPhongMaterial)) throw Error("Missing polished floor material");
  expect(floor.transparent).toBeFalse();
  const floorTop = new Vector3(0, 0.5, 0).applyMatrix4(slabs[0]!).y;
  expect(floorTop).toBeCloseTo(galleryLevel);

  const shader = { ...ShaderLib.phong, uniforms: {} } as Parameters<
    typeof floor.onBeforeCompile
  >[0];
  floor.onBeforeCompile(shader, {} as Parameters<typeof floor.onBeforeCompile>[1]);
  expect(shader.fragmentShader).toContain("point.yz+ray.yz*((front-point.x)/ray.x)");
  expect(shader.fragmentShader).toContain("normalize(vGallery-cameraPosition)");
  const centers = (shader.uniforms.cabinetSupports!.value as Vector4).toArray();
  const body = builder.items.get("block:" + materials.plain!.id)!;
  const cabinetParts = (hex: number) =>
    body.matrices.filter((_, i) => body.colors[i]!.equals(new Color(hex)));

  for (const [tint, face] of [
    [0x914a32, shader.uniforms.cabinetLeg!.value as Vector3],
    [0x62341e, shader.uniforms.cabinetFoot!.value as Vector3],
  ] as const) {
    const pieces = cabinetParts(tint).filter(
      (part) => new Vector3().setFromMatrixScale(part).x < 1,
    );
    expect(pieces).toHaveLength(4);
    for (const [i, part] of pieces.entries()) {
      const center = new Vector3(0, 0, 0.5).applyMatrix4(part);
      const size = new Vector3().setFromMatrixScale(part);
      expect(center.x - clockGallery.wallX).toBeCloseTo(face.x);
      expect(center.y - floorTop).toBeCloseTo(face.y);
      expect(center.z - clockGallery.wallZ).toBeCloseTo(centers[i]!);
      expect(size.x / 2).toBeCloseTo(face.z);
    }
  }
  const frame = cabinetParts(0x914a32).find(
    (part) => new Vector3().setFromMatrixScale(part).x > 4,
  )!;
  const lowerEdge = new Vector3(0, -0.5, 0).applyMatrix4(frame);
  const frameLip = new Vector3(0, -0.5, 0.5).applyMatrix4(frame);
  const rim = shader.uniforms.cabinetRim!.value as Vector4;
  expect(rim.x).toBeCloseTo(lowerEdge.x - clockGallery.wallX);
  expect(rim.y).toBeCloseTo(lowerEdge.y - floorTop);
  expect(rim.z).toBeCloseTo(frameLip.y - lowerEdge.y);
  expect(rim.w * 2).toBeCloseTo(new Vector3().setFromMatrixScale(frame).x);

  const foot = shader.uniforms.cabinetFoot!.value as Vector3;
  const target = new Vector3(
    clockGallery.wallX + foot.x,
    floorTop + foot.y,
    clockGallery.wallZ + centers[3]!,
  );
  const virtual = new Vector3(target.x, floorTop - foot.y, target.z);
  const viewpoints = [
    [77.1, -34],
    [74.8, -35.8],
  ] as const;
  const tiles = viewpoints.map(([x, z]) => {
    const eye = new Vector3(x, surface(x, z) + 1.69, z);
    const tile = eye.clone().lerp(virtual, (eye.y - floorTop) / (eye.y - virtual.y));
    const bounce = tile
      .clone()
      .sub(eye)
      .reflect(new Vector3(0, 1, 0));
    const projected = tile.clone().addScaledVector(bounce, (target.x - tile.x) / bounce.x);
    expect(tile.x).toBeGreaterThan(target.x);
    expect(projected.distanceTo(target)).toBeLessThan(1e-6);
    return tile;
  });
  expect(tiles[0]!.distanceTo(tiles[1]!)).toBeGreaterThan(0.04);

  const scene = new Scene();
  const args = [undefined, scene] as unknown as Parameters<typeof floor.onBeforeRender>;
  scene.userData.dusk = true;
  floor.onBeforeRender(...args);
  expect(shader.uniforms.cabinetDaylight!.value).toBe(0.3);
  scene.userData.dusk = false;
  floor.onBeforeRender(...args);
  expect(shader.uniforms.cabinetDaylight!.value).toBe(1);
});
