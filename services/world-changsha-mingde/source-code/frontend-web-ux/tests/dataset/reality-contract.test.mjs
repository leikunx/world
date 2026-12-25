import { expect, test } from "bun:test";
import { loadSurvey, proof } from "./reality-contract.mjs";
import { completeReview, scoreReality, threshold, milestones } from "./reality-score.mjs";
import { checkCamera, savedView } from "./reality-camera.mjs";
import { PerspectiveCamera } from "three";

const survey = loadSurvey();
test("the latest field evidence, sources, cameras and bidirectional checks retain their sealed identities", () => {
  expect(survey.rows).toHaveLength(464);
  expect(survey.sources.size).toBe(37);
  expect(survey.cameras).toHaveLength(439);
  expect(survey.locations).toHaveLength(80);
  expect(survey.routes.size).toBe(32);
  expect(survey.rows.filter((r) => proof.has(r.等级))).toHaveLength(372);
});
test("blank and partial reports retain every unknown, with no inferred credit", () => {
  const blank = completeReview(survey, []);
  const stats = scoreReality(blank);
  expect(stats.全校.已证分).toBe(0);
  expect(stats.全校.已测).toBe(0);
  expect(stats.全校.未验).toBe(464);
  expect(stats.全校.证据上限).toBeCloseTo(985 / 12, 10);
  const sample = { 编号: "实001-1-01", 状态: "通过", 依据: "测试样例", 取景: ["M001-01"] };
  const result = scoreReality(completeReview(survey, [sample]));
  expect(result.全校.已测).toBe(1);
  expect(result.全校.总项).toBe(464);
  expect(result.全校.已证分).toBeCloseTo(0.25 / result.地点["001"].分项.结构.总项, 9);
  expect(result.达到分档).toEqual([]);
  expect(() => completeReview(survey, [sample, sample])).toThrow();
  for (const bad of [
    { 编号: "不存在" },
    { 取景: [] },
    { 取景: ["M999-01"] },
    { 状态: "不适用" },
    { 编号: blank.find((r) => r.等级 === "E").编号 },
    { 编号: blank.find((r) => r.等级 === "D").编号 },
    { 编号: "实001-4-01" },
  ]) {
    expect(() => completeReview(survey, [{ ...sample, ...bad }])).toThrow();
  }
});
test("thresholds are inclusive, never rounded up, and preserve the release sequence", () => {
  expect(milestones).toHaveLength(25);
  for (const [i, m] of milestones.entries()) {
    const exact = Math.round(m * 1000);
    expect(threshold(exact, 100000)).toEqual(milestones.slice(0, i + 1));
    expect(threshold(exact - 1, 100000)).toEqual(milestones.slice(0, i));
  }
  expect(threshold(1, 1).at(-1)).toBe(99.9);
});
test("reject missing, displaced or reflected camera readback, including a shifted oblique projection", () => {
  const c = survey.cameras[0],
    p = savedView(c),
    policy = survey.conditions;
  const camera = new PerspectiveCamera(57, 16 / 9, 0.12, 1070);
  camera.position.set(p.x, policy.眼高米 + 0.15, p.z);
  camera.rotation.set(p.pitch, -p.yaw, 0, "YXZ");
  camera.updateMatrixWorld();
  const info = {
    width: 1280,
    height: 720,
    projection: camera.projectionMatrix.toArray(),
    view: camera.matrixWorldInverse.toArray(),
    data: {
      position: [p.x, p.z, 0].join(","),
      surface: ".15",
      rise: "0",
      mode: "walk",
      time: "day",
    },
  };
  const result = (sample) => checkCamera(c, sample, policy).failures;
  expect(result(info)).toEqual([]);
  expect(result({ ...info, view: null }).length).toBeGreaterThan(0);
  info.projection[8] = 0.04;
  expect(result(info)).toContain("成像平面");
  camera.position.y *= -1;
  camera.rotateZ(Math.PI);
  camera.updateMatrixWorld();
  expect(result({ ...info, view: camera.matrixWorldInverse.toArray() })).toContain("眼高");
});
