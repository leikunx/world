import { expect, test } from "bun:test";
import { NodeIO, type Document } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { characters } from "../../backend-service/characters";
import { expandModel } from "../../frontend-web-ux/src/shared/expand-model";
import { packGeometry } from "../../frontend-web-ux/src/shared/geometry-transfer";
import { packPilot, unpackPilot } from "../../frontend-web-ux/src/shared/pilot-transfer";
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
  const frame = Bun.zstdCompressSync(new Uint8Array(packPilot(reduced.slice(0))), { level: 19 });
  expect(frame.byteLength).toBeLessThan(120_000);
  const result = expandModel({
    buffer: new Uint8Array(frame).buffer,
    raw: reduced.byteLength,
    encoding: "lanyu-lite",
  });
  expect(Buffer.from(result).equals(Buffer.from(reduced))).toBe(true);
  expect(frame.byteLength).toBeLessThanOrEqual(2 * partBytes);
  // Leave room for the renderer and gate within the mobile first frame.
  expect(frame.byteLength).toBeLessThan(150_000);
});

test("opening pilot keeps signed zero, large axis jumps and shared accessors exactly", () => {
  const primitive = { attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 };
  const header = JSON.stringify({
    meshes: [{ primitives: [primitive, primitive] }],
    animations: [{ samplers: [{ output: 3 }, { output: 3 }] }],
    accessors: [
      { bufferView: 0, type: "VEC3", count: 3, componentType: 5126 },
      { bufferView: 1, type: "VEC3", count: 3, componentType: 5120 },
      { bufferView: 2, type: "SCALAR", count: 4, componentType: 5123 },
      { bufferView: 3, type: "VEC4", count: 2, componentType: 5122 },
    ],
    bufferViews: [
      { byteLength: 36, byteStride: 12 },
      { byteOffset: 36, byteLength: 12, byteStride: 4 },
      { byteOffset: 48, byteLength: 8 },
      { byteOffset: 56, byteLength: 16 },
    ],
  });
  const padded = header.padEnd(Math.ceil(header.length / 4) * 4);
  const start = 28 + padded.length;
  const fixture = new ArrayBuffer(start + 72);
  new DataView(fixture).setUint32(12, padded.length, true);
  new Uint8Array(fixture, 20, padded.length).set(new TextEncoder().encode(padded));
  const edge = 32767 / 2048;
  const xyz = new Float32Array(fixture, start, 9);
  xyz.set([-edge, -0, 0, edge, edge, -edge, 0, -edge, edge]);
  new Int8Array(fixture, start + 36, 12).set([
    127, -128, -1, 0, -128, 127, 126, 42, 0, -127, 127, 9,
  ]);
  new Uint16Array(fixture, start + 48, 4).set([65535, 0, 32768, 65534]);
  new Int16Array(fixture, start + 56, 8).set([-32768, 32767, 0, 42, 32767, -32768, -42, -1]);
  const packed = packPilot(fixture.slice(0));
  expect(Buffer.from(packed).equals(Buffer.from(fixture))).toBe(false);
  expect(Buffer.from(unpackPilot(packed)).equals(Buffer.from(fixture))).toBe(true);
  for (const value of [1 / 4096, -16, 16, Infinity, NaN]) {
    xyz[0] = value;
    expect(() => packPilot(fixture.slice(0))).toThrow("Unexpected Lanyu position");
  }
});

test("fitting-room previews keep the animated rig and paint channels in a small transfer", async () => {
  const sizes: Record<string, number> = {};
  for (const id of Object.keys(characters)) {
    if (id === "changfeng" || id === "ironman" || id === "lanyu") continue;
    const file = await source(id).arrayBuffer();
    const preview = await avatarLod(file, "preview");
    const full = (await io.readBinary(new Uint8Array(file))).getRoot();
    const light = (await io.readBinary(new Uint8Array(preview))).getRoot();
    expect(
      light
        .listAnimations()
        .map((clip) => clip.getName())
        .sort(),
    ).toEqual(["Hover", "Idle"]);
    expect(light.listTextures()).toBeEmpty();
    expect(
      light
        .listSkins()[0]!
        .listJoints()
        .map((node) => node.getName()),
    ).toEqual(
      full
        .listSkins()[0]!
        .listJoints()
        .map((node) => node.getName()),
    );
    const primitives = light.listMeshes()[0]!.listPrimitives();
    expect(primitives.map((part) => part.getMaterial()?.getName())).toEqual(
      full
        .listMeshes()[0]!
        .listPrimitives()
        .map((part) => part.getMaterial()?.getName()),
    );
    for (const part of primitives) {
      const count = part.getAttribute("POSITION")!.getCount();
      expect(count).toBeGreaterThanOrEqual(3);
      for (const semantic of ["NORMAL", "JOINTS_0", "WEIGHTS_0"])
        expect(part.getAttribute(semantic)?.getCount()).toBe(count);
    }
    const bytes = Bun.zstdCompressSync(new Uint8Array(packGeometry(preview)), { level: 19 });
    sizes[id] = bytes.byteLength;
  }
  expect(Object.keys(sizes)).toHaveLength(10);
  expect(Math.max(...Object.values(sizes))).toBeLessThan(150_000);
});
