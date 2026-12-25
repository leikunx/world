import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, resolve, relative, isAbsolute } from "node:path";
import { attachHistory, revisionFor } from "./revisions.mjs";
import contract from "./contract.json" with { type: "json" };

const service = fileURLToPath(new URL("../../../../", import.meta.url));
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const hash = (data) => createHash("sha256").update(data).digest("hex");
const id = (row) => row.地点 + "/" + row.编号;
const definite = new Set(["S", "A", "B"]);
const levels = [...definite, "D", "E", "C"];
const dimensions = ["结构", "材质", "环境", "空间", "交互"];
export const thresholds = [
  60, 70, 75, 80, 85, 87, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 99.1, 99.2, 99.3, 99.4, 99.5,
  99.6, 99.7, 99.8, 99.9,
];

function inside(base, part) {
  assert(typeof part === "string" && part && !isAbsolute(part));
  const path = realpathSync(resolve(base, part));
  const rel = relative(base, path);
  assert(!rel.startsWith("..") && !isAbsolute(rel) && statSync(path).isFile(), part);
  return path;
}
export function digestTree(base) {
  const paths = [];
  function walk(sub) {
    for (const file of readdirSync(join(base, sub), { withFileTypes: true })) {
      const path = sub ? sub + "/" + file.name : file.name;
      if (file.isDirectory()) walk(path);
      else {
        assert(file.isFile(), path);
        paths.push(path);
      }
    }
  }
  walk("");
  return hash(
    paths
      .sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
      .map((path) => hash(readFileSync(join(base, path))) + "  " + path + "\n")
      .join(""),
  );
}
export function loadCampus({ verifyMedia = true, dataset = contract.sha256 } = {}) {
  const root = join(service, "test/dataset");
  assert.equal(digestTree(root), contract.sha256, "测试集已改变。先登记版本与依据并重算基线。");
  const index = read(join(root, "索引.json"));
  const rules = read(join(root, "计分规则.json"));
  const routes = read(join(root, "路线.json"));
  const records = contract.history.map((path) => read(inside(root, path)));
  const sources = new Map();
  for (const record of records) {
    for (const id of Object.keys(record.补证)) {
      assert(!sources.has(id), id);
      sources.set(id, record);
    }
  }
  assert.equal(index.版本, contract.version);
  assert.equal(rules.版本, contract.version);
  assert.deepEqual(rules.部署档, thresholds);
  assert.equal(index.地点.length, contract.places);
  const locations = new Set(index.地点.map((place) => place.编号));
  assert.equal(locations.size, contract.places);
  const registry = new Map(index.资料清单.map((o) => [o.路径, o]));
  assert.equal(registry.size, index.资料清单.length);
  for (const row of registry.values()) {
    if (!verifyMedia && row.路径.includes("/本机原图/")) continue;
    assert.equal(hash(readFileSync(inside(service, row.路径))), row.SHA256, row.路径);
  }
  const cases = [],
    keys = new Set();
  for (const p of index.地点) {
    const base = join(root, p.目录),
      where = p.编号;
    const src = read(join(base, "01-真实资料/资料来源.json"));
    const lookup = new Map(src.map((v) => [v.编号, v]));
    assert.equal(lookup.size, src.length);
    for (const v of src) {
      if (v.等级 === "E") continue;
      assert.equal(v.版本, registry.get(v.路径)?.SHA256, v.路径);
      assert(registry.get(v.路径).地点.includes(where), where + " " + v.路径);
    }
    const book = read(join(base, "07-测试用例/回归测试.json"));
    assert.equal(book.地点, where);
    assert.deepEqual(book.视角, p.机位);
    const referenced = p.实景补证 ?? [];
    const linked = referenced.map((v) => "02-标准视图/" + v + "/验收标准.json");
    assert.deepEqual(book.交叉复核 ?? [], linked);
    if (referenced.length) {
      const history = sources.get(where);
      assert(history, where);
      assert.equal(book.版本, history.版本);
      assert.equal(book.补证依据, "test/dataset/" + contract.history[records.indexOf(history)]);
      const notes = history.补证[where];
      const recorded = new Set();
      const old = new Set(
        p.机位
          .filter((f) => !referenced.includes(f))
          .map((f) => read(inside(base, "02-标准视图/" + f + "/相机参数.json")).来源),
      );
      const views = new Set();
      for (const path of linked) {
        const pose = read(inside(base, path.replace("验收标准", "相机参数")));
        const feature = read(inside(base, path.replace("验收标准", "特征描述")));
        const source = lookup.get(pose.来源);
        assert(source?.等级 === "A" && !old.has(pose.来源) && !views.has(source.编号), path);
        views.add(source.编号);
        const tags = feature.取景画面;
        assert(
          tags.length &&
            tags.every(
              (t) =>
                notes.取景[t]?.实拍 === source.编号 && notes.取景[t].原图SHA256 === source.版本,
            ),
        );
        assert.deepEqual(notes.取景[tags[0]].相机, pose);
        const links = read(inside(base, path));
        assert(links.length, path);
        for (const row of links) {
          const check = notes.待补转实证[row.编号];
          assert(
            row.判法 === "关联复核" &&
              row.来源 === source.编号 &&
              check.预期 === row.预期 &&
              row.画面.length,
            path,
          );
          assert.deepEqual(
            row.画面,
            check.画面.filter((t) => tags.includes(t)),
          );
          for (const k of row.画面) recorded.add(row.编号 + "/" + k);
        }
      }
      for (const [id, check] of Object.entries(notes.待补转实证))
        for (const t of check.画面) assert(recorded.has(id + "/" + t), id);
    }
    assert.deepEqual(book.断言文件, [
      ...p.机位
        .filter((v) => !referenced.includes(v))
        .map((v) => "02-标准视图/" + v + "/验收标准.json"),
      "06-验收标准/地点断言.json",
    ]);
    for (const file of book.断言文件) {
      const rows = read(inside(base, file));
      assert(rows.length);
      for (const spec of rows) {
        const key = where + "/" + spec.编号;
        assert(!keys.has(key), key);
        keys.add(key);
        assert.equal(lookup.get(spec.来源)?.等级, spec.等级, key);
        assert(
          levels.includes(spec.等级) && dimensions.includes(spec.维度) && spec.预期?.trim(),
          key,
        );
        cases.push({ 地点: where, ...spec, 文件: file });
      }
    }
  }
  assert.equal(cases.filter((c) => c.等级 === "C").length, contract.model);
  assert.equal(cases.length, contract.reality + contract.model);
  const scenes = read(join(root, "日常场景.json"));
  const roles = read(join(root, "用户角色.json"));
  for (const scene of scenes) {
    assert(roles.some((r) => r.编号 === scene.角色));
    assert(routes.some((r) => r.编号 === scene.路线 && r.场景.includes(scene.编号)));
  }
  for (const route of routes) {
    assert.equal(route.路段.length, route.地点.length - 1);
    route.路段.forEach((s, i) => {
      assert.deepEqual([s.起点, s.终点], route.地点.slice(i, i + 2));
      assert.deepEqual([s.控制点XZ[0], s.控制点XZ.at(-1)], route.停靠点XZ.slice(i, i + 2));
      for (const code of [s.起点, s.终点])
        assert(index.地点.find((p) => p.编号 === code)?.优先级 <= route.优先级);
      for (const item of s.设施验收) assert(item.等级 <= route.优先级);
    });
  }
  return revisionFor(attachHistory({ index, cases, routes, contract, rules }, records), dataset);
}

