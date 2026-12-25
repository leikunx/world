import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { apartmentHall, pavedCourts, residencePlan } from "../src/pages/home/east-plan";
import { terrainHeight } from "../src/pages/home/relief";

const service = resolve(import.meta.dir, "../../..");
const archive = resolve(service, "not-code/建模/海韵楼院");
const sites = [
  ["portal", [apartmentHall.x, apartmentHall.z, apartmentHall.yaw], 32],
  ["court16", pavedCourts[0]!, 18],
  ["court17", pavedCourts[1]!, 18],
  ["gable", residencePlan[1]!, 14],
] as const;
const read = async (path: string) => JSON.parse(await readFile(path, "utf8"));
const sha = async (path: string) =>
  createHash("sha256")
    .update(await readFile(path))
    .digest("hex");

test("the Haiyun models match their game anchors and use one camera frame per pair", async () => {
  const index = await read(resolve(archive, "index.json"));
  expect(index.level).toBe("D");
  expect(index.sites.map((item: { key: string }) => item.key)).toEqual(sites.map(([id]) => id));
  for (const [i, [key, [x, z, yaw], n]] of sites.entries()) {
    const site = index.sites[i];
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
      expect(rays).toHaveLength(n);
      const openings = rays.filter((ray: { object: string | null }) => ray.object === null);
      expect(openings).toHaveLength(key === "portal" ? 13 : key === "gable" ? 0 : 10);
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
