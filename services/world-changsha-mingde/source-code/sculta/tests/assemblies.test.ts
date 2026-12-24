import { expect, test } from "bun:test";
import { NodeIO } from "@gltf-transform/core";
import { Matrix4, Quaternion, Euler, Vector3 } from "three";
import { loadSculta } from "sculta-3d";
import { assembly, type Component } from "../assemblies";
import { resolve } from "node:path";
import sharp from "sharp";

// Non-uniform scaling, a beam with a compound rotation, an off-centre mesh,
// repeated components and singleton instance names all need to survive the trip.
test("a standalone Sculta assembly opens in a fresh session and preserves every transform", async () => {
  const parts: Component[] = ["archband", "archband", "lionBody", "jamb"].map((shape, i) => ({
    shape,
    color: "ad795f",
    finish: "brick",
    matrix: new Matrix4()
      .compose(
        new Vector3(5.44 * i, 1.2 + i, -4.1),
        new Quaternion().setFromEuler(new Euler(i * 0.15, Math.PI * 0.5, i * 1.23, "YXZ")),
        new Vector3(1.77, 2.15, 0.16),
      )
      .toArray(),
  }));
  const { code, glb, maxError } = await assembly("sample", parts);
  expect(maxError).toBeLessThan(1e-5);
  const session = (await loadSculta()).createSession();
  try {
    expect(session.eval(code, { unit: "m", strict: true }).ok).toBeTrue();
    const second = session.exportSceneBytes("glb").slice();
    expect(Buffer.from(second).equals(glb)).toBeTrue();
    const doc = await new NodeIO().readBinary(second);
    const names = doc
      .getRoot()
      .listNodes()
      .filter((n) => n.getMesh())
      .map((n) => n.getName());
    expect(names.sort()).toEqual([
      "archband_brick_ad795f_0",
      "archband_brick_ad795f_1",
      "jamb_brick_ad795f",
      "lionBody_brick_ad795f",
    ]);
  } finally {
    session.free();
  }
}, 15000);

test("each model plate contains three populated orthographic views and a scale block", async () => {
  const root = resolve(import.meta.dir, "../../frontend-web-ux/src/assets");
  for (const [id, x, y] of [
    ["gate", 1830, 800],
    ["clock", 1740, 790],
    ["library", 1620, 640],
    ["gym", 1140, 425],
  ] as const) {
    const sheet = sharp(resolve(root, "ortho-" + id + ".webp"));
    const { data, info } = await sheet
      .clone()
      .greyscale()
      .resize(600, 360, { fit: "inside" })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const meta = await sheet.metadata();
    expect([meta.width, meta.height]).toEqual([2400, 1440]);
    expect(info.channels).toBe(1);
    const regions = [0, 0, 0, 0];
    for (const [i, grey] of data.entries()) {
      if (grey > 180) continue;
      const side = 4 * (i % info.width) > x;
      const bottom = 4 * Math.floor(i / info.width) > y;
      const quadrant = Number(side) + 2 * Number(bottom);
      regions[quadrant] = regions[quadrant]! + 1;
    }
    expect(regions[0]!, id + " front").toBeGreaterThan(2500);
    expect(regions[1]!, id + " left").toBeGreaterThan(650);
    expect(regions[2]!, id + " roof").toBeGreaterThan(9000);
    expect(regions[3]!, id + " scale").toBeGreaterThan(130);
  }
});

test("the exported north-up placements detect a pillar or roof placed in the gate approach", async () => {
  const { auditClearance } = await import("../clearance");
  const { theta } = await import("../../frontend-web-ux/src/site");
  function pillar(x: number, y: number): Component {
    const matrix = new Matrix4()
      .makeScale(0.92, 3.4, 0.92)
      .setPosition(x, y, -34)
      .premultiply(new Matrix4().makeRotationY(-theta));
    return {
      zone: "entry",
      shape: "pillar",
      color: "888888",
      finish: "plain",
      matrix: matrix.toArray(),
    };
  }
  expect(auditClearance([pillar(99, 1.7)])).toBe(1);
  expect(() => auditClearance([pillar(172, 1.7)])).toThrow("Can walk through entry");
  expect(() => auditClearance([pillar(172, 10)])).toThrow("Can land through entry");
});
