import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const service = resolve(import.meta.dir, "../../..");
const docs = join(service, "not-code/建模/白城海岸");
const builder = join(service, "source-code/blender/seafront");
const digest = async (file: string) =>
  new Bun.CryptoHasher("sha256").update(await Bun.file(file).bytes()).digest("hex");

test("shore spans and towers retain scale, source geometry and aligned orthographic frames", async () => {
  const index = await Bun.file(join(docs, "index.json")).json();
  const scratch = await mkdtemp(join(tmpdir(), "xmu-coast-"));
  try {
    for (const task of ["schedule", "sails"]) {
      await Bun.$`bun ${join(builder, task + ".mjs")} ${scratch}`.quiet();
    }
    expect(index.sites.map((site: { key: string }) => site.key)).toEqual([
      "yanwu",
      "lookout",
      "strand",
      "sails",
    ]);
    for (const site of index.sites) {
      const key = site.key;
      const path = join(scratch, key, "planes.json");
      const plan = await Bun.file(path).json();
      expect(plan.name).toBe(site.name);
      expect(plan.frame).toEqual(site.frame);
      expect(await digest(path)).toBe(site.schedule);
      const folder = join(docs, site.name);
      let first;
      for (const stage of ["white", "detail"]) {
        const blend = key + "-" + stage + ".blend";
        expect(await digest(join(service, "models", site.name, blend))).toBe(site.files[blend]);
        const { source, ...frame } = await Bun.file(join(folder, stage, "views.json")).json();
        expect(source).toBe(blend);
        expect(frame.collection).toBe(site.name);
        expect(frame.metres_per_unit).toBe(1);
        expect(Object.keys(frame.views).sort()).toEqual(["back", "front", "left", "right", "top"]);
        if (first) expect(frame).toEqual(first);
        first = frame;
        for (const view in frame.views) {
          const file = stage + "/" + view + ".webp";
          expect(await digest(join(folder, file))).toBe(site.files[file]);
        }
        if (key === "sails") continue;
        const {
          probes,
          site: id,
          stage: step,
        } = await Bun.file(join(folder, "rays-" + stage + ".json")).json();
        expect([id, step]).toEqual([key, stage]);
        expect(probes).toHaveLength(key === "yanwu" ? 72 : 68);
        // All horizontal traversals along the deck must be unobstructed.
        const runs = probes.filter(([a, b]: [number[], number[]]) => a[0] !== b[0]);
        expect(runs).toHaveLength(30);
        for (const [, , object, hit] of runs) expect([object, hit]).toEqual([null, null]);
      }
    }
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}, 30000);
