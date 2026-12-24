import { test, expect } from "bun:test";
import { readFile } from "node:fs/promises";
import { SkinnedMesh, type Object3D, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { suits, suitLod, lodPath } from "../suit-lod";
import { split } from "../parts";

function meshes(root: Object3D) {
  const result: SkinnedMesh[] = [];
  root.traverse((node) => {
    if (node instanceof SkinnedMesh) result.push(node);
  });
  return result;
}
for (const suit of suits)
  test(
    suit +
      " first frame reproduces two parts with the same joints, materials and motions as the original",
    async () => {
      const path = lodPath(suit);
      const [file, generated] = await Promise.all([readFile(path), suitLod(suit)]);
      expect(file.equals(generated)).toBeTrue();
      expect(split(file, suit + "-lite.glb")).toHaveLength(2);
      const loader = new GLTFLoader();
      const read = (p: string) =>
        Bun.file(p)
          .arrayBuffer()
          .then((bytes) => loader.parseAsync(bytes, ""));
      const [a, b] = await Promise.all([read(path.replace("-lite.glb", ".glb")), read(path)]);
      expect(b.animations.map((c) => c.name).sort()).toEqual([
        "Bike",
        "Glide",
        "Hover",
        "Idle",
        "Run",
      ]);
      expect(b.animations.map((c) => c.tracks)).toEqual(a.animations.map((c) => c.tracks));
      const original = meshes(a.scene),
        lite = meshes(b.scene);
      expect(lite.map((m) => m.name)).toEqual(original.map((m) => m.name));
      expect(lite.length).toBeGreaterThan(2);
      const normal = new Vector3();
      for (const [i, mesh] of lite.entries()) {
        const source = original[i]!;
        expect(mesh.skeleton.bones.map((b) => b.name)).toEqual(
          source.skeleton.bones.map((b) => b.name),
        );
        expect(mesh.skeleton.boneInverses).toEqual(source.skeleton.boneInverses);
        expect(mesh.bindMatrix).toEqual(source.bindMatrix);
        expect(Array.isArray(mesh.material)).toBeFalse();
        expect((mesh.material as { name: string }).name).toBe(
          (source.material as { name: string }).name,
        );
        const geo = mesh.geometry,
          weights = geo.getAttribute("skinWeight"),
          indices = geo.getAttribute("skinIndex");
        expect(geo.index!.count).toBeLessThan(source.geometry.index!.count);
        let bad = 0;
        for (let j = 0; j < indices.count; j++) {
          const length = normal.fromBufferAttribute(geo.getAttribute("normal"), j).length();
          const sum = weights.getX(j) + weights.getY(j) + weights.getZ(j) + weights.getW(j);
          if (
            !Number.isFinite(length) ||
            Math.abs(length - 1) > 0.008 ||
            Math.abs(sum - 1) > 0.005 ||
            !mesh.skeleton.bones[indices.getX(j)]
          )
            bad++;
        }
        expect(bad).toBe(0);
      }
    },
  );