// Reduce every fraction before comparing tenths. No rounded display value can trigger a release.
const gcd = (a, b) => (b === 0n ? a : gcd(b, a % b));
const fraction = (n, d = 1n) => {
  assert(d > 0n);
  const g = gcd(n, d);
  return [n / g, d / g];
};
const add = ([a, b], [c, d]) => fraction(a * d + c * b, b * d);
function mean(parts) {
  assert(parts.length);
  const [a, b] = parts.reduce(add, [0n, 1n]);
  return fraction(a, b * BigInt(parts.length));
}
const number = ([n, d]) => Number(100n * n) / Number(d);
const percent = (a, b) => (b ? (100 * a) / b : null);
export function summarize(cases, observations) {
  const reference = new Map(cases.map((s) => [id(s), s]));
  assert(reference.size === cases.length && cases.length);
  const observed = new Map();
  for (const o of observations) {
    const key = id(o),
      spec = reference.get(key);
    assert(spec && !observed.has(key), "未知或重复观测 " + key);
    assert(
      Object.keys(o).every((k) => ["地点", "编号", "状态", "证据", "实测", "说明"].includes(k)),
      key,
    );
    assert(["通过", "失败", "未验证"].includes(o.状态), key);
    assert(o.说明?.trim(), key + " 需要复核记录");
    if (o.状态 !== "未验证") {
      assert(definite.has(spec.等级) || spec.等级 === "C", "估计或缺证不能通过或失败 " + key);
      assert(o.证据?.trim(), "缺少证据 " + key);
      if (spec.下限 != null || spec.上限 != null) {
        assert(Number.isFinite(o.实测), key);
        if (spec.判法 === "固定格") assert(o.实测 >= 0 && o.实测 <= 1);
        if (spec.判法 === "模型图") assert(o.实测 >= 0 && o.实测 <= 255);
        const ok =
          (spec.上限 == null || o.实测 <= spec.上限) && (spec.下限 == null || o.实测 >= spec.下限);
        assert.equal(o.状态, ok ? "通过" : "失败", key);
      }
    }
    observed.set(key, o);
  }
  const places = new Map();
  const rows = cases.map(({ 地点, 编号, 维度, 等级, 来源, 预期 }) => {
    const observedRow = observed.get(id({ 地点, 编号 }));
    const row = {
      地点,
      编号,
      维度,
      等级,
      来源,
      预期,
      ...(observedRow ?? {
        状态: "未验证",
        说明: 等级 === "E" ? "待补实景证据" : "本次没有满足判据的观测",
      }),
    };
    if (!places.has(地点)) places.set(地点, []);
    places.get(地点).push(row);
    return row;
  });
  function tally(items) {
    const pass = items.filter((r) => r.状态 === "通过").length;
    const fail = items.filter((r) => r.状态 === "失败").length;
    return {
      适用: items.length,
      通过: pass,
      失败: fail,
      未验证: items.length - pass - fail,
      覆盖率: percent(pass + fail, items.length),
      已测通过率: percent(pass, pass + fail),
    };
  }
  const campus = [],
    coverage = [],
    ceiling = [];
  const details = Array.from(places, ([地点, items]) => {
    const real = items.filter((t) => t.等级 !== "C");
    assert(real.length, 地点 + " 缺少现实断言");
    const table = {},
      partial = [],
      seen = [],
      available = [];
    for (const d of dimensions) {
      const group = real.filter((t) => t.维度 === d);
      if (!group.length) continue;
      const m = tally(group);
      const part = (n) => fraction(BigInt(n), BigInt(m.适用));
      partial.push(part(m.通过));
      seen.push(part(m.通过 + m.失败));
      available.push(part(group.filter((t) => definite.has(t.等级)).length));
      table[d] = { ...m, 已证实分: number(part(m.通过)) };
    }
    const total = tally(real),
      confirmed = mean(partial);
    campus.push(confirmed);
    coverage.push(mean(seen));
    ceiling.push(mean(available));
    return {
      地点,
      现实: total,
      维度: table,
      已证实分: number(confirmed),
      正式综合分: total.未验证 ? null : number(confirmed),
      模型: tally(items.filter((t) => t.等级 === "C")),
    };
  });
  const total = tally(rows.filter((t) => t.等级 !== "C"));
  const [n, d] = mean(campus);
  const exact = number([n, d]);
  return {
    summary: {
      地点数: places.size,
      已证实分: exact,
      分数有理数: [String(100n * n), String(d)],
      正式综合分: total.未验证 ? null : exact,
      现实: total,
      等权覆盖率: number(mean(coverage)),
      现有等级理论上限: number(mean(ceiling)),
      模型: tally(rows.filter((t) => t.等级 === "C")),
    },
    details,
    rows,
  };
}

