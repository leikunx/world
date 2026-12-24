import { expect, test } from "bun:test";
import {
  crossing,
  dimensions,
  milestones,
  score,
  type Expectation,
  type Observation,
} from "./score";

const base: Expectation[] = dimensions.map((维度) => ({
  地点: "001",
  编号: 维度,
  预期: "公开照片可见",
  来源: "图01",
  等级: "A",
  维度,
}));
const pass = (row: Expectation): Observation => ({
  地点: row.地点,
  编号: row.编号,
  状态: "通过",
  证据: "sample.webp",
  观测: "已核对",
});
test("the frozen roster owns the denominator, even with no observations", () => {
  const e: Expectation[] = [
    ...base,
    { ...base[0]!, 编号: "待补", 等级: "E" },
    { ...base[0]!, 编号: "模型", 等级: "C" },
  ];
  const raw = score(e, []);
  expect(raw.全校.保守分).toBe(0);
  const report = score(e, [...base.map(pass), pass(e.at(-1)!)]);
  expect(report.全校.保守分).toBe(90);
  expect(report.全校.应验).toBe(6);
  expect(report.全校.已测通过率).toBe(100);
  expect(report.全校.模型.通过).toBe(1);
  expect(report.全校.证据覆盖率).toBeCloseTo(500 / 6, 6);
  expect(report.全校.未验证).toBe(1);
  expect(report.全校.已达档.at(-1)).toBe(90);
});
test("missing, speculative or inflated scores cannot pass validation", () => {
  expect(() => score(base.slice(1), [])).toThrow("缺少适用维度");
  expect(() => score([...base, base[0]!], [])).toThrow("重复断言");
  expect(() => score(base, [pass(base[0]!), pass(base[0]!)])).toThrow("重复观测");
  expect(() => score(base, [{ ...pass(base[0]!), 编号: "多报" }])).toThrow("清单外");
  expect(() => score(base, [{ ...pass(base[0]!), 证据: "" }])).toThrow("必附证据");
  for (const 等级 of ["D", "E"] as const)
    expect(() => score([{ ...base[0]!, 等级 }, ...base.slice(1)], base.map(pass))).toThrow(
      "不可验收",
    );
});
test("milestones are exact and distinct from permission to deploy", () => {
  expect(milestones).toEqual([
    60, 70, 75, 80, 85, 87, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 99.1, 99.2, 99.3, 99.4, 99.5,
    99.6, 99.7, 99.8, 99.9,
  ]);
  function fraction(n: number) {
    const expected = [
      ...base.slice(1),
      ...Array.from({ length: n }, (_, i) => ({ ...base[0]!, 编号: String(i), 关键: i === n - 1 })),
    ];
    return score(expected, expected.slice(0, -1).map(pass));
  }
  const below = fraction(199);
  expect(below.全校.保守分!.toFixed(1)).toBe("99.9");
  expect(below.全校.已达档.at(-1)).toBe(99.8);
  const exact = fraction(200);
  expect(exact.全校.已达档.at(-1)).toBe(99.9);
  expect(crossing(exact, 99.6, true)).toEqual({ 跨过档位: [99.7, 99.8, 99.9], 候选档位: null });
  const perfect = score(base, base.map(pass));
  expect(crossing(perfect, 99.7, false).候选档位).toBeNull();
  expect(crossing(perfect, 99.7, true).候选档位).toBe(99.9);
  expect(crossing(perfect, 99.9, true).候选档位).toBeNull();
});
test("two checks at another site cannot be averaged as if each site only had one", () => {
  const e = [
    ...base,
    { ...base[0]!, 地点: "002", 编号: "a" },
    { ...base[0]!, 地点: "002", 编号: "b" },
  ];
  const r = score(e, base.map(pass));
  expect(r.全校.保守分).toBeCloseTo(80 + 20 / 3, 9);
  expect(r.逐地点[1]!.保守分).toBeNull();
});
