import { packMeshes, verifyMeshes } from "../mesh-pack";
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { districtMeshes, geometry } from "../../frontend-web-ux/geometry";
import { arrangeActor } from "../../frontend-web-ux/actor-layout";
import { bearing, options, distance, spawn } from "../../frontend-web-ux/places";
import { gates } from "../../frontend-web-ux/journeys";
import manifest from "../../../models/geometry.json";
const read = (name: string) => readFileSync(join(import.meta.dir, "../../../models", name));
const data = (name: string) => new Uint8Array(gunzipSync(read(name))).buffer;
test("NJU mesh, material and triangle streams derive from the pinned v1.0.0 scene", () => {
  expect(manifest.source).toBe("07c0b01eb54357dd338bc15bdfbdcc89a90e10d0be5f6add5b29a9089978440f");
  expect(manifest.scene).toStartWith("07 ");
  let count = 0;
  for (const record of manifest.resources) {
    const name = record.name + ".bin";
    expect(createHash("sha256").update(read(name)).digest("hex")).toBe(record.sha256);
    const source = new Uint8Array(data(name));
    const packed = packMeshes(source);
    verifyMeshes(source, packed);
    const bytes = packed.slice().buffer;
    const meshes = record.name === "campus" ? districtMeshes(bytes) : [geometry(bytes)];
    let triangles = 0;
    for (const mesh of meshes) {
      expect(mesh.attributes.position.count).toBe(mesh.attributes.swatch.count);
      expect(Number.isFinite(mesh.boundingSphere!.radius)).toBe(true);
      triangles += mesh.index!.count / 3;
      mesh.dispose();
    }
    expect(triangles).toBe(record.triangles);
    if (record.name !== "campus") count += triangles;
  }
  expect(count).toBeGreaterThan(3600000);
});
test("byte-lane transform restores both rigs and animation tracks bit for bit", () => {
  for (const suit of ["egret", "lanyu"]) {
    const actor = read(suit + ".glb"),
      packed = arrangeActor(new Uint8Array(actor), false);
    expect(Bun.gzipSync(packed).length).toBeLessThan(Bun.gzipSync(actor).length);
    expect(Buffer.from(arrangeActor(packed, true)).equals(actor)).toBe(true);
  }
});
test("all marked landings are outdoors and the shuttle can pass at half-metre spacing", () => {
  const cells = 768 * 672;
  const maps = Array.from(
    { length: 16 },
    (_, id) => new Uint8Array(data("nav-" + (id >> 2) + (id % 4) + ".bin")),
  );
  const legal = (x: number, z: number, drive = false) => {
    const i = Math.round(1536 + 2 * x),
      j = Math.round(1344 + 2 * z);
    const k = (j % 672) * 768 + (i % 768);
    const mask = maps[Math.floor(i / 768) * 4 + Math.floor(j / 672)];
    const set = (b: number) => !!(mask[b >> 3] & (1 << (b & 7)));
    const height = mask[cells / 4 + (j % 672 >> 1) * 384 + (i % 768 >> 1)] / 2;
    return !set(k) && (drive ? !set(k + cells) : height < 2);
  };
  for (const p of options) {
    const at = p.landing!;
    const yaw = p.framing?.yaw ?? bearing(at, p);
    // Guard the whole follow-camera boom and the first two metres of a walk.
    // The browser loads rounded poses, which can hit a different grid cell.
    for (let reach = -4.5; reach <= 2; reach += 0.25) {
      const x = at.x + Math.sin(yaw) * reach;
      const z = at.z - Math.cos(yaw) * reach;
      expect(legal(x, z), p.name + " at " + reach + " m").toBe(true);
    }
  }
  for (let z = spawn.z; z >= gates[2].z; z -= 0.5)
    expect(legal(spawn.x, z, true), String(z)).toBe(true);
});
test("author tracks keep original lengths and independent eyes and targets", () => {
  for (const [kind, meters] of [
    ["flight", 1932],
    ["walk", 3527],
  ] as const) {
    const path = new Float32Array(data("tour-" + kind + ".bin"));
    expect(path.length % 6).toBe(0);
    expect(path.every(Number.isFinite)).toBe(true);
    const spot = (i: number) => ({ x: path[i], z: path[i + 2] });
    let length = 0;
    for (let k = 0; k < path.length; k += 6) {
      if (k) length += distance(spot(k - 6), spot(k));
      expect(distance(spot(k), spot(k + 3))).toBeGreaterThan(0);
    }
    expect(Math.abs(length - meters)).toBeLessThan(1);
  }
});
