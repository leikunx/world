import { expect, test } from "bun:test";
import { apartmentGate, northGate, westGate } from "../src/pages/home/east-plan";
import { gatePoint } from "../src/pages/home/gates";
import { haiyunLocation } from "../src/pages/home/haiyun-location";
import { housingWalk } from "../src/pages/home/haiyun-housing";
import { teachingCourt } from "../src/pages/home/zengcuoan-plan";

const north = "海韵北区教工住宅";
const gate = "海韵北区 · 教工住宅门";
const street = "曾厝垵北二路";
const phaseII = "海韵教工住宅二期";

test("labels the 348 gate, yard and street by where the player stands", () => {
  expect(haiyunLocation(900.31, -259.79)?.name).toBe(north);
  expect(haiyunLocation(901, -250.56)?.name).toBe(gate);
  expect(haiyunLocation(900.73, -246.84)?.name).toBe(gate);
  const forecourt = gatePoint(northGate, -4.2, 4);
  expect(haiyunLocation(forecourt.x, forecourt.z)?.name).toBe(gate);

  // Reviewer player coordinates and yaw from the corresponding 348 view.
  const views = [
    { x: 909.26, z: -239.74, yaw: -0.6447351, name: street },
    { x: 902.75, z: -234.85, yaw: -0.0803036, name: street },
    { x: 908.3, z: -247.58, yaw: -0.5377444, name: gate },
    { x: 912.08, z: -236.48, yaw: -0.6648336, name: street },
  ];
  for (const { x, z, yaw, name } of views) {
    expect(haiyunLocation(x, z)?.name).toBe(name);
    expect(haiyunLocation(x - 3 * Math.sin(yaw), z + 3 * Math.cos(yaw))?.name).toBe(street);
    expect(haiyunLocation(x, z)?.name).toBe(name);
  }
});

test("distinguishes the two staff compounds at the reviewed porches and windows", () => {
  expect(haiyunLocation(housingWalk[0], housingWalk[1])?.name).toBe("海韵北区住宅");
  const northPoses = [
    [847.65, -293.24],
    [854.08, -269.66],
    [853.96, -246.3],
    [829.18, -240.42],
    [809.61, -407.95],
  ] as const;
  for (const [x, z] of northPoses) expect(haiyunLocation(x, z)?.name).toBe(north);
  const phaseIIPoses = [
    [977.09, -264.86],
    [1001.84, -236.3],
    [1015.01, -236.07],
    [1024.84, -187.72],
    [1060.9, -182.35],
    [1042.73, -157.37],
  ] as const;
  for (const [x, z] of phaseIIPoses) expect(haiyunLocation(x, z)?.name).toBe(phaseII);
  expect(haiyunLocation(887.27, -219.85)).toBeUndefined();
});

test("uses separate student entrance labels and leaves teaching and unrelated places local", () => {
  const main = gatePoint(apartmentGate, 0, 4);
  const west = gatePoint(westGate, 0, 2);
  const westRoad = gatePoint(westGate, 0, 6);
  const westSidewalk = gatePoint(westGate, 0, 10);
  expect(haiyunLocation(main.x, main.z)?.name).toBe("厦大学生公寓");
  expect(haiyunLocation(west.x, west.z)?.name).toBe("海韵学生公寓西门");
  expect(haiyunLocation(westRoad.x, westRoad.z)?.name).toBe(street);
  expect(haiyunLocation(westSidewalk.x, westSidewalk.z)?.name).toBe(street);
  expect(haiyunLocation(1210, -459)?.name).toBe("海韵学生公寓");
  expect(haiyunLocation(teachingCourt.x, teachingCourt.z)).toBeUndefined();
  expect(haiyunLocation(1067, -355)).toBeUndefined();
  expect(haiyunLocation(-454, -121)).toBeUndefined();
});
