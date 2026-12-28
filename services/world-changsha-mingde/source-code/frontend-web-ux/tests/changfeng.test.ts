import { fileURLToPath } from "node:url";
import { test, expect } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createServer } from "vite";
import type { Journey } from "@libraries/xmu-traveler/journey";
import { split } from "../../development-automation/parts";
import { decodeChangfeng } from "../src/changfeng-transfer";
import { withChangfengHover } from "../src/changfeng-hover";

// Match the browser build's peer resolution. Bun alone follows the file:
// symlink out of this service and loses the service's Three.js installation.
async function rigModules() {
  const server = await createServer({
    configFile: false,
    envFile: false,
    root: fileURLToPath(new URL("../../../", import.meta.url)),
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    resolve: { dedupe: ["three"], preserveSymlinks: true },
    ssr: { noExternal: ["@libraries/xmu-traveler"] },
  });
  try {
    const { playerModel } = (await server.ssrLoadModule(
      "@libraries/xmu-traveler/player",
    )) as typeof import("@libraries/xmu-traveler/player");
    const { wingTrails } = (await server.ssrLoadModule(
      "@libraries/xmu-traveler/changfeng",
    )) as typeof import("@libraries/xmu-traveler/changfeng");
    return { playerModel, wingTrails };
  } finally {
    await server.close();
  }
}
const { playerModel, wingTrails } = await rigModules();
const glb = await readFile(new URL("../src/assets/changfeng.glb", import.meta.url));
const sha = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

test("the two network parts recover the exact Changfeng export from Siming 3ad30cc0ce04", async () => {
  const pieces = split(glb, "changfeng.glb");
  expect(pieces.map((p) => p.data.byteLength)).toEqual([96000, 75317]);
  const frame = Buffer.concat(pieces.map((p) => p.data));
  expect(sha(frame)).toBe("0530f3b844601a808401d7df569fce249aec6db7bdeb99ff6a8de6e79142d227");
  for (let i = 0; i < 2; i++) {
    const recovered = decodeChangfeng(frame);
    expect(Buffer.from(recovered).equals(glb)).toBe(true);
  }
  expect(sha(glb)).toBe("a1959dc4f82b8e4683ab556660c3be245411efe04fc9eefeb39a7b22dcaf16a9");
  const corrupted = Buffer.from(frame);
  corrupted[5] = 0;
  expect(() => decodeChangfeng(corrupted)).toThrow();
  expect(() => decodeChangfeng(pieces[1]!.data)).toThrow();
  expect(() => decodeChangfeng(frame.subarray(0, 17))).toThrow();
  const asset = await new GLTFLoader().parseAsync(new Uint8Array(glb).buffer, "");
  const materials = new Set<string>();
  let triangles = 0;
  asset.scene.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      expect(o.skeleton.bones).toHaveLength(43);
      materials.add((o.material as T.Material).name);
      triangles += o.geometry.index!.count / 3;
    }
  });
  expect(triangles).toBe(21300);
  expect(materials.size).toBe(14);
  for (const piece of ["Ion", "Core", "Silk", "Pearl", "Gilt"])
    expect(materials.has("CF " + piece)).toBe(true);
  for (const part of ["Wake", "Exhaust", "Vernier", "Hand", "Boot"])
    for (const side of ["_L", "_R"]) expect(asset.scene.getObjectByName(part + side)).toBeDefined();
  expect(asset.animations.map((a) => a.name).sort()).toEqual([
    "Bike",
    "Drop",
    "Glide",
    "Hover",
    "Idle",
    "Run",
    "Surf",
  ]);
});

