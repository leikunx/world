// New layout controls for the entrance trial. All measurements are estimates
// in game metres. The signed routes are always kept alongside this experiment.
import assert from "node:assert/strict";
const revision = "south-entry-1";
const stops = {
  R03: {
    at: [
      [0, -67],
      [1, -80.5],
    ],
    meters: 101.707,
  },
  R20: { at: [[3, -67]], meters: 200.609 },
};
export function southEntry(route) {
  const control = stops[route.编号];
  if (!control) return route;
  const path = route.路点.map((p) => [...p]);
  for (const [i, z] of control.at) {
    assert.deepEqual(path[i], [107, z], route.编号);
    path[i] = [120.825, z];
  }
  const length = path
    .slice(1)
    .reduce((total, [x, z], i) => total + Math.hypot(x - path[i][0], z - path[i][1]), 0);
  assert.equal(Math.round(length * 1000) / 1000, control.meters);
  return {
    ...route,
    坐标版本: "MD-XZ-1 · " + revision,
    路点: path,
    起点: path[0],
    终点: path.at(-1),
    里程米: control.meters,
  };
}
