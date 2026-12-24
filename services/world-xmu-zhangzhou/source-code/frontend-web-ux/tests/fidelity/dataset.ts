import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, realpathSync } from "node:fs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { dimensions, key, type Expectation, type Grade } from "./score";

export const service = fileURLToPath(new URL("../../../../", import.meta.url));
const root = resolve(service, "test/dataset");
const json = <T>(name: string): T => JSON.parse(readFileSync(resolve(root, name), "utf8"));
export const hash = (value: string | Uint8Array) =>
  createHash("sha256").update(value).digest("hex");
type Place = { 编号: string; 目录: string; 父地点: string | null; 等级: string };
type File = { 路径: string; 地点: string[]; 摘要: string; 增补版本?: string };
export type XZ = [number, number];
export type Track = {
  编号: string;
  轨迹: XZ[];
  走廊半宽米: number;
  到点容差米: number;
  限时秒: number;
};
export type Scenario = Track & {
  名称: string;
  来源: string;
  必经表面: string | null;
  方式: "沿线" | "止步";
  定位楼翼?: string;
};
export type Route = Track & {
  名称: string;
  关键: boolean;
  等级: string;
  地点: string[];
  附属地点: string[];
  场景: string[];
  路段: { 起点: string; 终点: string; 经过: XZ[]; 复核等级: string }[];
};
type Source = { 编号: string; 路径?: string; 等级: Grade; 摘要?: string; 原图?: string };
type Entry = Omit<Expectation, "地点">;
const dirs = (folder: string) =>
  readdirSync(resolve(root, folder), { withFileTypes: true })
    .filter((t) => t.isDirectory())
    .map((t) => t.name)
    .sort();
