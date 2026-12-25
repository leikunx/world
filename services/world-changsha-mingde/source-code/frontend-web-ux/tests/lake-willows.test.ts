import { expect, test } from "bun:test";
import { MeshBasicMaterial, Vector3 } from "three";
import { edition, landscapeRevision } from "../src/edition";
import { bayWidth, bridgeBays, deck, railDepth, railOffset } from "../src/lake-plan";
import { crossing } from "../src/lake-bridge";
import { lakeTrees, lakeGarden } from "../src/lake-willows";
import { lakeBeds, lakeWarning, trees, willows } from "../src/plantings";
import { allowed, initial, readSave } from "../src/navigation";
import { gap, inside, line, pond } from "../src/site";
import { Builder, type Library } from "../src/kit";
import { bridge } from "../src/fixtures";

function sample(low: boolean) {
  const materials = Object.fromEntries(
    ["plain", "asphalt", "paving", "bark", "stone", "leaves"].map((name) => [
      name,
      new MeshBasicMaterial({ name }),
    ]),
  );
  return new Builder({ materials } as unknown as Library, low);
}

test("the dry willow forks leave both approaches clear and share their stems across quality tiers", () => {
  if (edition) {
    expect(willows).toEqual([]);
    expect(lakeBeds).toEqual([]);
    return;
  }
  expect(trees.filter((t) => t.willow)).toEqual(willows);
  expect(willows.length).toBeGreaterThanOrEqual(3);
  const path = line(470178225);
  for (const { x, z } of willows) {
    expect(inside(x, z, pond)).toBeFalse();
    expect(Math.min(...pond.slice(1).map((p, i) => gap(x, z, pond[i]!, p)))).toBeGreaterThan(1);
    expect(Math.min(...path.slice(1).map((p, i) => gap(x, z, path[i]!, p)))).toBeGreaterThan(3.2);
  }
  function inspect(low: boolean) {
    const b = sample(low);
    lakeTrees(b);
    const wood = [...b.items.values()].find((v) => v.shape === "branch")!.matrices;
    const sprays = [...b.items.values()].find((v) => v.shape === "sprig")!.matrices;
    for (const stem of willows) {
      expect(
        wood.some(
          (m) =>
            new Vector3(0, -0.5, 0)
              .applyMatrix4(m)
              .distanceTo(new Vector3(stem.x, stem.y - 0.1, stem.z)) < 0.001,
        ),
      ).toBeTrue();
      const hanging = sprays.filter((m) => {
        const high = new Vector3(0, 0.5, 0).applyMatrix4(m);
        const low = new Vector3(0, -0.5, 0).applyMatrix4(m);
        return (
          Math.hypot(high.x - stem.x, high.z - stem.z) < 3.6 &&
          high.y > stem.h * 0.65 &&
          high.y - low.y > 3 &&
          low.y > 0.6
        );
      });
      expect(hanging.length).toBeGreaterThan(10);
    }
    return { wood, sprays };
  }
  const small = inspect(true),
    full = inspect(false);
  expect(small.wood).toEqual(full.wood);
  expect(small.sprays.length).toBeLessThan(full.sprays.length);
  expect(full.sprays.length).toBeLessThan(300);
});

test("the sign and dry beds move only displaced saves from the previous landscape", () => {
  if (edition) return;
  const b = sample(false);
  lakeGarden(b);
  const centre = new Vector3(lakeWarning.x, 1.125, lakeWarning.z);
  expect(
    [...b.items.values()].some((p) =>
      p.matrices.some((m) => new Vector3().setFromMatrixPosition(m).distanceTo(centre) < 0.001),
    ),
  ).toBeTrue();
  for (const { x, z } of [...lakeBeds, ...willows, lakeWarning]) {
    const pose = {
      ...initial(),
      v: 1,
      layout: 6,
      landscape: 4,
      x,
      z,
      yaw: 0.65,
      visited: ["gate", "lake"],
      flying: false,
      altitude: 0,
    };
    expect(allowed(x, z)).toBeFalse();
    const safe = readSave(JSON.stringify(pose))!;
    expect(safe).toMatchObject({ visited: pose.visited, yaw: pose.yaw, altitude: 0 });
    expect(allowed(safe.x, safe.z)).toBeTrue();
    expect(Math.hypot(safe.x - x, safe.z - z)).toBeLessThan(1.4);
    expect(readSave(JSON.stringify({ ...pose, landscape: landscapeRevision }))).toBeUndefined();
    expect(readSave(JSON.stringify({ ...pose, x: 128, z: bridge.z }))).toMatchObject({
      x: 128,
      z: bridge.z,
    });
  }
});

test("the east bridge approach sees both warning lines between lions and above the handrail", () => {
  if (edition) return;
  // Eye position is shared by M008-02 and M009-03. Intersect the four
  // extreme viewing rays with the railing before testing the nearer posts.
  const { x, z, yaw } = lakeWarning;
  const eye = new Vector3(146.5, 1.785, bridge.z);
  const normal = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  expect(
    normal.dot(
      eye
        .clone()
        .sub(new Vector3(x, 1.125, z))
        .normalize(),
    ),
  ).toBeGreaterThan(0.8);
  for (const u of [-0.495, 0.495]) {
    const sx = x + u * Math.cos(yaw) + 0.046 * Math.sin(yaw);
    const sz = z - u * Math.sin(yaw) + 0.046 * Math.cos(yaw);
    for (const y of [0.799, 1.451]) {
      const hit = eye.clone().lerp(new Vector3(sx, y, sz), railOffset / (eye.z - sz));
      expect(hit.y - bridge.top(hit.x)).toBeGreaterThan(1.061);
      for (let i = 0; i <= bridgeBays; i++)
        expect(Math.abs(hit.x - bridge.start - bayWidth * i)).toBeGreaterThan(0.15);
    }
  }
});

test("the asphalt, two painted lines and stone strips follow the bridge pitch in every bay", () => {
  if (edition) return;
  for (const low of [true, false]) {
    const b = sample(low);
    crossing(b);
    const parts = [...b.items.values()];
    const asphalt = parts.find((p) => p.mat.name === "asphalt")!.matrices;
    const paving = parts.find((p) => p.mat.name === "paving")!.matrices;
    const paint = parts.find((p) => p.shape === "block" && p.mat.name === "plain")!.matrices;
    expect(asphalt.length).toBe(deck.length);
    for (const { x, y } of deck) {
      for (const side of [-1, 1]) {
        const lane = (m: (typeof asphalt)[number]) => Math.abs(m.elements[12]! - x) < 1e-4;
        const border = paint.find(
          (m) => lane(m) && Math.abs(m.elements[14]! - bridge.z - side * 1.17) < 1e-4,
        )!;
        const stone = paving.find(
          (m) => lane(m) && Math.abs(m.elements[14]! - bridge.z - side * 1.52) < 1e-4,
        )!;
        const edge = (m: (typeof asphalt)[number], dir: number) =>
          new Vector3(dir, 0.5, 0).applyMatrix4(m);
        expect(edge(border, 0).y).toBeGreaterThan(y);
        expect(edge(stone, 0).y).toBeGreaterThan(edge(border, 0).y);
        expect(
          Math.abs(stone.elements[14]! - bridge.z) + Math.abs(stone.elements[10]!) / 2,
        ).toBeLessThan(railOffset - railDepth / 2);
        for (const i of [-0.49, 0.49]) {
          const pt = edge(border, i);
          expect(Math.abs(pt.y - bridge.top(pt.x))).toBeLessThan(0.012);
        }
      }
    }
  }
});
