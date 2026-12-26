import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from "node:fs";
import { join, resolve, relative, isAbsolute, sep } from "node:path";

const text = x => typeof x === "string" && x.trim().length > 0;
const vector = x => Array.isArray(x) && x.length === 3 && x.every(Number.isFinite);
const positive = x => Number.isFinite(x) && x > 0;
const list = x => Array.isArray(x) && x.length > 0;
const dirs = p => readdirSync(p, {withFileTypes:true}).filter(d => d.isDirectory()).map(d => d.name).sort();
const load = p => JSON.parse(readFileSync(p, "utf8"));

export function check(base) {
  const service = realpathSync(resolve(base, "../.."));
  function file(path) {
    assert(text(path) && !isAbsolute(path), "需要服务相对路径");
    const actual = realpathSync(resolve(service, path));
    const rel = relative(service, actual);
    assert(!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep), "路径越界");
    const stat = statSync(actual);
    assert(stat.isFile() && stat.size, path);
  }
  const ids = new Set();
  const report = [];
  for (const name of dirs(base)) {
    const place = join(base, name);
    try {
      const info = load(join(place, "地点.json"));
      assert(/^\d{3,}-.*\p{Script=Han}/u.test(name) && name === info.编号 + "-" + info.名称, name);
      assert(text(info.编号) && !ids.has(info.编号) && text(info.类型) && text(info.坐标系), name);
      ids.add(info.编号);
      assert(info.位置 === null || vector(info.位置), "地点位置");
      assert(readFileSync(join(place, "README.md"), "utf8").trim(), "缺少说明");
      const sources = new Map();
      for (const s of load(join(place, "01-真实资料", "资料来源.json"))) {
        assert(text(s.编号) && !sources.has(s.编号) && ["S","A","B","C","D","E"].includes(s.等级), "来源");
        if (s.等级 !== "E") file(s.路径);
        sources.set(s.编号, s.等级);
      }
      const views = join(place, "02-标准视图");
      const seen = new Set();
      for (const view of existsSync(views) ? dirs(views) : []) {
        const read = key => load(join(views, view, key + ".json"));
        const c = read("相机参数");
        assert([c.位置,c.目标,c.上方向].every(vector), view);
        const [x,y,z] = c.目标.map((t,i) => t - c.位置[i]);
        const [a,b,d] = c.上方向;
        assert(Math.hypot(y*d-z*b,z*a-x*d,x*b-y*a) > 1e-8, "无效相机 " + view);
        const norm = Math.hypot(x,y,z);
        seen.add([...c.位置,x/norm,y/norm,z/norm].map(n => Math.round(n*1000)).join(","));
        assert(c.投影 === "透视" ? positive(c.垂直视野度) && c.垂直视野度 < 180 :
          c.投影 === "正交" && positive(c.正交高度), view);
        assert(Array.isArray(c.分辨率) && c.分辨率.length === 2 &&
          c.分辨率.every(n => Number.isInteger(n) && n > 0), view);
        const f = read("特征描述");
        assert(list(f.观察点) && f.观察点.every(text) && list(f.参考图), view);
        for (const image of f.参考图) {
          assert(["S","A","B","C"].includes(sources.get(image.来源)), view);
          file(image.路径);
        }
        const tests = read("验收标准");
        assert(list(tests) && tests.every(t => text(t.编号) && sources.has(t.来源) &&
          ["结构","材质","环境","交互","空间"].includes(t.维度) && text(t.预期)), view);
      }
      if (seen.size < 3) {
        const 缺口 = seen.size ? "独立视角不足三个" : "独立视角不足三个，尚无可复现相机";
        report.push({地点:name, 缺口, 待补:true});
      } else report.push({地点:name, 视角:seen.size});
    } catch (e) {
      // An incomplete directory must not hide invalid data in an existing file.
      const 待补 = e.code === "ENOENT" && ["地点.json", "README.md", "01-真实资料/资料来源.json"]
        .some(file => e.path === join(place, file));
      report.push({地点:name, 缺口:e.message, 待补});
    }
  }
  assert(report.length, "没有地点");
  return report;
}

if (import.meta.main) {
  const result = check(process.argv[2]);
  console.log(JSON.stringify(result, null, 2));
  if (result.some(r => r.缺口)) process.exitCode = 1;
}