test("Changfeng uses Siming's revised Hover and keeps the other clips and source bytes", async () => {
  const loader = new GLTFLoader();
  const source = new Uint8Array(glb).buffer;
  const original = await loader.parseAsync(source, "");
  const updated = await loader.parseAsync(withChangfengHover(source), "");
  expect(Buffer.from(source).equals(glb)).toBe(true);

  function clipHashes(animations: T.AnimationClip[]) {
    return Object.fromEntries(
      animations.map((clip) => {
        const hash = createHash("sha256");
        for (const track of clip.tracks) {
          const { name, times, values } = track;
          hash.update(
            JSON.stringify([name, track.getInterpolation(), times.length, values.length]),
          );
          for (const data of [times, values])
            hash.update(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
        }
        return [clip.name, hash.digest("hex")];
      }),
    );
  }

  expect(clipHashes(updated.animations)).toEqual({
    ...clipHashes(original.animations),
    // Parsed directly from Siming 56891bde81a5's full pilot GLB.
    Hover: "9aa80225149084c68629d2765405b925c2f4bfbadf167c9abe4cb8449f4f4fc8",
  });
});

test("Changfeng keeps its wing position at a momentary stop and resets its bank for pedalling", async () => {
  let rig: T.Group | undefined;
  let updates = 0;
  const actor = await playerModel(
    withChangfengHover(new Uint8Array(glb).buffer),
    (_hero, mount) => {
      rig = mount;
      return {
        finish() {},
        update(state) {
          updates++;
          if (state.mode === "fly") mount.rotation.z = 0.3;
        },
      };
    },
  );
  const j: Journey = {
    mode: "walk",
    feet: 0,
    heading: 0,
    altitude: 0,
    eye: { x: 20, z: -12, yaw: 0 },
    inAir: false,
    speed: 0,
    travelled: 0,
    bikeSteer: 0,
    wheelAngle: 0,
    crankAngle: 0,
  };
  expect(actor.update(j, 0)).toBe("Idle");
  j.speed = 5;
  j.travelled = 0.2;
  expect(actor.update(j, 0.04)).toBe("Run");
  j.mode = "fly";
  j.inAir = true;
  j.altitude = 11;
  j.feet = 11;
  j.speed = 35.15;
  expect(actor.update(j, 0.1)).toBe("Glide");
  j.speed = 0;
  expect(actor.update(j, 0.15)).toBe("Glide");
  expect(actor.update(j, 0.26)).toBe("Hover");
  expect(rig!.rotation.z).toBeCloseTo(0.3);
  j.inAir = false;
  j.feet = j.altitude = 0;
  j.mode = "bike";
  expect(actor.update(j, 0.3)).toBe("Bike");
  expect(rig!.rotation.z).toBe(0);
  j.mode = "walk";
  expect(actor.update(j, 0.34)).toBe("Idle");
  expect(updates).toBe(7);
  actor.root.updateWorldMatrix(true, true);
  actor.root.traverse((node) => {
    expect(node.matrixWorld.elements.every(Number.isFinite)).toBe(true);
  });
});

test("both wing tubes curve in a bank, reset after a jump and vanish when boost ends", () => {
  const rig = new T.Group();
  const tips = [-1, 1].map((side) => {
    const tip = new T.Object3D();
    tip.position.set(side * 1.8, 1.6, 0.5);
    rig.add(tip);
    return tip;
  });
  const trails = wingTrails(rig, tips);
  const mesh = rig.children.find((o) => o instanceof T.Mesh) as T.Mesh;
  const points = mesh.geometry.getAttribute("position");
  expect(points.count).toBe(2 * 14 * 6);
  const center = (side: number, row: number) => {
    const v = new T.Vector3();
    for (let i = 0; i < 6; i++)
      v.add(new T.Vector3().fromBufferAttribute(points, (side * 14 + row) * 6 + i));
    return v.divideScalar(6);
  };
  for (let i = 0; i <= 18; i++) {
    const a = i * 0.045;
    rig.rotation.set(0, a, 0.4 * a, "YXZ");
    rig.position.set(10 * Math.cos(a), 0, -10 * Math.sin(a));
    trails.update(i / 60, 1);
  }
  expect(mesh.visible).toBe(true);
  for (let side = 0; side < 2; side++) {
    const a = center(side, 0),
      b = center(side, 6),
      c = center(side, 13);
    expect(a.distanceTo(tips[side]!.position)).toBeLessThan(0.00001);
    expect(a.distanceTo(c)).toBeGreaterThan(3.2);
    expect(b.distanceTo(a.clone().lerp(c, 0.45))).toBeGreaterThan(0.03);
  }
  rig.position.z -= 100;
  trails.update(0.33, 1);
  for (let side = 0; side < 2; side++)
    expect(center(side, 0).distanceTo(center(side, 13))).toBeLessThan(1e-5);
  trails.update(0.36, 0);
  expect(mesh.visible).toBe(false);
});
