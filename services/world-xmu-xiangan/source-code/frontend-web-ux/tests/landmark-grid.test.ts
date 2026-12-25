import { expect, test } from "bun:test";
import {
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  OrthographicCamera,
  Raycaster,
  Vector3,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { dewangDetails, landmarkDetails } from "../landmark-details";
import { packDewang } from "../../development-automation/dewang-instances";
import { gridCamera, flipGridRows } from "../capture";
import { landmarkFiles } from "../landmark-files";
import { expanded } from "../../development-automation/reference-grid";

test("in-place capture preserves all RGBA bytes of the original vertical flip", () => {
  const pixels = new Uint8Array(1024 * 4096);
  for (let i = 0; i < pixels.length; i++) pixels[i] = (i ^ (i >>> 12) ^ (i >>> 16)) & 255;
  const expected = Buffer.alloc(pixels.length);
  for (let j = 0; j < 1024; j++)
    expected.set(pixels.subarray(j * 4096, (j + 1) * 4096), (1023 - j) * 4096);
  flipGridRows(pixels, new Uint8Array(4096));
  expect(expected.equals(pixels)).toBe(true);
});

test("packed Dewang detail preserves every Sculta fitting and its material", async () => {
  const raw = await Bun.file(
    new URL("../../../models/Dewang-v4-detail.glb", import.meta.url),
  ).arrayBuffer();
  const packed = packDewang(Buffer.from(raw));
  const loader = new GLTFLoader();
  const reference = dewangDetails((await loader.parseAsync(raw, "")).scene);
  const built = (await loader.parseAsync(Uint8Array.from(packed).buffer, "")).scene;
  expect(dewangDetails(built)).toBe(built);
  const a = new Matrix4(),
    b = new Matrix4();
  for (const mesh of reference.children as InstancedMesh[]) {
    const result = built.getObjectByName(mesh.name) as InstancedMesh;
    expect(result.count).toBe(mesh.count);
    expect(result.geometry.index!.array).toEqual(mesh.geometry.index!.array);
    for (const attr of ["normal", "position"])
      expect(result.geometry.getAttribute(attr).array).toEqual(
        mesh.geometry.getAttribute(attr).array,
      );
    const mat = mesh.material as MeshStandardMaterial;
    expect(result.material).toMatchObject({
      color: mat.color,
      roughness: mat.roughness,
      metalness: mat.metalness,
    });
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, a);
      result.getMatrixAt(i, b);
      expect(Math.max(...a.elements.map((v, j) => Math.abs(v - b.elements[j])))).toBeLessThan(
        0.00001,
      );
    }
  }
});

test("46 z19 batches select every landmark once or more without leaking visibility", async () => {
  const details = new Group(),
    shell = new Group();
  const reads: string[] = [];
  const load = landmarkDetails(details, (name) => {
    reads.push(name);
    return Bun.file(new URL("../../../models/" + name, import.meta.url)).arrayBuffer();
  });
  const batches = new Set(
    expanded.map(({ id }) => {
      const [, x, y] = id.split("-").map(Number);
      return [x - (x % 4), y - ((y - 251257) % 4)].join("-");
    }),
  );
  expect(batches.size).toBe(46);
  const seen = new Set<string>();
  for (const batch of batches) {
    const [x, y] = batch.split("-").map(Number);
    const apply = await load.prepareGrid(gridCamera(x, y), [shell]);
    const restore = apply();
    for (const child of details.children) if (child.visible) seen.add(child.name);
    expect(shell.visible).toBe(!details.getObjectByName("KunluanDetails")?.visible);
    restore();
    expect(shell.visible).toBe(true);
    expect(details.children.every((o) => !o.visible)).toBe(true);
  }
  expect(seen.size).toBe(Object.keys(landmarkFiles).length);
  expect(reads.sort()).toEqual(Object.values(landmarkFiles).flat().sort());
});

test("grid loads local V4 fittings, preserves the doorway and restores player visibility", async () => {
  const details = new Group();
  const load = landmarkDetails(details, (name) =>
    Bun.file(new URL("../../../models/" + name, import.meta.url)).arrayBuffer(),
  );
  const camera = new OrthographicCamera(-20, 20, 20, -20, 0.1, 8000);
  camera.position.set(-71, 2600, 89);
  camera.lookAt(-71, 0, 89);
  camera.updateMatrixWorld();
  const apply = await load.prepareGrid(camera, []);
  const library = details.getObjectByName("DewangDetails")!;
  expect(library.visible).toBe(false);
  const restore = apply();
  expect(library.visible).toBe(true);
  expect(library.children.length).toBe(4);
  expect(
    Object.fromEntries(library.children.map((o) => [o.name, (o as InstancedMesh).count])),
  ).toEqual({ detail_bronze: 1258, detail_glass: 384, detail_stone: 768, detail_trim: 768 });
  details.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(-67, 21.37, 138), new Vector3(0, 0, -1), 0, 12.5);
  expect(ray.intersectObject(library, true)).toHaveLength(0);
  restore();
  expect(library.visible).toBe(false);
});
