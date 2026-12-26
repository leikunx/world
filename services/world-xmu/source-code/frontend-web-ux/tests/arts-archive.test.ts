import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { getBounds, NodeIO } from "@gltf-transform/core";
import { fileURLToPath } from "node:url";
import { base, north } from "../src/pages/home/arts/axes";

const at = (file: string) => new URL("../../../models/074-艺术学院/" + file, import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(at(file), "utf8"));

test("074 · verify the two editable sources, same five cameras per group and all labelled plates", () => {
  const manifest = read("manifest.json");
  expect(Object.keys(manifest.projection_pairs)).toEqual(["074", "west", "school", "sea"]);
  const files: Record<string, { bytes: number; sha256: string }> = manifest.files;
  for (const [name, receipt] of Object.entries(files)) {
    const bytes = readFileSync(at(name));
    expect(bytes.byteLength, name).toBe(receipt.bytes);
    expect(createHash("sha256").update(bytes).digest("hex"), name).toBe(receipt.sha256);
  }
  for (const file of ["arts-white.blend", "arts-detail.blend", "arts.glb"])
    expect(files[file]).toBeDefined();
  for (const id of Object.keys(manifest.projection_pairs)) {
    const { source: whiteFile, ...white } = read("white-" + id + "/views.json");
    const { source: detailFile, ...detail } = read("detail-" + id + "/views.json");
    expect([whiteFile, detailFile]).toEqual(["../arts-white.blend", "../arts-detail.blend"]);
    expect(white).toEqual(detail);
    expect(detail.metres_per_unit).toBe(1);
    expect(Object.keys(detail.views)).toEqual(["front", "back", "left", "right", "top"]);
    const labels = ["正面图", "背面图", "左侧图", "右侧图", "俯视图"];
    for (const [i, dir] of Object.keys(detail.views).entries()) {
      const view = detail.views[dir];
      expect(view.label).toBe(labels[i]!);
      expect(view.caption_height).toBeGreaterThan(0);
      for (const stage of ["white", "detail"])
        expect(files[stage + "-" + id + "/" + view.labelled]).toBeDefined();
    }
  }
});

test("074 · re-open the full GLB, check the Blender to Y-up transform, colour and normals", async () => {
  const plan = read("exports.json").arts;
  const scene = (await new NodeIO().read(fileURLToPath(at("arts.glb")))).getRoot().listScenes()[0]!;
  const nodes = scene.listChildren();
  expect(nodes.map((n) => n.getName()).sort()).toEqual([...plan.names].sort());
  expect(nodes.length).toBe(plan.objects);
  const { min, max } = getBounds(scene);
  const [a, b] = plan.bounds;
  expect(min).toEqual([a[0], a[2], -b[1]]);
  expect(max).toEqual([b[0], b[2], -a[1]]);
  expect(base + min[1]!).toBeCloseTo(16.4, 1);
  expect(north.x + max[0]!).toBeLessThan(542);
  expect(north.z + max[2]!).toBeGreaterThan(430);
  let triangles = 0,
    deviation = 0;
  const v = [0, 0, 0];
  for (const node of nodes)
    for (const mesh of node.getMesh()!.listPrimitives()) {
      const pos = mesh.getAttribute("POSITION")!;
      const normals = mesh.getAttribute("NORMAL")!;
      expect(normals.getCount()).toBe(pos.getCount());
      expect(mesh.getAttribute("COLOR_0")!.getCount()).toBe(pos.getCount());
      const count = mesh.getIndices()!.getCount();
      expect(count % 3).toBe(0);
      triangles += count / 3;
      for (let k = 0; k < pos.getCount(); k++) {
        normals.getElement(k, v);
        deviation = Math.max(deviation, Math.abs(1 - Math.hypot(v[0]!, v[1]!, v[2]!)));
      }
    }
  expect(triangles).toBe(plan.triangles);
  expect(deviation).toBeLessThan(0.00001);
});
