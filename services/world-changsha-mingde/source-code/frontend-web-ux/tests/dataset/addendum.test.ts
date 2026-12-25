import { test, expect } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import manifest from "../../../../test/实景增补/复核清单.json";
import baseline from "../../../../test/dataset/版本.json";
import places from "../../../../test/dataset/索引.json";
import routes from "../../../../test/dataset/路线.json";
import initial from "../../../../test/实景增补/场景验收.json";

const dir = join(import.meta.dir, "../../../../test/实景增补");
const hash = (name: string) =>
  createHash("sha256")
    .update(readFileSync(join(dir, name)))
    .digest("hex");

test("the photo review covers every addendum without replacing the original survey", () => {
  expect(hash("复核清单.json")).toBe(
    "521d45ef6b8aa87a7aa71f462e5d937202028d3f25c4325a3c6aa8007ca4dbd3",
  );
  expect(manifest.继承根摘要).toBe(baseline.根摘要);
  const files = manifest.文件.map((item) => item.路径).sort();
  expect(files).toEqual(
    readdirSync(dir)
      .filter((n) => n.endsWith(".json") && n !== "复核清单.json")
      .sort(),
  );
  for (const item of manifest.文件) expect(hash(item.路径), item.路径).toBe(item.SHA256);
  const referenced = new Set([...manifest.通用资料, ...manifest.复核组.flatMap((g) => g.资料)]);
  expect([...referenced].sort()).toEqual(files);
});

test("each group has distinct camera records and links to the intended places, routes and editions", () => {
  const ids = new Set(places.地点.map((p) => p.编号));
  const paths = new Set(routes.map((r) => r.编号));
  expect(manifest.复核组.map((g) => g.编号)).toEqual([
    "S31",
    "S32",
    "S33",
    "S34",
    "S35",
    "S36",
    "Y12",
    "Y13",
  ]);
  for (const group of manifest.复核组) {
    for (const id of group.地点) expect(ids.has(id), id).toBeTrue();
    for (const route of group.路线) expect(paths.has(route), route).toBeTrue();
    for (const period of group.版本)
      expect(Object.hasOwn(manifest.版本说明, period), period).toBeTrue();
    const scene = initial.场景.find((s) => s.编号 === group.编号);
    for (const place of scene?.地点 ?? []) expect(group.地点).toContain(place);
    for (const route of scene?.路线 ?? []) expect(group.路线).toContain(route);
    const shots = scene?.视角.map((s) => s.编号) ?? [];
    for (const path of group.资料) {
      const record = JSON.parse(readFileSync(join(dir, path), "utf8"));
      if (record.原机位) {
        expect(record.原机位).toBe("034-06");
        shots.push(record.编号);
      } else if (record.视角) {
        const poses = record.视角;
        if (typeof poses[0] === "string") shots.push(poses[0]);
        else for (const pose of poses) shots.push(pose[0]);
      }
    }
    const expected = Array.from(
      { length: group.机位数 },
      (_, i) => group.编号 + "-" + String(i + 1).padStart(2, "0"),
    );
    expect(shots.sort(), group.编号).toEqual(expected);
  }
});
