import { expect, test } from "bun:test";
import { entries, summary, landings } from "./spatial-entrances.mjs";

const rows = entries();
const get = (key) => rows.find((r) => r.key === key);

test("目录主键、别名和共用落点各自计数", () => {
  const f = get("b389962"),
    alias = get("p389982");
  expect(alias.resolved).toBe(f.key);
  expect(alias.current).toEqual(f.current);
  expect(f.rawToSnapshotM).toBeCloseTo(51.3162, 3);
  expect(f.current.snapshotToStartM).toBeLessThan(1e-4);
  expect(get("p389991").resolved).toBe("b390040");
  const a = get("b390043"),
    b = get("p389992");
  expect(a.resolved).not.toBe(b.resolved);
  expect(a.current.start).toEqual(b.current.start);
  expect(summary([a, b, f, alias])).toMatchObject({
    rows: 4,
    aliases: 1,
    keys: 3,
    distinctStarts: 2,
  });
});

test("资料卡不生成落点，外观参照保留原图签归组", async () => {
  const card = get("p390038");
  expect(card).toMatchObject({ group: "080", sourceOnly: true, current: null });
  expect(await landings([card])).toEqual([]);
  const shop = get("p391212");
  expect(shop).toMatchObject({ group: "080", site: "357", sourceOnly: false });
  expect(shop.current.reference).toBeTruthy();
  expect(get("science-side").raw).toBeNull();
  expect(get("science-side").current.start).not.toEqual(get("b382415").current.start);
});

test("海韵教学楼引导到路口，直接访问和室内到达要分开", () => {
  const { current } = get("b390034");
  expect(current.guidedToStartM).toBeCloseTo(7.5995, 3);
  expect(current.direct).toEqual(current.start);
  const stats = summary(rows);
  expect(stats.withStart + stats.sourceOnly).toBe(rows.length);
  expect(stats.directChanges).toBe(0);
  expect(rows.every((r) => r.grade === "D")).toBe(true);
});

test("丢失坐标、重复图签或找不到游戏键时中止比对", () => {
  const row = { 键: "b389962", 步行入口: [0, 0], 等级: "D" };
  const group = { 编号: "080", 定位键: row.键, 目录入口: [row] };
  expect(() => entries([group, group])).toThrow("duplicate");
  for (const 目录入口 of [
    [row, row],
    [{ ...row, 步行入口: [null, 0] }],
    [{ ...row, 键: "unknown-example" }],
  ])
    expect(() => entries([{ ...group, 目录入口 }])).toThrow();
});
