import { expect, test } from "bun:test";
import { Box3, Matrix4, PerspectiveCamera, Ray, Vector3 } from "three";
import { solidParts } from "../../sculta/parts";
import {
  galleryRevision,
  landscapeRevision,
  libraryEntryRevision,
  revisedGround,
} from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed, canStand, initial, readSave, surface, type State } from "../src/navigation";
import { clear } from "../src/path";
import { chengdeEntry, eastLanding } from "../src/school-plan";
import { chengdeBridge } from "../src/school-shell";

function crossingParts(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "stone", "brick", "gallery", "lantern"].map((name, id) => [name, { name, id }]),
  );
  const builder = new Builder({ materials } as unknown as Library, low);
  chengdeBridge(builder);
  const unit = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));
  return solidParts(builder, new Matrix4()).map((part) => ({
    ...part,
    bounds: unit.clone().applyMatrix4(new Matrix4().fromArray(part.matrix)),
  }));
}

test.skipIf(!revisedGround)(
  "the frozen stair view can distinguish the recessed entry frame",
  () => {
    // M038-01, using the actual eye height and heading of the first-person view.
    const camera = new PerspectiveCamera(57, 1280 / 720, 0.1, 300);
    camera.position.set(107.14, surface(107.14, -115.1) + 1.69, -115.1);
    camera.rotation.set((-4.320025 * Math.PI) / 180, (-0.373663 * Math.PI) / 180, 0, "YXZ");
    camera.updateMatrixWorld();
    for (const low of [true, false]) {
      const parts = crossingParts(low);
      const opening = new Vector3(107.22, 1.5, -124.92);
      const pier = new Vector3(108.1, 1.5, -125.08);
      const head = new Vector3(107.22, 3.02, -124.98);
      for (const point of [opening, pier, head]) {
        const p = point.clone().project(camera);
        expect(Math.abs(p.x)).toBeLessThan(1);
        expect(Math.abs(p.y)).toBeLessThan(1);
        const ray = new Ray(camera.position, point.clone().sub(camera.position).normalize());
        const hit = parts.find(
          ({ color, bounds }) =>
            color === "87817a" &&
            (ray.intersectBox(bounds, new Vector3())?.distanceTo(camera.position) ?? Infinity) <=
              point.distanceTo(camera.position),
        );
        expect(Boolean(hit)).toBe(point !== opening);
      }
      // The gray edge supports a connected brick return back to the east landing.
      expect(
        parts.some(
          ({ color, bounds }) =>
            color === "858885" &&
            bounds.containsPoint(new Vector3(109.3, 3.45, chengdeEntry.summit - 0.12)),
        ),
      ).toBeTrue();
      for (const [x, z] of [
        [109.32, chengdeEntry.summit - 0.18],
        [109.32, eastLanding.south + 0.1],
        [108.12, eastLanding.south + 0.08],
      ]) {
        expect(
          parts.some(
            ({ finish, bounds }) =>
              finish === "brick" && bounds.containsPoint(new Vector3(x, 4.2, z)),
          ),
        ).toBeTrue();
      }
    }
  },
);

test.skipIf(!revisedGround)(
  "the stair, ramp and shared top landing retain their walking clearance",
  () => {
    const { divider, east, landing, upperFoot, west } = chengdeEntry;
    const stairs = (west + divider) / 2;
    const ramp = (divider + east) / 2;
    expect(clear([stairs, landing], [ramp, landing])).toBeTrue();
    for (const x of [stairs, ramp]) {
      expect(clear([x, upperFoot + 0.1], [x, -127.45])).toBeTrue();
      expect(canStand(x, -125.12, 0)).toBeTrue();
    }
    expect(canStand(108.1, -125.12, 0)).toBeFalse();
  },
);

function save(state: State, landscape = landscapeRevision) {
  return JSON.stringify({
    v: 1,
    layout: 6,
    landscape,
    libraryEntry: libraryEntryRevision,
    ...state,
  });
}

test.skipIf(!revisedGround)(
  "a displaced step or low flight is restored at the same travel height",
  () => {
    const base = { ...initial(), yaw: 0.46, pitch: -0.13, dusk: true, visited: ["lake"] };
    for (const state of [
      { ...base, x: 108.1, z: -125.12 },
      { ...base, x: 109.35, z: -124.73, altitude: 4, flying: true },
    ]) {
      expect(allowed(state.x, state.z, state.altitude)).toBeFalse();
      const restored = readSave(save(state))!;
      expect(restored).toBeDefined();
      expect(allowed(restored.x, restored.z, restored.altitude)).toBeTrue();
      expect(Math.hypot(state.x - restored.x, state.z - restored.z)).toBeLessThan(0.85);
      expect({ ...restored, x: state.x, z: state.z }).toEqual(state);
      expect(readSave(save(restored))).toEqual(restored);
      expect(readSave(save(state, galleryRevision))).toEqual(restored);
    }
    const alreadyBlocked = {
      ...base,
      x: 108.1,
      z: -125.12,
      altitude: 3,
      flying: true,
    };
    expect(readSave(save(alreadyBlocked))).toBeUndefined();
  },
);

test.skipIf(revisedGround)("historical editions omit the recessed bay and its collision", () => {
  const point = new Vector3(108.1, 1.5, -125.12);
  expect(crossingParts(false).some(({ bounds }) => bounds.containsPoint(point))).toBeFalse();
  expect(allowed(point.x, point.z, point.y)).toBeTrue();
});
