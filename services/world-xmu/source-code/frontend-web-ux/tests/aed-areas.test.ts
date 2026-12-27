import { expect, test } from "bun:test";
import { byKey } from "../../backend-service/social-sites";
import { aedArea } from "../src/pages/home/aed-areas";
import { publicMap, searchPlaces } from "../src/pages/home/campus-index";

test("the area references retain their original medical IDs and official map records", () => {
  for (const [key, name, nearby, limitation] of [
    ["p395598", "AED（体育部教学楼2楼楼梯口）", "演武体育片区", "楼梯口未模拟"],
    ["p419424", "AED（明培体育馆东侧大门入口）", "明培体育馆东侧一带", "东侧大门及设备位置未核实"],
    ["p395591", "AED（校史馆走廊）", "群贤片区", "楼内走廊未模拟"],
  ] as const) {
    const place = searchPlaces(name, "医疗")[0]!;
    const area = aedArea(key)!;
    expect(place).toMatchObject({ key, name });
    expect(publicMap(place)).toBe("https://map.xmu.edu.cn/#/poi/detail/poi/" + key.slice(1));
    expect(byKey.has(key)).toBe(false);
    expect(area.label).toBe(nearby + " · 区域参考");
    expect(area.hint).toContain(limitation);
    expect(area.hint).toContain("急救设备位置请查看厦大校图和现场标识");
    expect(area.center).not.toEqual({ x: place.x, z: place.z });
    expect(area.outline).toHaveLength(16);
    for (const [x, z] of area.outline)
      expect(Math.hypot(x - area.center.x, z - area.center.z)).toBeGreaterThanOrEqual(19);
  }
  expect(aedArea("p395589")).toBeUndefined();
});
