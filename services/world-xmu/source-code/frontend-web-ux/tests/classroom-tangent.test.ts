import { expect, test } from "bun:test";
import {
  classroomActivityAt,
  lecternAcross,
  lecternFromBack,
} from "../src/pages/home/classroom-lectern";
import { angleAt, curvePoint, tangentAt } from "../src/pages/home/classroom-tangent-graph";
import { along } from "../src/pages/home/public-places";

test("the 203 exercise uses the blackboard's cosine period and derivative", () => {
  expect(angleAt(64)).toBe(2 * Math.PI);
  expect(curvePoint(0).y).toBe(curvePoint(64).y);
  expect(curvePoint(16).y).toBeLessThan(curvePoint(32).y);
  expect(tangentAt(16)).toEqual({ position: 16, horizontal: false, slope: -1 });
  expect(tangentAt(48)).toEqual({ position: 48, horizontal: false, slope: 1 });
  for (const position of [0, 32, 64])
    expect(tangentAt(position)).toEqual({ position, horizontal: true, slope: 0 });
  expect(tangentAt(31)).toEqual({ position: 32, horizontal: true, slope: 0 });
  expect(tangentAt(30).horizontal).toBe(false);
});

test("the lesson prompt uses the correct room and side of the lectern", () => {
  const frame = { x: -837, z: -391, yaw: 0.31 };
  const room = {
    ...frame,
    y: 11.83,
    c: Math.cos(frame.yaw),
    s: Math.sin(frame.yaw),
    half: 6.28,
    depth: 4.76,
    code: "203",
    hint: "高等数学",
  };
  const depth = lecternFromBack - room.depth;
  const right = along(frame, lecternAcross, depth);
  const left = along(frame, -lecternAcross, depth);
  expect(classroomActivityAt("庄汉水楼", room, ...right)).toBe("calculus");
  expect(classroomActivityAt("庄汉水楼", room, ...left)).toBeUndefined();
  expect(classroomActivityAt("庄汉水楼", { ...room, code: "202" }, ...right)).toBeUndefined();
  expect(classroomActivityAt("钟铭选楼", room, ...right)).toBeUndefined();
  expect(
    classroomActivityAt("庄汉水楼", room, ...along(frame, lecternAcross, depth + 2.7)),
  ).toBeUndefined();
  expect(classroomActivityAt("钟铭选楼", { ...room, code: "202" }, ...left)).toBe("economics");
});
