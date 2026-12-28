import { expect, test } from "bun:test";
import { haiyunServiceHistory, haiyunServiceRelated } from "../src/pages/home/haiyun-services";

test("the three history cards identify source dates and give nearby landmarks", () => {
  // Bun replaces matched fields with asymmetric matchers. Keep the shared directory data intact.
  const [parcel, firstTakeaway, secondTakeaway] = haiyunServiceHistory;
  expect(structuredClone(parcel)).toMatchObject({
    name: "海韵学生公寓鸟箱驿站",
    aliases: expect.arrayContaining(["395", "海韵鸟箱", "海韵学生公寓菜鸟驿站"]),
    kind: "邮局物流",
    origin: {
      label: expect.stringContaining("2024-08-22"),
      url: "https://hqjt.xmu.edu.cn/info/1023/190731.htm",
    },
    related: { key: "haiyun-5" },
  });
  expect(parcel.hint).toContain("海韵一期餐厅后侧（海韵 5 号楼后侧）");
  expect(structuredClone(firstTakeaway)).toMatchObject({
    aliases: expect.arrayContaining(["406", "海韵一期外卖点", "一期餐厅公寓门口外卖点"]),
    kind: "餐饮",
    related: { key: "b392915" },
  });
  expect(firstTakeaway.hint).toContain("学生公寓大门入口");
  expect(structuredClone(secondTakeaway)).toMatchObject({
    aliases: expect.arrayContaining(["407", "海韵二期外卖点", "二期餐厅16号楼外卖点"]),
    kind: "餐饮",
    related: { key: "haiyun-16" },
  });
  expect(secondTakeaway.hint).toContain("海韵 16 号宿舍楼下");
  for (const card of [firstTakeaway, secondTakeaway]) {
    expect(card.origin.label).toContain("2025-08-28");
    expect(card.origin.url).toBe("https://hqjt.xmu.edu.cn/info/1023/273572.htm");
  }
});

test("history cards leave current operation, coordinates and walk targets unverified", () => {
  for (const card of haiyunServiceHistory) {
    expect(card.hint).toContain("当前营业情况待核");
    expect(card.hint).toContain("游戏未还原");
    expect(card).not.toHaveProperty("key");
    expect(card).not.toHaveProperty("x");
    expect(card).not.toHaveProperty("z");
    expect(card).not.toHaveProperty("walk");
  }
});

test("only the Sixteen service result and the existing AED can link to the host exterior", () => {
  const exterior = { key: "haiyun-16", label: "看 16 号楼外" };
  expect(haiyunServiceRelated("haiyun-16", true)).toEqual(exterior);
  expect(haiyunServiceRelated("p395595")).toEqual(exterior);
  expect(haiyunServiceRelated("haiyun-16")).toBeUndefined();
  expect(haiyunServiceRelated("haiyun-15", true)).toBeUndefined();
});
