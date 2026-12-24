import { expect, test } from "bun:test";
import { assess, base } from "./assessment";
import { readFileSync } from "node:fs";
import { join } from "node:path";

test("production identity, coverage and all review entries reconcile without rounding", () => {
  const source = JSON.parse(readFileSync(join(base, "正式版.json"), "utf8"));
  const report = assess();
  expect(source.version.commitId).toEqual(report.版本);
  expect(source.health).toMatchObject({
    service: "world-xmu-zhangzhou",
    status: "ok",
    campus: 377509,
  });
  expect(source.assets).toHaveLength(24);
  expect(report.全校).toMatchObject({
    应验: 1380,
    有现实依据: 1168,
    已测: 1148,
    通过: 724,
    失败: 424,
    未验证: 232,
    已达档: [],
    模型: { 应验: 690, 通过: 690 },
  });
  expect(report.全校.保守分).toBeCloseTo(72400 / 1380, 12);
  expect(report.关键阻断).toEqual(["006/交互02", "R03"]);
  expect(report.路线.filter((r) => r.状态 === "通过").map((r) => r.编号)).toEqual(["R01", "R02"]);
  expect(report.明细.filter((row) => row.等级 === "E").every((row) => row.状态 === "未验证")).toBe(
    true,
  );
  expect(report.明细.find((row) => row.地点 === "068" && row.编号 === "交互01")?.状态).toBe("失败");
}, 30000);
