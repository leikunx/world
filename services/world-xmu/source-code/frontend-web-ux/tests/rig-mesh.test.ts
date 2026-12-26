import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { cockpitGeometry, disposeRig, rigMesh } from "../src/pages/home/rig-mesh";

test("cockpit triangles retain 32-bit indices, grouped surfaces and mixed arm weights", () => {
  const geometry = new T.BufferGeometry();
  const count = 65540;
  const joints = new T.Uint8BufferAttribute(new Uint8Array(count * 4), 4);
  const weights = new T.Float32BufferAttribute(new Float32Array(count * 4), 4);
  for (const v of [3, 4, 5, 65537, 65538, 65539]) {
    joints.setXYZW(v, 0, 1, 2, 0);
    weights.setXYZW(v, 0.42, 0.31, 0.27, 0);
  }
  geometry.setAttribute("skinIndex", joints);
  geometry.setAttribute("skinWeight", weights);
  geometry.setIndex([0, 1, 2, 3, 4, 5, 65537, 65538, 65539]);
  geometry.addGroup(0, 6, 1);
  geometry.addGroup(6, 3, 2);
  const bones = ["Chest", "Forearm_L", "Hand_L"].map((name) => {
    const bone = new T.Bone();
    bone.name = name;
    return bone;
  });
  const material = new T.MeshStandardMaterial();
  const mesh = new T.SkinnedMesh(geometry, material);
  mesh.bind(new T.Skeleton(bones));

  const arms = cockpitGeometry(mesh);
  expect(arms.index?.array).toEqual(new Uint32Array([3, 4, 5, 65537, 65538, 65539]));
  expect(arms.groups).toEqual([
    { start: 0, count: 3, materialIndex: 1 },
    { start: 3, count: 3, materialIndex: 2 },
  ]);
  expect(arms.getAttribute("skinWeight")).toBe(weights);
  arms.dispose();
  geometry.dispose();
  material.dispose();
});

test("legacy Egret and Changfeng keep their own joints and restore full geometry after cockpit view", async () => {
  const loader = new GLTFLoader();
  for (const name of ["Egret", "Changfeng"]) {
    const path = new URL("../public/assets/" + name.toLowerCase() + ".glb", import.meta.url);
    const { scene } = await loader.parseAsync(await Bun.file(path).arrayBuffer(), "");
    const suit = rigMesh(scene, name);
    const full = new Map<T.SkinnedMesh, T.BufferGeometry>();
    scene.traverse((child) => {
      if (child instanceof T.SkinnedMesh) full.set(child, child.geometry);
    });

    suit.view(true);
    const parts = [...full.keys()];
    expect(parts.some((mesh) => mesh.visible)).toBe(true);
    expect(parts.some((mesh) => !mesh.visible)).toBe(true);
    expect(parts.every((mesh) => mesh.geometry !== full.get(mesh))).toBe(true);

    suit.releaseArms();
    expect(parts.every((mesh) => mesh.visible && mesh.geometry === full.get(mesh))).toBe(true);
    disposeRig(scene);
  }
});
