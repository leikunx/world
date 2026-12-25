import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { loadCampus } from "./score.mjs";
import { approach } from "./verify-journeys.mjs";
import { assessRoutes, pairedDecision } from "./paired-gate.mjs";
const live = loadCampus({ verifyMedia: false });
const run = JSON.parse(
  readFileSync(new URL("../../../../not-code/验收/线上-475258f24cea/观测.json", import.meta.url)),
);
test("direction is checked against the last control edge and the corresponding actual player sample", () => {
  const points = [
      [0, 0],
      [0, 4],
      [5, 4],
    ],
    face = { x: 5, y: 0, z: 4, yaw: -Math.PI / 2, pitch: -0.05 },
    sample = [13, 5, 0, 4, face.yaw, 0];
  expect(approach(points, face, sample).偏角度).toBeCloseTo(0);
  expect(
    approach(points, { ...face, yaw: Math.PI / 2 }, [13, 5, 0, 4, Math.PI / 2, 0]).偏角度,
  ).toBeCloseTo(180);
  expect(() => approach(points, face, [13, 5, 0, 4, 0.25, 0])).toThrow();
  expect(() => approach(points, face, [13, 6, 0, 4, face.yaw, 0])).toThrow();
});
test("a missed turn, missing return, obstruction or swapped frame invalidates a clear core review", () => {
  const fixture = structuredClone(run);
  const sight = { html: run.html, dataset: run.dataset, entries: {} };
  for (const r of fixture.routes) {
    const spec = live.routes.find((t) => t.编号 === r.路线);
    for (const p of r.路段) {
      const seg = spec.路段.find((s) => p.方向.startsWith(s.编号));
      const [a, b] = (p.方向.endsWith("-out") ? seg.控制点XZ : [...seg.控制点XZ].reverse()).slice(
        -2,
      );
      const yaw = Math.atan2(a[0] - b[0], a[1] - b[1]);
      Object.assign(p, { 偏角度: 0, 朝向弧度: yaw, 俯仰弧度: -0.05 });
      sight.entries[p.方向] = {
        画面: p.画面,
        通行: true,
        朝向: true,
        无遮挡: true,
        说明: "测试用记录",
      };
    }
  }
  expect(assessRoutes(live, fixture, sight)).toMatchObject({
    通过: true,
    总方向: 118,
    核心方向: 56,
  });
  const route = fixture.routes.find((r) => r.核心),
    leg = route.路段[0];
  for (const flag of ["通行", "朝向", "无遮挡"]) {
    const v = structuredClone(sight);
    v.entries[leg.方向][flag] = false;
    expect(assessRoutes(live, fixture, v).通过).toBe(false);
  }
  for (const mutate of [
    (r, s) => (s.entries[leg.方向].画面 = "0".repeat(64)),
    (r, s) => delete s.entries[leg.方向],
    (r, s) => r.routes.find((v) => v.核心).路段.pop(),
    (r, s) => (r.routes.find((v) => v.核心).路段[0].朝向弧度 += Math.PI),
    (r, s) => (s.html = "different"),
  ]) {
    const r = structuredClone(fixture),
      s = structuredClone(sight);
    mutate(r, s);
    expect(() => assessRoutes(live, r, s)).toThrow();
  }
});
test("a supplement or a different HTML alone cannot trigger publication", () => {
  const context = {
    baseline: ["190", "10"],
    published: ["799", "10"],
    paired: ["811", "10"],
    released: 75,
    newClient: true,
    corePassed: true,
    checksPassed: true,
  };
  for (const current of [
    ["800", "10"],
    ["811", "10"],
  ])
    expect(pairedDecision({ ...context, current }).可发布).toBeNull();
  const higher = { ...context, current: ["873", "10"] };
  expect(pairedDecision(higher)).toMatchObject({ 跨档: [85, 87], 待发布: 87, 可发布: 87 });
  for (const flag of ["newClient", "corePassed", "checksPassed"])
    expect(pairedDecision({ ...higher, [flag]: false }).可发布).toBeNull();
  expect(pairedDecision({ ...higher, published: ["874", "10"] }).可发布).toBeNull();
  expect(pairedDecision({ ...higher, current: ["849999", "10000"] }).可发布).toBe(80);
});
