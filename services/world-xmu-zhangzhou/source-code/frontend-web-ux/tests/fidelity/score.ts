import { strict as assert } from "node:assert";

export const dimensions = ["结构", "材质", "环境", "交互", "空间"] as const;
export type Dimension = (typeof dimensions)[number];
export const milestones = [
  60, 70, 75, 80, 85, 87, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 99.1, 99.2, 99.3, 99.4, 99.5,
  99.6, 99.7, 99.8, 99.9,
] as const;
export type Grade = "S" | "A" | "B" | "C" | "D" | "E";
export interface Expectation {
  地点: string;
  编号: string;
  维度: Dimension;
  等级: Grade;
  来源: string;
  预期: string;
  关键?: boolean;
}
export interface Observation {
  地点: string;
  编号: string;
  状态: "通过" | "失败" | "未验证";
  观测: string;
  证据?: string;
}
export const key = (row: Pick<Expectation, "地点" | "编号">) => row.地点 + "/" + row.编号;

function validate(expected: Expectation[], results: Observation[]) {
  const all = new Map<string, Expectation>();
  for (const row of expected) {
    assert(/^\d{3,}$/.test(row.地点) && /^[^/\s]+$/.test(row.编号), "断言编号错误");
    assert(row.预期?.trim() && row.来源?.trim(), "无预期或来源 " + key(row));
    assert(dimensions.includes(row.维度) && ["S", "A", "B", "C", "D", "E"].includes(row.等级));
    assert(!all.has(key(row)), "重复断言 " + key(row));
    all.set(key(row), row);
  }
  const seen = new Map<string, Observation>();
  for (const row of results) {
    const id = key(row);
    const e = all.get(id);
    assert(e, "清单外的观测 " + id);
    assert(!seen.has(id), "重复观测 " + id);
    assert(row.观测?.trim() && ["通过", "失败", "未验证"].includes(row.状态), "无效观测 " + id);
    if (row.状态 !== "未验证") {
      assert(e.等级 !== "D" && e.等级 !== "E", "推测或未知不可验收 " + id);
      assert(row.证据?.trim(), "已测必附证据 " + id);
    }
    seen.set(id, row);
  }
  // Observations never supply the source, grade, weights, criticality or roster.
  return expected.map((e) => {
    const found = seen.get(key(e));
    return {
      ...e,
      状态: found?.状态 ?? ("未验证" as const),
      观测: found?.观测 ?? "未提交实测记录",
      证据: found?.证据,
    };
  });
}

type Row = ReturnType<typeof validate>[number];
function summarize(rows: Row[]) {
  const checked = rows.filter((r) => r.状态 !== "未验证").length;
  const passed = rows.filter((r) => r.状态 === "通过").length;
  const supported = rows.filter((r) => ["S", "A", "B"].includes(r.等级)).length;
  const ratio = (n: number) => (rows.length ? (100 * n) / rows.length : null);
  return {
    应验: rows.length,
    有现实依据: supported,
    已测: checked,
    通过: passed,
    失败: checked - passed,
    未验证: rows.length - checked,
    证据覆盖率: ratio(supported),
    测试覆盖率: ratio(checked),
    已测通过率: checked ? (100 * passed) / checked : null,
    保守分: ratio(passed),
  };
}

function aggregate(rows: Row[]) {
  const reality = rows.filter((r) => r.等级 !== "C");
  const parts = dimensions.map((d) => [d, summarize(reality.filter((r) => r.维度 === d))] as const);
  const summary = summarize(reality);
  // Sum fractions exactly. Comparing a rounded display value can cross a 0.1 gate.
  let num = 0n,
    den = 1n;
  for (const [, p] of parts) {
    num = num * BigInt(p.应验) + den * BigInt(p.通过);
    den *= BigInt(p.应验);
  }
  num *= 100n;
  den *= BigInt(dimensions.length);
  const model = rows.filter((r) => r.等级 === "C");
  const tested = model.filter((r) => r.状态 !== "未验证");
  const passed = tested.filter((r) => r.状态 === "通过").length;
  return {
    ...summary,
    保守分: den ? Number(num) / Number(den) : null,
    五维: Object.fromEntries(parts),
    已达档: den ? milestones.filter((m) => num * 10n >= BigInt(Math.round(10 * m)) * den) : [],
    模型: {
      应验: model.length,
      已测: tested.length,
      通过: passed,
      已测通过率: tested.length ? (100 * passed) / tested.length : null,
    },
  };
}

export function score(expected: Expectation[], results: Observation[]) {
  const rows = validate(expected, results);
  const total = aggregate(rows);
  assert(total.保守分 !== null, "全校清单缺少适用维度");
  const sites = [...new Set(expected.map((r) => r.地点))].sort();
  return {
    全校: total,
    逐地点: sites.map((地点) => ({ 地点, ...aggregate(rows.filter((r) => r.地点 === 地点)) })),
    关键未通过: rows.filter((r) => r.关键 && r.状态 !== "通过").map(key),
    明细: rows,
  };
}

// A score clears only the fidelity gate. A production switch needs the external
// functional, performance, release, revision and rollout checks too.
export function crossing(
  report: ReturnType<typeof score> & { 关键阻断?: string[] },
  previous: number | null,
  changed: boolean,
) {
  assert(previous === null || milestones.some((m) => m === previous), "历史档位必须已登记");
  const milestonesReached = report.全校.已达档.filter((n) => n > (previous ?? 0));
  return {
    跨过档位: milestonesReached,
    候选档位:
      changed && report.关键未通过.length === 0 && !report.关键阻断?.length
        ? (milestonesReached.at(-1) ?? null)
        : null,
  };
}