function track(t: Track) {
  assert(
    t.轨迹.length >= 2 && t.轨迹.every((p) => p.length === 2 && p.every(Number.isFinite)),
    t.编号,
  );
  assert(t.限时秒 > 0 && t.到点容差米 > 0 && t.走廊半宽米 > 0, t.编号);
}
export function dataset() {
  const catalog = json<{ 版本: string; 首次线上复核: string; 地点: Place[]; 资料清单: File[] }>(
    "索引.json",
  );
  // The live catalog is append-only. Compare every original property, including
  // asset order, against the byte-preserved first release before scoring it.
  const raw = readFileSync(resolve(root, "../supplements/v1/冻结索引.json"), "utf8");
  assert.equal(hash(raw), "9bf50883d030adba0d3b9b69c8239e80060913de91a236275efac032e0172475");
  const index: typeof catalog = JSON.parse(raw);
  const additions = catalog.资料清单.slice(index.资料清单.length);
  assert.deepEqual(catalog, { ...index, 资料清单: [...index.资料清单, ...additions] });
  assert(additions.length > 0 && additions.every((f) => f.增补版本 && f.增补版本 !== index.版本));
  const places = new Map(index.地点.map((p) => [p.编号, p]));
  assert.equal(places.size, index.地点.length);
  assert.deepEqual(dirs(""), index.地点.map((p) => p.目录).sort(), "目录与索引不符");
  const assets = new Map(catalog.资料清单.map((f) => [f.路径, f]));
  assert.equal(catalog.资料清单.length, assets.size, "重复原件");
  const servicePrefix = realpathSync(service) + sep;
  for (const file of assets.values()) {
    const path = realpathSync(resolve(service, file.路径));
    assert(path.startsWith(servicePrefix) && file.地点.every((id) => places.has(id)), file.路径);
    assert.equal(hash(readFileSync(path)), file.摘要, "原件内容变化 " + file.路径);
  }
  const official = json<{ id: number; 校验和SHA256: string; url: string; 直接引用: string[] }[]>(
    "../../not-code/resources/校园风光/照片索引.json",
  );
  const college = json<{
    资料: { 编号: string; SHA256?: string; 原图: string; 直接引用?: string[] }[];
  }>("../../not-code/resources/校园风光/嘉庚学院图集.json");
  const images = new Map(
    [
      ...official.map((p) => ({
        id: "F" + String(p.id).padStart(2, "0"),
        url: p.url,
        sha: p.校验和SHA256,
        sites: p.直接引用,
      })),
      ...college.资料.map((p) => ({
        id: p.编号,
        url: p.原图,
        sha: p.SHA256,
        sites: p.直接引用 ?? [],
      })),
    ].map((x) => [x.id, x]),
  );
  const routes = json<Route[]>("路线.json");
  const roles = new Set(json<{ 编号: string }[]>("用户角色.json").map((p) => p.编号));
  const scenes = json<{ 编号: string; 角色: string; 路线: string }[]>("日常场景.json");
  for (const t of scenes)
    assert(
      roles.has(t.角色) && routes.some((r) => r.编号 === t.路线 && r.场景.includes(t.编号)),
      t.编号,
    );
  for (const r of routes) {
    track(r);
    assert(r.地点.length === r.路段.length + 1 && r.场景.length > 0);
    for (const id of [...r.地点, ...r.附属地点])
      assert(places.has(id) && places.get(id)!.等级 <= r.等级, id + " 未继承 " + r.编号);
    for (const [n, s] of r.路段.entries()) {
      assert.equal(s.起点, r.地点[n]);
      assert.equal(s.终点, r.地点[n + 1]);
      assert.equal(s.复核等级, r.等级);
      if (n) assert.deepEqual(r.路段[n - 1]!.经过.at(-1), s.经过[0]);
    }
    assert.deepEqual([r.轨迹[0], ...r.路段.flatMap((s) => s.经过.slice(1))], r.轨迹);
  }
  const expected: Expectation[] = [];
  const cases = new Map<string, Scenario>();
  const cameras: unknown[] = [];
  const seen = new Set<string>();
  for (const [id, p] of places) {
    const site = p.目录 + "/";
    const info = json<{ 编号: string; 名称: string; 父地点: string | null }>(site + "地点.json");
    assert.equal(p.目录, id + "-" + info.名称);
    assert.equal(id, info.编号);
    assert.equal(info.父地点, p.父地点);
    const list = json<Source[]>(site + "01-真实资料/资料来源.json");
    const sources = new Map(list.map((r) => [r.编号, r]));
    assert.equal(sources.size, list.length);
    for (const s of list) {
      if (s.等级 === "E") continue;
      const asset = assets.get(s.路径!);
      assert(asset && asset.地点.includes(id), "未双向登记 " + id + "/" + s.编号);
      if (s.等级 === "A") {
        const image = images.get(s.编号);
        assert(
          image?.sites.includes(id) && image.sha && image.sha === s.摘要 && image.url === s.原图,
          id + "/" + s.编号,
        );
      } else if (s.等级 === "C" && s.摘要) assert.equal(s.摘要, asset.摘要);
    }
    const add = (t: Entry, model: boolean) => {
      const item = { ...t, 地点: id };
      assert(!seen.has(key(item)), key(item));
      seen.add(key(item));
      assert.equal(sources.get(t.来源)?.等级, t.等级, key(item));
      assert.equal(t.等级 === "C", model, key(item));
      expected.push(item);
    };
    const real = json<Entry[]>(site + "06-验收标准/现实验收.json");
    for (const d of dimensions) {
      const part = real.filter((t) => t.维度 === d);
      assert.deepEqual(
        part.map((a) => a.编号),
        [d + "01", d + "02"],
        id,
      );
    }
    assert.equal(real.length, 10);
    real.forEach((e) => add(e, false));
    for (const d of dirs(site + "05-交互场景")) {
      const test = json<Scenario>(site + "05-交互场景/" + d + "/场景.json");
      const ref = real.find((t) => t.编号 === test.编号 && t.维度 === "交互");
      assert(ref && ref.来源 === test.来源);
      const k = id + "/" + test.编号;
      track(test);
      assert(!cases.has(k), k);
      assert(test.方式 === "沿线" || (test.方式 === "止步" && test.轨迹.length === 3), k);
      cases.set(k, test);
    }
    const views = dirs(site + "02-标准视图");
    assert.equal(views.length, 5);
    for (const v of views) {
      const dir = site + "02-标准视图/" + v + "/";
      const [test] = json<Entry[]>(dir + "验收标准.json");
      assert(test);
      add(test, true);
      const photo = json<{ 参考图: { 来源: string; 路径: string }[] }>(dir + "特征描述.json")
        .参考图[0]!;
      assert.equal(photo.来源, test.来源);
      assert.equal(photo.路径, sources.get(test.来源)?.路径);
      cameras.push([id, v, json(dir + "相机参数.json")]);
    }
  }
  assert.equal(cases.size, places.size * 2);
  for (const meta of images.values())
    for (const id of meta.sites) {
      assert(
        expected.some((t) => t.地点 === id && t.来源 === meta.id),
        "照片未反向引用 " + meta.id,
      );
    }
  const roster = hash(
    JSON.stringify({
      version: index.版本,
      places: [...places.values()],
      routes,
      cases: [...cases.entries()],
      expected,
      cameras,
      assets: index.资料清单,
    }),
  );
  if (import.meta.main)
    console.log(
      JSON.stringify({
        roster,
        places: places.size,
        routes: routes.length,
        assertions: expected.length,
      }),
    );
  return {
    expected,
    places,
    routes,
    cases,
    roster,
    version: index.版本,
    baseline: index.首次线上复核,
  };
}
if (import.meta.main) dataset();
