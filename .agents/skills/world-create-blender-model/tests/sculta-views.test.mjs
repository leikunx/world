import { expect, test } from "bun:test";
import { sectionPlan } from "../scripts/sculta-views.mjs";

test("室内剖视限制在绑定版本、既有构件和指定方向", () => {
  const parts = { wall: {}, screen: {}, door: {} };
  const sha = Bun.SHA256.hash("room", "hex");
  const plan = (hidden, version = sha) =>
    sectionPlan({ 源文件SHA256: version, 隐藏构件: hidden }, sha, parts);
  expect(sectionPlan(undefined, sha, parts)).toEqual({});
  expect(plan({ 正面: ["wall"] })).toEqual({ 正面: ["wall"] });
  expect(() => plan({ 正面: ["wall"] }, "old")).toThrow();
  for (const hidden of [
    {}, { 正面: [] }, { 斜视: ["wall"] }, { 背面: ["missing"] },
    { 左侧: ["__proto__"] }, { 右侧: ["wall", "wall"] }, { 俯视: Object.keys(parts) },
  ]) expect(() => plan(hidden)).toThrow();
});
