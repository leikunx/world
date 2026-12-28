import { expect, test } from "bun:test";
import { Scene } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { haiyun202Doors, haiyun202Seats } from "../src/pages/home/haiyun-classroom-seating";
import { along, haiyun, schools, type School } from "../src/pages/home/public-places";
import { openWing } from "../src/pages/home/teaching-halls";

function schoolWing(school: School, high = false) {
  const scene = new Scene();
  const game = new Game();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value: {} });
  try {
    openWing(new Campus(scene, game, high), school);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
  return { scene, floor: game.walks! };
}

const secondFloor = haiyun.floor + haiyun.rise;

for (const high of [false, true]) {
  test(`201 and 202 show distinct game cues on boards and venue hints (${high ? "high" : "low"})`, () => {
    const { scene, floor } = schoolWing(haiyun, high);
    expect(floor.roomAt(899.92, 435.78, secondFloor)).toMatchObject({
      code: "201",
      hint: "潮汐示例 · 黑板旁通楼梯",
    });
    expect(floor.roomAt(908.82, 436.56, secondFloor)).toMatchObject({
      code: "202",
      hint: "游戏挑战 · 靠窗或靠过道 · 黑板旁通楼梯",
    });
    const upstairs = scene.children.filter(({ position }) => position.y > secondFloor);
    expect(upstairs.map(({ name }) => name)).toContain("游戏示例 · 潮位与时间");
    expect(upstairs.map(({ name }) => name)).toContain("游戏挑战 · 靠窗座或靠过道座");
    expect(upstairs.map(({ name }) => name)).toContain("起身后从另一扇门离开");
    for (const [seat, label] of [
      [haiyun202Seats.window, "靠窗座"],
      [haiyun202Seats.aisle, "靠过道座"],
    ] as const) {
      const sign = upstairs.find(({ name }) => name === label);
      expect(sign).toBeDefined();
      const [x, z] = along(haiyun, seat.u, -3.34 - 1.69 + 0.135);
      expect(sign!.position.x).toBeCloseTo(x, 5);
      expect(sign!.position.z).toBeCloseTo(z, 5);
      expect(sign!.position.y).toBeCloseTo(secondFloor + 0.847, 5);
    }
    expect(upstairs.map(({ name }) => name)).toContain("楼 梯 口");
    expect(upstairs.map(({ name }) => name)).toContain("连 廊 门");
  });
}

test("the two marked doors retain a walkable passage through the existing openings", () => {
  const { floor } = schoolWing(haiyun);
  for (const { inside, outside } of [haiyun202Doors.stairs, haiyun202Doors.gallery]) {
    for (let i = 0; i <= 12; i++) {
      const x = outside.x + ((inside.x - outside.x) * i) / 12;
      const z = outside.z + ((inside.z - outside.z) * i) / 12;
      expect(floor.sample(x, z, 2)?.y).toBeCloseTo(secondFloor, 3);
      expect(floor.blocked(x, z, secondFloor + 0.03, secondFloor + 1.77, 0.34)).toBe(false);
    }
  }
});

test("the ground-floor classroom and the economics room keep their course cues", () => {
  const { scene, floor } = schoolWing(haiyun);
  expect(floor.roomAt(...along(haiyun, 4.5, -11.5), haiyun.floor)).toMatchObject({
    code: "102",
    hint: "海洋科学 · 沿中间过道回连廊",
  });
  expect(
    scene.children.some(({ name, position }) => name === "海洋科学" && position.y < secondFloor),
  ).toBe(true);

  const economics = schools.find(({ title }) => title === "钟铭选楼")!;
  const other = schoolWing(economics);
  expect(other.scene.getObjectByName("讲台练习 · 试调价")).toBeDefined();
  expect(other.scene.getObjectByName("202 · 步行挑战")).toBeUndefined();
});
