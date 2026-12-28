import { expect, test } from "bun:test";
import { floorGuides } from "../src/atlas/building-section";
import { catalog, landing, locate, locateArrival, search } from "../src/atlas/catalog";
import { diningArrival, facultyHall, hallAt, westDining } from "../src/dining-places";
import { diningRooms } from "../src/dining-plan";
import { edition, libraryTrial, previousGround, revisedGround } from "../src/edition";
import { allowed, canStand, initial, readSave, saveKey } from "../src/navigation";
import { path } from "../src/path";
import { interior, visitSchool } from "../src/school-walk";
import { inside, line, type Point } from "../src/site";
import { trailTrip } from "../src/trails";
import { walkingArea } from "../src/whereabouts";

if (revisedGround) {
  test("school sources lead to the student development center's outdoor walkway on ground 9", () => {
    const building = locate("013")!;
    const staff = locate("037")!;
    expect(building.place.name).toBe("学生发展中心");
    expect(building.osm).toBe("470178170");
    expect(locate("国际部")).toBe(building);
    expect(locate("学生发展中心")).toBe(building);
    expect(staff.area).toBe("教学区");
    expect(staff.place.note).toContain("2023 年指南");
    expect(staff.place.note).toContain("2025 年开放日公告称同址第二食堂");
    expect(staff.place.note).toContain("学生发展中心一楼");
    expect(staff.place.note).toContain("入口及室内布局待核");
    expect(diningArrival("staff-dining")?.place).toBe(staff.place);
    expect(walkingArea(staff.place, staff.place.z)).toContain("楼外定位，入口待核");
    expect(floorGuides.international!.entries).toContainEqual([
      "教师食堂 · 楼外定位",
      "staff-dining",
    ]);

    const courtyard = line(470178170);
    const [pinX, , pinZ] = staff.place.pin;
    expect(inside(pinX, pinZ, courtyard)).toBeFalse();
    const gate = initial();
    for (const term of ["037", "staff-dining", "教师食堂", "教工食堂", "第二食堂"]) {
      expect(locate(term)).toBe(staff);
      const results = search(catalog, term, "", "");
      expect(results[0]).toBe(staff);
      expect(results).not.toContain(locate("025")!);
      for (const angle of [1, 2, 3]) {
        const p = locateArrival(term, String(angle))!.place;
        expect(p).toEqual(landing(staff, angle - 1));
        expect(inside(p.x, p.z, courtyard)).toBeFalse();
        expect(p.rise ?? 0).toBe(0);
        expect(allowed(p.x, p.z)).toBeTrue();
        expect(canStand(p.x, p.z, 0)).toBeTrue();
        expect(interior(initial(p))).toBeUndefined();
      }
    }
    for (const [x, z] of staff.viewpoints) {
      expect(path([gate.x, gate.z], [x, z])?.at(-1)).toEqual([x, z]);
    }
    const classroom = interior(initial(visitSchool("classroom", 1, "international")!));
    expect(classroom?.name).toBe("教室");
    expect(classroom?.area).toBe(building.place.name);
  });
} else {
  test("comparison editions retain the previous 013 and 037 destinations", () => {
    expect(locate("013")?.place.name).toBe("国际部");
    expect(locate("037")?.area).toBe("南区");
    expect(locate("037")?.viewpoints).toEqual([
      [27, 119],
      [16, 119],
      [31, 119],
    ]);
    expect(diningArrival("staff-dining")?.place).toBe(facultyHall);
    expect([facultyHall.x, facultyHall.z]).toEqual([13.5, 119]);
    expect(diningArrival("west-dining")).toBeUndefined();
    expect(westDining).toBe(facultyHall);
    expect(diningRooms[1].title).toBe("教师食堂");
    expect(floorGuides.dining!.entries).toContainEqual(["教师食堂", "staff-dining"]);
  });
}

test("the west dining room keeps its older saves, waypoint coordinates and two-way aisle", () => {
  const west = locate("025")!;
  expect(landing(west, 2)).toBe(westDining);
  expect(diningRooms[1].title).toBe(westDining.name);
  expect(hallAt(27, 119)).toBe(westDining);
  const outside: Point = [13.5, 119];
  const inside: Point = [27, 119];
  expect(path(outside, inside)?.at(-1)).toEqual(inside);
  expect(path(inside, outside)?.at(-1)).toEqual(outside);
  const prior = {
    ...initial(westDining),
    x: inside[0],
    z: inside[1],
    pitch: -0.13,
    yaw: 1.29,
    dusk: true,
    visited: ["gate", "gym"],
  };
  expect(readSave(JSON.stringify({ v: 1, layout: 6, ...prior }))).toEqual(prior);
  const editionKey = edition ? edition + "." : previousGround ? "ground8." : "";
  const libraryKey = libraryTrial ? "south-entry-1." : "";
  expect(saveKey).toBe("world-changsha-mingde." + editionKey + libraryKey + "walk.v1");
  if (revisedGround) {
    expect(westDining.name).toBe("西侧餐区（示意）");
    expect(diningArrival("west-dining")?.place).toBe(westDining);
    expect(floorGuides.dining!.entries).toContainEqual([westDining.name, "west-dining"]);
    expect(floorGuides.dining!.entries.some(([, id]) => id === "staff-dining")).toBeFalse();
  }

  for (const reverse of [false, true]) {
    const recorded = trailTrip("R11", reverse)!;
    const visible = trailTrip("R11", reverse, true)!;
    expect([visible.start.x, visible.start.z]).toEqual([recorded.start.x, recorded.start.z]);
    expect([visible.dest.x, visible.dest.z]).toEqual([recorded.dest.x, recorded.dest.z]);
    expect(visible.dest.trail).toEqual(recorded.dest.trail);
    const label = (trip: typeof recorded) => (reverse ? trip.start.name : trip.dest.name);
    expect(label(recorded)).toBe("教师食堂");
    expect(label(visible)).toBe(westDining.name);
    const cue = [...visible.dest.looks!.values()].find((look) => look[2] === westDining.name);
    expect(cue).toEqual([90, 5, westDining.name]);
  }
});
