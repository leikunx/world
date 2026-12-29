import { expect, test } from "bun:test";
import { audit, checkViews, documents } from "./spatial-street-views.mjs";
import streets from "../../../data/survey/spatial/streets.json";

test("四个街区专题有独立的来源、坐标、道路和用例引用", () => {
  const r = audit();
  expect(r.points).toBe(28);
  expect(r.referencedWays).toHaveLength(15);
  expect(r.cases).toBe(13);
  expect(r.cameraGrade).toBe("D");
  expect(r.fieldErrorM).toBeNull();
  expect(r.fieldVerified || r.walkVerified).toBe(false);
  for (const row of r.rows) {
    expect(Math.abs(row.gridErrorM)).toBeLessThan(0.00051);
    expect(Math.abs(row.yawErrorRad)).toBeLessThan(5.1e-7);
    expect(row.gridXZ.every((x) => Number.isInteger(2 * x))).toBe(true);
  }
  expect(r.rows.filter((x) => !x.cases.length)).toHaveLength(8);
  expect(r.worst.pointErrorM[0]).toBe("街区291-10");
  expect(r.worst.pointErrorM[1]).toBeCloseTo(-0.011775, 6);
});

test("门口和候车镜头不作接路点，重叠道路按各自名义宽度保留", () => {
  const r = audit();
  const get = (id) => r.rows.find((p) => p.id === "街区" + id);
  expect(r.withinNominalWidth).toBe(14);
  expect(r.multiple).toBe(8);
  expect(get("136-06").minimumMargin.way).toBe(551716657);
  expect(get("136-06").minimumMargin.marginM).toBeCloseTo(-0.835, 3);
  expect(get("136-03").inside.map((a) => a.way)).toContain(552775546);
  expect(get("136-05").inside.map((a) => a.way)).toContain(552775544);
  expect(
    get("330-07")
      .inside.map((a) => a.way)
      .sort(),
  ).toEqual(streets.apartmentJunction.arms.map((a) => a.way).sort());
  const a = get("291-01");
  expect([[a.xyz[0], a.xyz[2]], a.target]).toEqual(streets.gameCrossings[2].segment);
  expect(get("330-04").minimumMargin.marginM).toBeCloseTo(0.611, 3);
});

test("视向跨正负半圈可复核，重名和跨专题引用须拒绝", () => {
  const d = documents()[0];
  d.views.机位[0].朝向弧度 += Math.PI * 2;
  expect(Math.abs(checkViews(d)[0].yawErrorRad)).toBeLessThan(5.1e-7);
  for (const mutate of [
    (p) => p.views.机位.push(p.views.机位[0]),
    (p) => (p.views.机位[0].位置[1] = null),
    (p) => (p.views.机位[0].水平目标 = [-1165.55, -298.5]),
    (p) => (p.views.等级 = "A"),
    (p) => (p.sources.来源[0].等级 = "D"),
    (p) => (p.tests.用例[0].起止机位[0] = "街区143-01"),
    (p) => (p.views.机位[0].来源 = "gate"),
    (p) => (p.context.道路[0].链接 = p.context.道路[1].链接),
    (p) => (p.context.地点 = "330"),
  ]) {
    const p = structuredClone(d);
    mutate(p);
    expect(() => checkViews(p)).toThrow();
  }
});
