import { expect, test } from "bun:test";
import fixture from "./fixtures/spatial-route.json";
import real from "../../../data/survey/spatial/haiyun-track.json";
import { supportIndex } from "../spatial/support.mjs";
import { validate } from "../spatial/validate.mjs";

test("行进方向不能用文本代替布尔值，层号要能精确区分", () => {
  const index = supportIndex(fixture);
  for (const value of ["false", 1, null]) {
    expect(() => index.station("ramp", 0, 0, value)).toThrow("方向");
  }
  expect(() => index.supportsAt(4, 0, 2 ** 53)).toThrow("层号");
});

test("门槛两端的小量舍入误差不产生可走的水平里程", () => {
  const d = structuredClone(fixture);
  const e = d.edges[2];
  e.kind = "threshold";
  e.heightChange = "up";
  d.nodes[3].xyz = e.centerline[1] = [5.20005, 1.1, 0];
  const index = supportIndex(d);
  expect(validate(d).projectionM.track).toBe(0);
  expect(index.station("track", 0).xyz[1]).toBe(1.1);
  expect(index.station("track", 0, 0, true).xyz[1]).toBe(1);
  expect(index.station("track", 0.000025)).toBeNull();
  expect(index.station("track", 0.000025, 0, true)).toBeNull();
});

test("实景空几何和未通过校验的记录不能用来找落脚点", () => {
  expect(() => supportIndex(real)).toThrow("无米制几何");
  const d = structuredClone(fixture);
  d.edges[0].centerline[0][1] = 10;
  expect(() => supportIndex(d)).toThrow("SEAM");
});

test("同 XZ 的坡面与高层过廊都保留，背景水面不产生步行支撑", () => {
  const d = structuredClone(fixture);
  const stairs = d.edges[1],
    bridge = d.edges[2];
  d.nodes[2].level = d.nodes[3].level = 1;
  stairs.levels = [0, 1];
  bridge.kind = "bridge";
  bridge.levels = [1, 1];
  d.nodes[3].xyz = bridge.centerline[1] = [0, 1, 0];
  d.background.push({
    ...d.background[0],
    id: "water",
    kind: "water",
    profile: [
      [0, 0.5, 0],
      [5, 0.5, 0],
    ],
  });
  const index = supportIndex(d);
  const h = index.supportsAt(2, 0);
  expect(h.map((p) => [p.kind, p.level, p.xyz[1]])).toEqual([
    ["ramp", 0, 0.2],
    ["bridge", 1, 1],
  ]);
  expect(index.supportsAt(2, 0, 0)).toEqual([h[0]]);
  expect(index.supportsAt(2, 0, 1)).toEqual([h[1]]);
  expect(index.supportsAt(2, 0, 2)).toEqual([]);
  expect(index.station("stairs", 0.45).level).toBeNull();
  expect(index.station("stairs", 0).level).toBe(0);
  expect(index.station("stairs", 1.2).level).toBe(1);
});

test("反向距离与右偏同时翻转，物理踏面不变", () => {
  const idx = supportIndex(fixture);
  for (const s of [0, 0.01, 0.3, 0.3001, 0.6, 0.9, 1, 1.2]) {
    const f = idx.station("stairs", s, 0.25);
    const b = idx.station("stairs", 1.2 - s, -0.25, true);
    expect(f.step).toEqual(b.step);
    for (let i = 0; i < 3; i++) expect(f.xyz[i]).toBeCloseTo(b.xyz[i], 8);
  }
  expect(idx.station("stairs", 0.3).step.fromBottom).toBe(2);
  expect(idx.station("stairs", 0.29999).step.fromBottom).toBe(1);
  expect(idx.station("stairs", 0.3, 1.1)).toBeNull();
  expect(idx.station("stairs", 1.21)).toBeNull();
  expect(idx.station("stairs", -1)).toBeNull();
  expect(idx.supportsAt(4, 0).map((p) => p.kind)).toEqual(["ramp", "stairs"]);
});

test("非等深、低端遮覆与短于名义长度的微小舍入差", () => {
  const d = structuredClone(fixture);
  const e = d.edges[1];
  e.steps.runM = null;
  e.steps.runsFromTopM = [0.1, 0.2, 0.4, 0.5];
  e.steps.toeOverlapM = 0.03;
  d.nodes[1].xyz[1] = d.edges[0].centerline[1][1] = e.centerline[0][1] = 0.43;
  d.nodes[2].xyz[0] = e.centerline[1][0] = d.edges[2].centerline[0][0] = 5.19995;
  const q = supportIndex(d);
  expect(q.station("stairs", 0).xyz[1]).toBeCloseTo(0.55);
  expect(q.station("stairs", 0.49).step.fromBottom).toBe(1);
  expect(q.station("stairs", 0.51).step.fromBottom).toBe(2);
  expect(q.station("stairs", 1.19995).step.fromTop).toBe(1);
  expect(q.station("stairs", 0.15, 0, true).step.fromTop).toBe(2);
});

test("下降方向的踏面从顶端取序", () => {
  const d = structuredClone(fixture);
  const e = d.edges[1];
  e.heightChange = e.steps.direction = "down";
  e.steps.runsFromTopM = [0.1, 0.2, 0.4, 0.5];
  e.steps.runM = null;
  d.nodes[2].xyz[1] = d.nodes[3].xyz[1] = e.centerline[1][1] = -0.2;
  d.edges[2].centerline[0][1] = d.edges[2].centerline[1][1] = -0.2;
  const index = supportIndex(d);
  expect(index.station("stairs", 0.1).step.fromTop).toBe(1);
  expect(index.station("stairs", 0.11).step.fromTop).toBe(2);
  expect(index.station("stairs", 0.9).step.fromTop).toBe(4);
  expect(index.station("stairs", 0, 0, true).xyz[1]).toBeCloseTo(-0.05);
});

test("门槛保留同位两层，查询结果不会改写输入或后续查询", () => {
  const d = structuredClone(fixture);
  const e = d.edges[2];
  e.kind = "threshold";
  e.heightChange = "up";
  e.levels = [0, 1];
  d.nodes[3].level = 1;
  d.nodes[3].xyz = e.centerline[1] = [5.2, 1.1, 0];
  const index = supportIndex(d);
  const hit = index.station("track", 0);
  expect(hit.level).toBe(1);
  expect(index.station("track", 0, 0, true).level).toBe(0);
  hit.xyz[1] = 20;
  expect(d.nodes[3].xyz[1]).toBe(1.1);
  expect(index.supportsAt(5.2, 0, 1)[0].xyz[1]).toBe(1.1);
  expect(index.supportsAt(5.2, 0).filter((h) => h.kind === "threshold")).toHaveLength(2);
  expect(index.station("track", 0, 0.1)).toBeNull();
});

test("折线接缝不重复计入，拒绝无效查询", () => {
  const d = structuredClone(fixture);
  d.edges[2].centerline.splice(1, 0, [6, 1, 0.8]);
  const index = supportIndex(d);
  expect(index.supportsAt(6, 0.8)).toHaveLength(1);
  expect(index.supportsAt(50, 50)).toEqual([]);
  expect(() => index.supportsAt(NaN, 0)).toThrow();
  expect(() => index.supportsAt(0, 0, 0.5)).toThrow();
  expect(() => index.station("unknown", 1)).toThrow();
});
