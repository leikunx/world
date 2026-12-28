import { expect, test } from "bun:test";
import { apartmentGate, westGate } from "../src/pages/home/east-plan";
import { gatePoint } from "../src/pages/home/gates";
import { haiyunLocation, teachingFrontLocation } from "../src/pages/home/haiyun-location";
import { archAxis, teachingCourt, teachingPoint } from "../src/pages/home/zengcuoan-plan";

test("labels the west gate from the inner court through the gate-side apron", () => {
  const arrival = gatePoint(westGate, 0, 2.5);
  const positions = [
    { x: 1119.32, z: -239.44 },
    { x: 1113.27, z: -233.73 },
    { x: 1110.28, z: -229.72 },
    arrival,
    { x: 1112.01, z: -226.88 },
  ];
  for (const { x, z } of positions) expect(haiyunLocation(x, z)?.name).toBe("海韵学生公寓西门");

  const road = gatePoint(westGate, 0, 6);
  expect(haiyunLocation(road.x, road.z)?.name).toBe("曾厝垵北二路");
  expect(haiyunLocation(1103.47, -222.47)?.name).toBe("曾厝垵北二路");
  expect(haiyunLocation(1132.02, -257.56)?.name).toBe("海韵学生公寓");

  const mainArrival = gatePoint(apartmentGate, 0, 4);
  expect(haiyunLocation(mainArrival.x, mainArrival.z)?.name).toBe("厦大学生公寓");
  expect(teachingFrontLocation(mainArrival.x, mainArrival.z)).toBeUndefined();
});

test("labels the teaching forecourt and its twin-tower meeting passage by position", () => {
  const positions = [
    { x: 1118.97, z: -277.89 },
    { x: 1124.88, z: -278.95 },
    { x: 1130.57, z: -270.94 },
    teachingCourt,
    { x: 1118.14, z: -282.09 },
    { x: 1128.51, z: -287.27 },
  ];
  for (const { x, z } of positions)
    expect(teachingFrontLocation(x, z)?.name).toBe("曾厝垵学生公寓教学楼");

  const meeting = teachingPoint(archAxis, 11);
  expect(teachingFrontLocation(meeting.x, meeting.z)?.name).toBe("双塔穿廊会合点");
  expect(teachingFrontLocation(1128.03, -290.75)?.name).toBe("双塔穿廊会合点");
  expect(teachingFrontLocation(1127.54, -294.24)?.name).toBe("双塔穿廊会合点");
  expect(teachingFrontLocation(1117.22, -302.55)).toBeUndefined();
  expect(teachingFrontLocation(1118.7, -308.45)).toBeUndefined();
  expect(teachingFrontLocation(1067, -355)).toBeUndefined();
  expect(teachingFrontLocation(westGate.x, westGate.z)).toBeUndefined();
});
