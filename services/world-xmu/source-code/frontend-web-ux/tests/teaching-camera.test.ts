import { expect, test } from "bun:test";
import { teachingCameraSight } from "../src/pages/home/teaching-camera";

const exit = {
  x: 1118.7,
  z: -308.45,
};

test("097 camera bounds are local to the built entrance and two floors", () => {
  expect(teachingCameraSight(1118.4, -294.04, 20.38)).toBeDefined();
  expect(teachingCameraSight(1128.51, -287.27, 19.85)).toBeDefined();
  expect(teachingCameraSight(exit.x, exit.z, 24.89)).toBeDefined();
  expect(teachingCameraSight(exit.x, exit.z, 30)).toBeUndefined();
  expect(teachingCameraSight(1110.28, -229.72, 20)).toBeUndefined();
});
