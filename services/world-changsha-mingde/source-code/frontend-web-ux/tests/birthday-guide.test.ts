import { expect, test } from "bun:test";
import { floorGuides } from "../src/atlas/building-section";
import { catalog, locate, locateArrival, search } from "../src/atlas/catalog";
import { lunch } from "../src/covered-tour";
import { diningArrival } from "../src/dining-places";
import { diningFloor, diningSurface } from "../src/dining-plan";
import { allowed, initial } from "../src/navigation";
import { diningStorey } from "../src/site";
import { tourLabel, trailTrip } from "../src/trails";

test("the dining guide dates the documented third floor and opens only the simulated first floor", () => {
  const guide = floorGuides.dining!;
  expect(guide.note).toContain("校方 2025 年 2 月 12 日元宵报道记录了食堂三楼的生日角");
  expect(guide.note).toContain("漫游仅一楼可进，窗边生日角为示意");
  expect(guide.note).toContain("现今楼层、门位和上楼路线待核");
  expect(guide.storeys).toBe(3);
  expect(guide.opened).toBe(1);
  expect(guide.entries).toContainEqual(["窗边生日角", "birthday"]);
  expect(guide.entries).toContainEqual(["沿廊去食堂", "covered-walk"]);
  expect(guide.entries.some(([, query]) => /(?:floor=|stairs)/.test(query))).toBeFalse();
});

test("birthday and school-recorded floor queries find the clearly labeled first-floor stop", () => {
  for (const query of [
    "036",
    "学生生日角",
    "生日角",
    "食堂三楼的生日角",
    "食堂三层生日角",
    "食堂3F生日角",
  ]) {
    expect(locate(query)?.place.id).toBe("birthday");
    expect(search(catalog, query, "南区", "生活")[0]?.place.id).toBe("birthday");
    expect(locateArrival(query, null)?.place.name).toContain("一楼漫游示意");
    expect(locateArrival(query, null)?.place.note).toContain("食堂三楼的生日角");
  }
  expect(search(catalog, "食堂 三楼 生日角", "", "")[0]?.place.id).toBe("birthday");
  expect(locate("dining")?.place.note).toContain("窗边生日角为示意");
});

test("both directions of the birthday tours preserve the existing first-floor waypoint", () => {
  const direct = diningArrival("birthday")!.place;
  expect(direct.id).toBe("student-dining");
  expect(direct.name).toBe("学生食堂一楼 · 生日角示意");
  expect(diningArrival("student-dining")?.place.note).toContain("窗边生日角为示意");
  expect(tourLabel("学生生日角", false)).toBe(direct.name);
  expect(tourLabel("学生生日角", true)).toBe(direct.name);
  for (const spot of [
    direct,
    locate("birthday")!.place,
    lunch,
    ...["R06", "R15"].flatMap((id) => [trailTrip(id, false)!.dest, trailTrip(id, true)!.start]),
  ]) {
    expect(spot.name).toContain("示意");
    expect(spot.name).toContain("一楼");
    expect(spot.note).toContain("食堂三楼的生日角");
    expect([spot.x, spot.z, initial(spot).rise]).toEqual([48.36, 91.16, 0]);
    expect(diningSurface(spot.x, spot.z)).toBe(diningFloor);
    expect(allowed(spot.x, spot.z)).toBeTrue();
    expect(allowed(spot.x, spot.z, 2 * diningStorey)).toBeFalse();
  }
});