function ratio(value) {
  const [n, d] = value.map(BigInt);
  assert(value.length === 2 && d > 0n && n >= 0n && n <= 100n * d);
  return [n, d];
}
// Prior is the best confirmed run on this same inventory, including the baseline.
// A blocked, unreleased milestone stays pending until a later verified build still meets it.
export function decision({
  baseline,
  peak,
  released,
  current,
  changed = false,
  corePassed = false,
  checksPassed = false,
}) {
  const [n, d] = ratio(current);
  const eligible = ([a, b], score) => a * 10n >= BigInt(Math.round(score * 10)) * b;
  if (baseline == null) return { 跨档: [], 待发布: null, 可发布: null, 原因: "首测只记基线" };
  const history = ratio(peak ?? baseline),
    base = ratio(baseline);
  assert(history[0] * base[1] >= base[0] * history[1], "历史最高不能低于首测");
  assert(
    released == null || (thresholds.includes(released) && eligible(history, released)),
    "已发布档无历史依据",
  );
  const reached = thresholds.filter((t) => eligible([n, d], t));
  const crossed = reached.filter((t) => !eligible(history, t));
  const pending =
    reached.filter((t) => !eligible(base, t) && (released == null || t > released)).at(-1) ?? null;
  const reason = !pending
    ? "未达到待发布新档"
    : !changed
      ? "需要游戏改进"
      : !corePassed
        ? "核心路线阻断或待核"
        : !checksPassed
          ? "发布检查未通过"
          : null;
  return { 跨档: crossed, 待发布: pending, 可发布: reason ? null : pending, 原因: reason };
}

if (import.meta.main) {
  const input = process.argv[2] ? read(process.argv[2]) : undefined;
  const live = loadCampus({ dataset: input?.dataset });
  if (input) {
    assert.equal(input.dataset, live.contract.sha256);
    assert(input.version?.trim() && input.conditions?.trim());
    const result = summarize(live.cases, input.observations);
    assert.equal(result.summary.地点数, contract.places);
    assert(result.details.every((p) => Object.keys(p.维度).length === 5));
    if (process.argv[3]) {
      const out = resolve(process.argv[3]);
      assert(relative(service, out).startsWith(".."), "请把实测结果写在服务外");
      writeFileSync(
        out,
        JSON.stringify(
          {
            dataset: input.dataset,
            version: input.version,
            conditions: input.conditions,
            ...result,
          },
          null,
          2,
        ) + "\n",
        { flag: "wx" },
      );
    }
    console.log(JSON.stringify(result.summary, null, 2));
  } else
    console.log(JSON.stringify({ contract, routes: live.routes.length, verified: true }, null, 2));
}
