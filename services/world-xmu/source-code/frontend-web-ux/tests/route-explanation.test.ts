import { expect, test } from "bun:test";
import { gatePoint, gates } from "../src/pages/home/gates";
import { qunxianPassage } from "../src/pages/home/qunxian-passage";
import { describeWalkDetour } from "../src/pages/home/route-explanation";

const outside = { x: -797.79, z: -725.6 };
const science = { x: -689.7, z: -752.9 };

test("04-C names the Danan crossing in either direction", () => {
  const danan = gates.find((gate) => gate.id === "danan")!;
  const front = gatePoint(danan, 0, 5);
  const inside = gatePoint(danan, 0, -5);
  expect(describeWalkDetour(outside, [front, inside, science])).toBe("隔着校界，经大南校门");
  expect(describeWalkDetour(science, [inside, front, outside])).toBe("隔着校界，经大南校门");
});

test("the explanation names the gate crossed on the Qunxian passage", () => {
  expect(describeWalkDetour(outside, [...qunxianPassage, science])).toBe("隔着校界，经群贤校门");
});

test("a long approach that only touches a gate cannot claim to cross it", () => {
  const danan = gates.find((gate) => gate.id === "danan")!;
  const front = gatePoint(danan, 0, 4);
  const side = gatePoint(danan, 30, 4);
  const threshold = gatePoint(danan, 0, 0);
  expect(
    describeWalkDetour(outside, [side, front, threshold, front, side, science]),
  ).toBeUndefined();
});

test("a direct approach and long paths on the same side have no perimeter explanation", () => {
  const danan = gates.find((gate) => gate.id === "danan")!;
  const front = gatePoint(danan, 0, 5);
  const inside = gatePoint(danan, 0, -5);
  expect(describeWalkDetour(front, [inside])).toBeUndefined();
  expect(
    describeWalkDetour(science, [inside, front, inside, { x: -674, z: -734 }]),
  ).toBeUndefined();
});
