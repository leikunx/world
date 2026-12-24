import { test, expect } from "bun:test";
import { score } from "../scripts/score.mjs";

test("现实与模型分组，维度等权，缺测不算总分", () => {
  const row = {地点:"001",编号:"a",维度:"结构",等级:"A",状态:"通过"};
  const rows = [row,{...row,编号:"b",状态:"失败"},{...row,编号:"c",维度:"材质"},
    {...row,编号:"d",等级:"C",状态:"失败"},{...row,编号:"e",等级:"E",状态:"未验证"}];
  const result = score(rows)[0];
  expect(result.现实.综合分).toBe(75);
  expect(result.现实.交互).toBeNull();
  expect(result.模型.综合分).toBe(0);
  expect(result.待核).toEqual(["e"]);
  rows.push({...row,编号:"f",状态:"未验证"});
  expect(score(rows)[0].现实.综合分).toBeNull();
  expect(score(rows)[0].现实.覆盖率).toBe(75);
  expect(() => score([row,row])).toThrow();
  expect(() => score([{...row,等级:"D"}])).toThrow();
  expect(() => score([{...row,状态:"不适用"}])).toThrow();
});
