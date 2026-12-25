import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  addendum,
  archivedViews,
  archivedV2,
  archivedV3,
  archivedV4,
  archivedV5,
  editionFor,
  supplementalViews,
} from "./addendum";
import { dataset, service, hash } from "./dataset";
import { key, score, dimensions, type Observation } from "./score";
import type { RecordOfRun } from "./receipts";

export const base = join(service, "not-code/现实复核/4adb55033a8d");
function rows(dir: string, name: string, count: number) {
  const entries = new Map<string, string[]>();
  for (const line of readFileSync(join(dir, name + ".tsv"), "utf8")
    .trim()
    .split(/\r?\n/)) {
    const [id, ...cells] = line.split("\t");
    assert(id && !entries.has(id) && cells.length === count && cells.every((c) => c.trim()), line);
    entries.set(id, cells);
  }
  return entries;
}
const grade = (mark: string) => {
  assert(/^[+x?-]$/.test(mark), "未登记的判定 " + mark);
  return mark === "+" ? "通过" : mark === "x" ? "失败" : "未验证";
};
const pct = (n: number | null) => (n === null ? "—" : n.toFixed(3));
export function assess(dir = base) {
  const data = dataset();
  const receipt: RecordOfRun = JSON.parse(readFileSync(join(dir, "取证.json"), "utf8"));
  assert.equal(data.roster, receipt.roster);
  if (resolve(dir) === resolve(base)) assert.equal(receipt.revision, data.baseline);
  assert(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(receipt.revision));
  const historical = archivedViews.has(receipt.revision);
  const binding = join(dir, "证据版本.json");
  assert(historical || existsSync(binding), "新运行必须绑定修订版证据");
  assert(historical || receipt.extra, "新运行必须附补拍记录");
  const record = existsSync(binding) ? JSON.parse(readFileSync(binding, "utf8")) : null;
  const edition = record ? editionFor(record.版本) : null;
  assert(
    historical ||
      archivedV2.has(receipt.revision) ||
      (archivedV3.has(receipt.revision) && edition === "v3") ||
      edition === "v4" ||
      edition === "v5" ||
      edition === "v5.1",
    "新版本须使用 v4 完整复核",
  );
  assert(
    historical || archivedV4.has(receipt.revision) || edition === "v5" || edition === "v5.1",
    "新版本须使用 v5 完整复核",
  );
  assert(
    historical || archivedV5.has(receipt.revision) || edition === "v5.1",
    "新版本须使用 v5.1 订正记录",
  );
  assert((edition !== "v5" && edition !== "v5.1") || receipt.extra, "v5 须完整补拍");
  assert(edition !== "v4" || receipt.extra, "v4 须完整补拍");
  assert(edition !== "v3" || receipt.extra, "v3 须完整补拍");
  if (receipt.extra) {
    const { schedule, digest } = supplementalViews(data.version, edition ?? "v2");
    assert.equal(receipt.extra.schedule, digest);
    assert.deepEqual(
      receipt.extra.groups.map((g) => g.id),
      Object.keys(schedule),
    );
    for (const g of receipt.extra.groups) {
      assert(
        data.places.has(g.id) &&
          schedule[g.id]?.length === g.count &&
          /^[a-f0-9]{64}$/.test(g.digest),
      );
    }
  }
  const extra = edition ? addendum(data, edition) : null;
  if (extra)
    assert.deepEqual(record, {
      版本: extra.id,
      摘要: extra.hash,
      清单: data.roster,
    });
  const expected = extra?.expected ?? data.expected;
  const labels = rows(dir, "复核", 3),
    routes = rows(dir, "路线", 2);
  const shots = new Map(receipt.sites.map((s) => [s.id, s]));
  const traces = new Map(receipt.travel.map((t) => [t.id, t]));
  assert.equal(shots.size, receipt.sites.length);
  assert.equal(traces.size, receipt.travel.length);
  assert.equal(shots.size, data.places.size);
  assert.equal(traces.size, data.cases.size + data.routes.length);
  assert.equal(labels.size, data.places.size);
  assert.equal(routes.size, data.routes.length);
  const digest = (s: string) => assert(/^[a-f0-9]{64}$/.test(s), "无效实测摘要");
  const trace = (id: string, mark: string) => {
    const t = traces.get(id);
    assert(t && t.runs.length === 2, id);
    digest(t.digest);
    const issues = t.runs
      .map((u, i) => (u.issue ? (i === 0 ? "517 " : "941 ") + u.issue : ""))
      .filter(Boolean);
    if (mark === "+")
      assert(
        !issues.length && t.frames > 0 && t.runs.every((u) => u.distance > 0),
        "动作未通过 " + id,
      );
    return {
      id,
      issues,
      info: t.runs.map((u) => u.issue || u.distance.toFixed(2) + " m"),
      proof: t.digest,
    };
  };
  const observations: Observation[] = expected.map((e) => {
    const { 地点, 编号 } = e;
    const site = shots.get(地点),
      record = labels.get(地点);
    assert(
      site &&
        site.frames >= 5 &&
        site.masks.length === 5 &&
        record &&
        record[0]?.length === 8 &&
        record[1]?.length === 2,
      地点,
    );
    digest(site.digest);
    const i = Number(编号.slice(-2)) - 1;
    if (e.等级 === "C") {
      const [a, b] = site.masks[i]!;
      assert(a >= 0 && b > 0 && a <= b, key(e));
      return {
        地点,
        编号,
        状态: a / b >= 0.98 ? "通过" : "失败",
        观测: "模型选区投影交并比 " + (a / b).toFixed(6),
        证据: site.digest,
      };
    }
    const action = e.维度 === "交互";
    const pos = ["结构", "材质", "环境", "空间"].indexOf(e.维度);
    const mark = action ? record[1]![i]! : record[0]![pos * 2 + i]!;
    assert.equal(mark === "-", ["D", "E"].includes(e.等级), key(e));
    const 状态 = grade(mark);
    const trip = action ? trace(key(e), mark) : null;
    const note =
      mark === "-"
        ? "缺少能定位到该属性的现实资料。" + e.预期
        : (trip ? "双向回放 517 / 941 " + trip.info.join(" / ") + "。" : "") + record[2]!;
    const proof = receipt.extra ? hash(JSON.stringify([site.digest, receipt.extra])) : site.digest;
    return { 地点, 编号, 状态, 观测: note, 证据: trip?.proof ?? proof };
  });
  const report = score(expected, observations);
  const courses = data.routes.map((t) => {
    const pair = routes.get(t.编号);
    assert(pair && /^[+x?]$/.test(pair[0]!), t.编号);
    const check = trace(t.编号, pair[0]!);
    return {
      编号: t.编号,
      名称: t.名称,
      关键: t.关键,
      状态: grade(pair[0]!),
      回放: check.info,
      复核: pair[1]!,
      证据: check.proof,
    };
  });
  const barriers = [
    ...report.关键未通过,
    ...courses.filter((t) => t.关键 && t.状态 !== "通过").map((t) => t.编号),
  ];
  return {
    ...report,
    ...(extra ? { 证据版本: extra.id, 证据摘要: extra.hash, 证据变更: extra.changes } : {}),
    版本: receipt.revision,
    清单: receipt.roster,
    路线: courses,
    关键阻断: barriers,
  };
}

