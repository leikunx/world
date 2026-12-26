import { expect, test } from "bun:test";
import { resolve } from "node:path";
import { compile, massing, libraries, target, source } from "../compile";
import { sheet } from "../sheets";
import { NodeIO } from "@gltf-transform/core";
import index from "../../../data/survey/seedream/index.json";

test("white massing uses all mapped closed outlines with their original ids", async () => {
  expect(await Bun.file(source("mingde")).text()).toBe(massing());
  const doc = await new NodeIO().read(target("mingde"));
  const names = doc
    .getRoot()
    .listNodes()
    .map((n) => n.getName());
  expect(names.filter((n) => n.startsWith("w"))).toHaveLength(17);
  expect(names).toContain("w470178164");
});
for (const name of libraries)
  test(name + " has a strict and reproducible watertight Sculta export", async () => {
    const { bytes, count } = await compile(name);
    expect(count).toBeGreaterThanOrEqual(
      { mingde: 20, architecture: 22, lakeside: 5, sports: 7 }[name],
    );
    expect(Buffer.from(bytes).equals(await Bun.file(target(name)).bytes())).toBe(true);
  });
test("approved Seedream sheets keep source hashes and framing", async () => {
  expect(index.model).toBe("Seedream 5.5");
  expect(index.images.map((i) => i.id).sort()).toEqual(["clock", "gate", "gym", "library"]);
  for (const { id } of index.images) {
    const derivative = await sheet(id);
    const file = resolve(import.meta.dir, "../../frontend-web-ux/src/assets", id + ".webp");
    expect(derivative.equals(await Bun.file(file).bytes())).toBe(true);
  }
}, 20000);

async function whiteShell(id: string) {
  const { Ray, Vector3 } = await import("three");
  const { c, s } = await import("../../frontend-web-ux/src/site");
  const doc = await new NodeIO().read(target("mingde"));
  const shell = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === id)!;
  const mesh = shell.getMesh()!.listPrimitives()[0]!;
  const pos = mesh.getAttribute("POSITION")!;
  const indices = mesh.getIndices();
  const v = (i: number) =>
    new Vector3().fromArray(pos.getElement(indices ? indices.getScalar(i) : i, []));
  const faces = indices?.getCount() ?? pos.getCount();
  return (x: number, y: number, z: number, axis: "east" | "up" | "south") => {
    const ray = new Ray(
      new Vector3(c * x - s * z, y, s * x + c * z),
      axis === "up"
        ? new Vector3(0, 1, 0)
        : axis === "east"
          ? new Vector3(c, 0, s)
          : new Vector3(-s, 0, c),
    );
    const hit = new Vector3();
    let nearest = Infinity;
    for (let i = 0; i < faces; i += 3) {
      if (ray.intersectTriangle(v(i), v(i + 1), v(i + 2), false, hit))
        nearest = Math.min(nearest, hit.distanceTo(ray.origin));
    }
    return nearest;
  };
}

test("the white Sculta solid has two through-openings below intact residence bridges", async () => {
  const { residenceLinks } = await import("../../frontend-web-ux/src/fixtures");
  const { linkSection } = await import("../../frontend-web-ux/src/gallery-plan");
  const hits = await whiteShell("w470178182");
  for (const link of residenceLinks) {
    const [x, z, w] = link;
    const { clearance } = linkSection(link);
    for (const offset of [-3, 0, 3]) {
      expect(hits(x - w, 1.7, z + offset, "east")).toBe(Infinity);
      expect(hits(x - w, clearance + 0.1, z + offset, "east")).toBeLessThan(w);
      expect(hits(x, 0, z + offset, "up")).toBeCloseTo(clearance, 4);
    }
  }
});

test("all three upper gym approaches reach the recessed doors beneath the Sculta overhang", async () => {
  const { gym, gymTreads, threshold } = await import("../../frontend-web-ux/src/field-plan");
  const hits = await whiteShell("w470178175");
  for (const x of [gym.x - 8, gym.x, gym.x + 8]) {
    expect(hits(x, threshold + 1.65, gym.start, "south")).toBeCloseTo(gym.door - gym.start, 4);
    expect(hits(x, threshold, gym.door - 0.5, "up")).toBeCloseTo(gym.shade - threshold, 4);
    for (const { from, to, top } of gymTreads)
      expect(hits(x, top, (from + to) / 2, "up")).toBeGreaterThan(2.2);
  }
});

test("the parking-side Sculta recess has full headroom through the top landing", async () => {
  const { southGym: g, southTreads } = await import("../../frontend-web-ux/src/gym-south-plan");
  const hits = await whiteShell("w470178175");
  for (const x of [g.x - 8, g.x, g.x + 8]) {
    for (const { top, low, high } of southTreads) {
      const z = (low + high) / 2;
      expect(hits(x, top, z, "up")).toBeCloseTo(g.lintel - top, 3);
    }
  }
});
