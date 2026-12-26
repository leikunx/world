import { expect, test } from "bun:test";
import { floorGuides } from "../src/atlas/building-section";
import { laterBend } from "../src/edition";
import { roomNumber } from "../src/room-numbers";
import { schools } from "../src/school-plan";
import { floorRooms } from "../src/school-walk";

test("Chengde's floor guide attributes the sixth-floor reserves and offers five roamable floors", () => {
  const guide = floorGuides.chengde!;
  expect(guide.note).toContain("2024 年湖南省考");
  expect(guide.note).toContain("2026 年度国考（湖南考区）");
  expect(guide.note).toContain("六楼备用考室 C602、C603");
  expect(guide.note).toContain("六楼所属楼翼、房间位置和到达路线待核");
  expect([guide.storeys, guide.opened]).toEqual([5, 5]);
  expect(guide.entries).toEqual([
    ["北翼", "stairs&wing=chengde-north"],
    ["南翼", "stairs&wing=chengde-south"],
  ]);
});

test("Chengde's modeled room plaques preserve each of the first two floors' published ranges", () => {
  if (!laterBend) return;
  const wings = schools.filter((wing) => wing.name.startsWith("成德楼"));
  for (const level of [1, 2]) {
    const plaques = wings.flatMap((wing) =>
      floorRooms(wing, level).map((_, index) => roomNumber(wing, level, index)),
    );
    expect(plaques).toEqual(
      Array.from({ length: 6 }, (_, index) => "C" + level + "0" + (index + 1)),
    );
  }
});
