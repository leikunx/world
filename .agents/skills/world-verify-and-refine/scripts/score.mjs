import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const dimensions = ["结构", "材质", "环境", "交互", "空间"];
const ratio = (a, b) => b ? 100 * a / b : null;

export function score(rows) {
  assert(Array.isArray(rows) && rows.length, "缺少断言");
  const places = new Map();
  for (const row of rows) {
    const { 地点, 编号, 维度, 等级, 状态, 理由 } = row;
    assert([地点, 编号].every(x => typeof x === "string" && x.trim()), "缺少地点或编号");
    assert(dimensions.includes(维度) && ["S","A","B","C","D","E"].includes(等级), 编号);
    assert(["通过","失败","未验证","不适用"].includes(状态), 编号);
    if (状态 === "不适用") assert(理由?.trim(), 编号);
    if (["D","E"].includes(等级)) assert(["未验证","不适用"].includes(状态), 编号);
    if (!places.has(地点)) places.set(地点, new Map());
    const entries = places.get(地点);
    assert(!entries.has(编号), "重复断言 " + 编号);
    entries.set(编号, row);
  }
  return Array.from(places, ([地点, entries]) => {
    const all = [...entries.values()].filter(r => r.状态 !== "不适用");
    function summarize(levels) {
      const rows = all.filter(r => levels.includes(r.等级));
      const tested = rows.filter(r => r.状态 !== "未验证");
      const values = dimensions.map(d => {
        const part = tested.filter(r => r.维度 === d);
        return ratio(part.filter(r => r.状态 === "通过").length, part.length);
      });
      const scores = values.filter(x => x !== null);
      return {
        适用: rows.length, 已测: tested.length, 覆盖率: ratio(tested.length, rows.length),
        ...Object.fromEntries(dimensions.map((d,i) => [d,values[i]])),
        综合分: scores.length && tested.length === rows.length
          ? scores.reduce((a,b) => a+b,0) / scores.length : null,
      };
    }
    return { 地点, 现实: summarize(["S","A","B"]), 模型: summarize(["C"]),
      待核: all.filter(r => ["D","E"].includes(r.等级)).map(r => r.编号) };
  });
}

if (import.meta.main) console.log(JSON.stringify(score(JSON.parse(readFileSync(process.argv[2], "utf8"))), null, 2));
