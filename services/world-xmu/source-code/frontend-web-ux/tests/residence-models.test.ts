import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { apartmentHall, pavedCourts, residencePlan } from "../src/pages/home/east-plan";
import { furongHouses } from "../src/pages/home/furong-plan";
import { terrainHeight } from "../src/pages/home/relief";

const service = resolve(import.meta.dir, "../../..");
const haiyun = [
  ["portal", [apartmentHall.x, apartmentHall.z, apartmentHall.yaw], 32, 32, 13],
  ["court16", pavedCourts[0]!, 18, 18, 10],
  ["court17", pavedCourts[1]!, 18, 18, 10],
  ["gable", residencePlan[1]!, 14, 14, 0],
] as const;
// Check the probes on the unloaded side of all arches as well as
// hits. Empty-space counts must agree before and after fitting out.
const furong = [
  ["fr1", furongHouses[0], 135, 135, 56],
  ["fr2", furongHouses[1], 153, 157, 64],
  ["fr3", furongHouses[2], 119, 123, 52],
  ["fr4", furongHouses[3], 119, 119, 49],
] as const;
const read = async (path: string) => JSON.parse(await readFile(path, "utf8"));
const sha = async (path: string) =>
  createHash("sha256")
    .update(await readFile(path))
    .digest("hex");

for (const [district, sites] of [
  ["海韵楼院", haiyun],
  ["芙蓉楼群", furong],
] as const)
  test(district + " · model anchors and matched orthographic cameras", async () => {
    const archive = resolve(service, "not-code/建模", district);
    const index = await read(resolve(archive, "index.json"));
    expect(index.level).toBe("D");
    expect(index.model).toBe("Seedream 5.5");
    expect(index.credits).toBe(0);
    const sources = new Set<string>();
    for (const row of index.images) {
      expect(row.pixels).toEqual([2268, 972]);
      expect(row.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(row.prompt.length).toBeGreaterThan(100);
      expect(row.notes.length).toBeGreaterThan(15);
      expect(row.original).toBeUndefined();
      expect(sources.has(row.sha256)).toBe(false);
      sources.add(row.sha256);
    }
    expect(index.sites.map((item: { key: string }) => item.key)).toEqual(sites.map(([id]) => id));
    for (const [i, [key, [x, z, yaw], white, detail, clear]] of sites.entries()) {
      const site = index.sites[i];
      expect(index.images.some((record: { key: string }) => record.key === key)).toBeTrue();
      expect(site.schedule).toMatch(/^[a-f0-9]{64}$/);
      const mesh = site.exports[key + "-complete"];
      expect(mesh.triangles).toBeGreaterThan(0);
      expect(mesh.sha256).toMatch(/^[a-f0-9]{64}$/);
      const folder = resolve(archive, site.name);
      expect(site.frame).toEqual([x, z, yaw, terrainHeight(x, z)]);
      let previous;
      for (const stage of ["white", "detail"]) {
        const blend = key + "-" + stage + ".blend";
        expect(await sha(resolve(service, "models", site.name, blend))).toBe(site.files[blend]);
        const { source, ...frame } = await read(resolve(folder, stage, "views.json"));
        expect(source).toBe(blend);
        expect(frame.collection).toBe(site.name);
        expect(frame.metres_per_unit).toBe(1);
        expect(Object.keys(frame.views).sort()).toEqual(["back", "front", "left", "right", "top"]);
        if (previous) expect(frame).toEqual(previous);
        previous = frame;
        for (const direction of Object.keys(frame.views)) {
          const relative = stage + "/" + direction + ".webp";
          expect(await sha(resolve(folder, relative))).toBe(site.files[relative]);
        }
        const rays = await read(resolve(folder, "rays-" + stage + ".json"));
        expect(rays).toHaveLength(stage === "white" ? white : detail);
        const openings = rays.filter((ray: { object: string | null }) => ray.object === null);
        expect(openings).toHaveLength(clear);
        for (const r of rays) {
          if (r.object === null) expect(r.point).toBeNull();
          else expect(r.point).toHaveLength(3);
        }
      }
      if (key === "gable")
        expect(await sha(resolve(import.meta.dir, "../public/assets/haiyun-gables.glb"))).toBe(
          site.exports["haiyun-gables"].sha256,
        );
    }
  });
