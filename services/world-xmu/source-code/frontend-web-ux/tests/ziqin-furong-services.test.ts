import { expect, test } from "bun:test";
import { byKey } from "../../backend-service/social-sites";
import {
  matchingDirectoryHistory,
  matchingService,
  searchPlaces,
  walkStart,
  walkTarget,
} from "../src/pages/home/campus-index";
import { residenceArrival } from "../src/pages/home/residence-arrivals";
import { ziqinCafeHistory } from "../src/pages/home/ziqin-cafe";

const resultKeys = (query: string, category = "") =>
  searchPlaces(query, category).map(({ key }) => key);

test("Ziqin café names resolve one tender record while the building keeps its own route", () => {
  const cafe = ziqinCafeHistory;
  for (const query of [cafe.name, ...cafe.aliases]) {
    expect(matchingDirectoryHistory(query, "餐饮")).toEqual(cafe);
    expect(resultKeys(query)).toEqual([]);
  }
  expect(matchingDirectoryHistory(cafe.name, "楼宇")).toBeUndefined();
  expect(matchingDirectoryHistory("自钦楼")).toBeUndefined();
  expect(resultKeys("自钦楼", "楼宇")).toEqual(["b382472"]);
  const [building] = searchPlaces("自钦楼", "楼宇");
  expect(walkTarget(building!).key).toBe("b382472");
});

test("the 2024 tender records the first-floor reference and unknown present access", () => {
  expect(ziqinCafeHistory.hint).toContain("2024 年 1 月 11 日");
  expect(ziqinCafeHistory.hint).toContain("自钦楼一楼咖啡厅");
  expect(ziqinCafeHistory.hint).toContain("入口、现址及营业状态待核");
  expect(ziqinCafeHistory.origin.url).toBe("https://zchqc.xmu.edu.cn/info/1482/195281.htm");
  for (const field of ["key", "parentKey", "x", "z", "walk", "view", "exterior"])
    expect(ziqinCafeHistory).not.toHaveProperty(field);
});

test("Furong services use the one existing housing exterior and keep the guide as evidence", () => {
  const host = "b389895";
  const name = "芙蓉片区便民服务站";
  const service = matchingService(host, name);
  expect(service?.origin.url).toBe("https://hqjt.xmu.edu.cn/info/1023/285522.htm");
  expect(service?.hint).toContain("2026 年住宿指南登记在芙蓉10安防岗亭");
  expect(service?.hint).toContain("游戏内未还原服务点，现场开放情况待核");
  for (const query of [name, "芙蓉片区便民站", "芙蓉10安防岗亭", "芙蓉十号楼安防岗亭"]) {
    expect(resultKeys(query)).toEqual([host]);
    expect(matchingService(host, query)).toBe(service);
  }

  const front = residenceArrival(host)!;
  const [x, z] = front.walk;
  const [u, v] = front.look;
  const exterior = service?.exterior;
  expect(exterior).toMatchObject({
    key: host,
    name,
    x,
    z,
    entrance: { x: u, z: v },
    pitch: front.pitch,
    reference: { label: "芙蓉10楼外", hostKey: host, hideStamp: true },
    directLabel: "在芙蓉10楼外步行",
    routeLabel: "导航到芙蓉10楼外",
  });
  expect(exterior?.reference.hint).toContain("服务站入口待核");
  expect(exterior?.reference.hint).toContain("金属色双门和砖花池");

  expect(matchingService(host, "芙蓉10")).toBeUndefined();
  const [building] = searchPlaces("芙蓉10", "居住");
  expect(building?.noStamp).toBeUndefined();
  expect(byKey.get(host)?.name).toBe("芙蓉10");
  expect(walkStart(building!)).toMatchObject({ x, z, yaw: Math.atan2(u! - x!, z! - v!) });
  const buildingTarget = walkTarget(building!);
  expect(buildingTarget).toMatchObject({
    key: host,
    x,
    z,
    entrance: { x: u, z: v },
    pitch: front.pitch,
  });
  expect(buildingTarget.reference).toBeUndefined();
});
