import { expect, test } from "bun:test";
import { NodeIO, type Document } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { characters } from "../../backend-service/characters";
import { packGeometry } from "../../frontend-web-ux/src/shared/geometry-transfer";
import { partBytes } from "../../frontend-web-ux/src/shared/parts";
import { avatarLod } from "../avatar-lod";

const source = (id: string) =>
  Bun.file(new URL("../../frontend-web-ux/public/assets/" + id + ".glb", import.meta.url));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

function checkRig(model: Document, suit = false) {
  const root = model.getRoot();
  expect(
    root
      .listAnimations()
      .map((clip) => clip.getName())
      .sort(),
  ).toEqual([
    "Bike",
    "Drop",
    "Glide",
    "Hover",
    "Idle",
    "Run",
    "Surf",
    ...(suit ? ["Touch", "Walk"] : []),
  ]);
  expect(root.listSkins()).toHaveLength(1);
  const joints = root
    .listSkins()[0]!
    .listJoints()
    .map((bone) => bone.getName());
  for (const name of ["Head", "Pelvis", "Torso", "Jet_L", "Jet_R", "Boot_L", "Boot_R"])
    expect(joints).toContain(name);
  expect(root.listMeshes()).toHaveLength(1);
  const parts = root.listMeshes()[0]!.listPrimitives();
  const materials = new Set(parts.map((part) => part.getMaterial()?.getName()));
  for (const dye of ["Main", "Accent", "Trim"]) expect(materials.has(dye)).toBe(true);
  for (const part of parts) {
    const count = part.getAttribute("POSITION")!.getCount();
    for (const semantic of ["NORMAL", "JOINTS_0", "WEIGHTS_0"])
      expect(part.getAttribute(semantic)?.getCount()).toBe(count);
  }
  return parts;
}

// The original heavy mech has its own joints, paint and hover tests.
for (const id of Object.keys(characters).filter((id) => id !== "changfeng")) {
  test(id + " has the expected animations, surfaces and self-contained hair texture", async () => {
    const model = await io.readBinary(await source(id).bytes());
    const root = model.getRoot();
    const parts = checkRig(model, id === "ironman");
    if (id === "ironman") {
      for (const a of root.listAccessors())
        expect(a.getArray()?.every(Number.isFinite), a.getName()).toBe(true);
      for (const part of parts) {
        const propagation = part.getAttribute("TEXCOORD_0")!;
        expect(propagation.getCount()).toBe(part.getAttribute("POSITION")!.getCount());
        expect(propagation.getMin([])[0]).toBeGreaterThan(17 / 72);
        expect(propagation.getMax([])[0]).toBeLessThan(1);
      }
    }
    const mapped = parts.filter((part) => part.getMaterial()?.getBaseColorTexture());
    expect(mapped).toHaveLength(1);
    const hair = mapped[0]!;
    expect(hair.getMaterial()?.getName()).toBe("Hair");
    expect(hair.getAttribute("TEXCOORD_0")?.getCount()).toBe(
      hair.getAttribute("POSITION")!.getCount(),
    );
    if (id === "ironman") {
      expect(hair.getMaterial()?.getBaseColorTextureInfo()?.getTexCoord()).toBe(1);
      expect(hair.getAttribute("TEXCOORD_1")?.getCount()).toBe(
        hair.getAttribute("POSITION")!.getCount(),
      );
    }
    expect(hair.getAttribute("COLOR_0")).toBeTruthy();
    expect(root.listTextures()).toHaveLength(1);
    expect(root.listTextures()[0]!.getSize()).toEqual([256, 64]);
    expect(root.listTextures()[0]!.getURI()).toBe("");
  });
}

test("the opening pilot keeps the rig within two transfers without decoding images", async () => {
  const pilot = await source("lanyu").arrayBuffer();
  const full = await io.readBinary(new Uint8Array(pilot));
  const reduced = await avatarLod(pilot);
  const model = await io.readBinary(new Uint8Array(reduced));
  const parts = checkRig(model);
  expect(model.getRoot().listTextures()).toBeEmpty();
  expect(parts.every((part) => !part.getAttribute("TEXCOORD_0"))).toBe(true);
  const hair = parts.find((part) => part.getMaterial()?.getName() === "Hair")!;
  expect(hair.getAttribute("COLOR_0")).toBeTruthy();
  expect(hair.getMaterial()!.getExtension("KHR_materials_anisotropy")).toBeNull();
  // Keep every motion and timestamp, including the rotations used while
  // aiming the arms or steering. Decode through the glTF accessor API.
  let largestError = 0;
  let keys = 0;
  for (const [i, clip] of model.getRoot().listAnimations().entries()) {
    const original = full.getRoot().listAnimations()[i]!;
    expect(clip.getName()).toBe(original.getName());
    expect(clip.listChannels()).toHaveLength(original.listChannels().length);
    for (const [j, channel] of clip.listChannels().entries()) {
      const old = original.listChannels()[j]!;
      const s = channel.getSampler()!;
      expect(channel.getTargetPath()).toBe(old.getTargetPath());
      expect(channel.getTargetNode()?.getName()).toBe(old.getTargetNode()?.getName());
      expect(s.getInput()!.getArray()).toEqual(old.getSampler()!.getInput()!.getArray());
      const before = old.getSampler()!.getOutput()!;
      const after = s.getOutput()!;
      if (channel.getTargetPath() !== "rotation" || s.getInterpolation() === "CUBICSPLINE") {
        expect(after.getArray()).toEqual(before.getArray());
        continue;
      }
      expect(after.getArray()).toBeInstanceOf(Int16Array);
      expect(after.getNormalized()).toBe(true);
      expect(after.getCount()).toBe(before.getCount());
      for (let k = 0; k < before.getCount(); k++) {
        const a = before.getElement(k, []);
        const b = after.getElement(k, []);
        for (let axis = 0; axis < 4; axis++)
          largestError = Math.max(largestError, Math.abs(a[axis]! - b[axis]!));
        keys++;
      }
    }
  }
  expect(keys).toBeGreaterThan(3000);
  expect(largestError).toBeLessThan(0.000016);
  const frame = Bun.zstdCompressSync(new Uint8Array(packGeometry(reduced)), { level: 19 });
  expect(frame.byteLength).toBeLessThanOrEqual(2 * partBytes);
  // Leave room for the renderer and gate within the mobile first frame.
  expect(frame.byteLength).toBeLessThan(150_000);
});