export function markdown(dir = base) {
  const report = assess(dir),
    summary = report.全校;
  const { places } = dataset();
  const lab = rows(dir, "复核", 3);
  const lines = [
    "# 漳州校区室外复核 · " + report.版本.slice(0, 12),
    "",
    "保守达标分 **" +
      pct(summary.保守分) +
      " / 100**，通过 " +
      summary.通过 +
      " / " +
      summary.应验 +
      " 项。现实证据覆盖率 " +
      pct(summary.证据覆盖率) +
      "%，测试覆盖率 " +
      pct(summary.测试覆盖率) +
      "%。",
    "",
    "|维度|应验|有据|已测|通过|失败|未验证|保守分|",
    "|---|---:|---:|---:|---:|---:|---:|---:|",
    ...[...dimensions.map((d) => [d, summary.五维[d]!] as const), ["全校", summary] as const].map(
      ([d, s]) =>
        "|" +
        [d, s.应验, s.有现实依据, s.已测, s.通过, s.失败, s.未验证, pct(s.保守分)].join("|") +
        "|",
    ),
    "",
    "缺少现实依据 " +
      (summary.应验 - summary.有现实依据) +
      " 项，有依据但待确认 " +
      (summary.有现实依据 - summary.已测) +
      " 项。模型选区投影 " +
      summary.模型.通过 +
      " / " +
      summary.模型.应验 +
      " 通过，单列统计。分值仅表示固定用例达标情况。",
    "",
    "关键阻断按地点动作和路线分别列出，共 " +
      report.关键阻断.length +
      " 项。" +
      (report.关键阻断.join("、") || "功能、性能、发布检查另行核验。"),
    "",
    ...(report.证据变更
      ? [
          "## 同属性证据复核",
          "",
          "保留原判据、固定轨迹、机位和分母。以下变动对应[第二版记录](../../../test/supplements/v2/证据复核.json)" +
            (editionFor(report.证据版本!) !== "v2"
              ? "、[第三版记录](../../../test/supplements/v3/证据复核.json)"
              : "") +
            (["v4", "v5", "v5.1"].includes(editionFor(report.证据版本!))
              ? "、[第四版记录](../../../test/supplements/v4/证据复核.json)"
              : "") +
            (["v5", "v5.1"].includes(editionFor(report.证据版本!))
              ? "、[第五版记录](../../../test/supplements/v5/证据复核.json)"
              : "") +
            (editionFor(report.证据版本!) === "v5.1"
              ? "、[第五版勘误](../../../test/supplements/v5.1/证据复核.json)"
              : "") +
            "，版本 " +
            report.证据版本 +
            "。撤回项不计通过。每一项的原网址与校验摘要保存在增补记录中。",
          "",
          ...report.证据变更.map(
            (q) =>
              "- " +
              q.固定项 +
              " · " +
              q.处理 +
              " · " +
              q.参照.map((r) => r.编号).join("、") +
              "。" +
              q.复核,
          ),
          "",
        ]
      : []),
    "## 路线往返",
    "",
    "读数为两程总计的游戏米数或首次受阻方向及段号。沿途设施单独复核。",
    "",
    "|路线|级别|517|941|判定|沿途核查|",
    "|---|---|---|---|---|---|",
    ...report.路线.map(
      (r) =>
        "|" +
        [r.编号 + " " + r.名称, r.关键 ? "P0" : "P1", ...r.回放, r.状态, r.复核].join("|") +
        "|",
    ),
    "",
    "## 逐地点",
    "",
    "每维依次列 01 和 02。✓ 通过，× 失败，缺 表示缺现实证据，待 表示画面或来源仍需复核。每处十项，每项占该地点十分。数字链接到逐项预期，模型分母为每处五个固定投影。",
    "",
  ];
  for (const item of report.逐地点) {
    const id = item.地点,
      p = places.get(id)!;
    const entries = report.明细.filter((s) => s.地点 === id);
    const status = dimensions.map((d) =>
      entries
        .filter((e) => e.维度 === d && e.等级 !== "C")
        .map((e) =>
          e.状态 === "通过" ? "✓" : e.状态 === "失败" ? "×" : e.等级 === "E" ? "缺" : "待",
        )
        .join(""),
    );
    lines.push(
      '<a id="zz-' + id + '"></a>',
      "",
      "### [" +
        id +
        "](../../../test/dataset/" +
        p.目录 +
        "/06-验收标准/现实验收.json) " +
        p.目录.slice(4) +
        " · " +
        item.保守分 +
        " 分",
      "",
      dimensions.map((d, i) => d + " " + status[i]).join("　") +
        "　已测 " +
        item.已测 +
        "/10　模型 " +
        item.模型.通过 +
        "/5",
      "",
      lab.get(id)![2]!,
      "",
    );
    for (const e of entries.filter((e) => e.维度 === "交互" && e.状态 === "失败"))
      lines.push("- " + e.编号 + " " + e.预期.split("。")[0] + "。" + e.观测.split("。")[0] + "。");
    if (lines.at(-1)) lines.push("");
  }
  return lines.join("\n");
}
if (import.meta.main) {
  const { values } = parseArgs({
    options: { dir: { type: "string" }, format: { type: "string", default: "summary" } },
  });
  const dir = values.dir ? resolve(values.dir) : base;
  if (values.format === "markdown") console.log(markdown(dir));
  else {
    const report = assess(dir);
    const out =
      values.format === "rows"
        ? report.明细
        : values.format === "full"
          ? report
          : { 版本: report.版本, 清单: report.清单, 全校: report.全校, 关键阻断: report.关键阻断 };
    console.log(JSON.stringify(out, null, 2));
  }
}
