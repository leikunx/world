import type { Campus } from "./campus";
import { wulaoTrail } from "./wulao-guide";

const signHeight = 0.66;
const signCentre = 1.86;
const signDepth = 0.072;
const postHeight = signCentre - signHeight / 2 + 0.025;
const postWidth = 0.11;

const wayfinding = [
  {
    id: "trailhead",
    x: wulaoTrail.x - 2.52,
    z: wulaoTrail.foot - 3.15,
    yaw: -0.42,
    width: 1.84,
    uphill: "五老峰山道入口 ↑",
    downhill: "沿来路下山 ↓",
  },
  {
    id: "halfway",
    x: wulaoTrail.x - 2.68,
    z: wulaoTrail.foot - 25.8,
    yaw: 0.36,
    width: 1.97,
    uphill: "五老峰山道 ↑",
    downhill: "山道入口 ↓",
  },
  {
    id: "stairs-end",
    x: wulaoTrail.x + 2.56,
    z: wulaoTrail.end - 3.75,
    yaw: 0,
    width: 2.64,
    uphill: "石阶尽头 · 转身返回",
    downhill: "沿原阶下行 ↓",
  },
];

// Game wayfinding at the sides of the existing trail. Photo 175 sources the
// stairs and rail; these signs convey the scope and direction of the game route.
// Set the boards forward of the approach views. Stop each pole at the lower
// edge so neither face is crossed by a vertical strip.
export function wulaoSigns(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot } = c;
  const obstacles = c.game.obstacles.length;
  c.lot = "";
  c.base = undefined;
  for (const { id, x, z, width, yaw, uphill, downhill } of wayfinding) {
    c.place(x, z, yaw);
    c.support(0, postHeight / 2, 0, postWidth, postHeight, postWidth, "#524d3c");
    c.solid(0, 0, postWidth, postWidth, postHeight);
    c.box(0, signCentre, 0, width, signHeight, signDepth, "#524d3c");
    for (const [side, label] of [
      [1, uphill],
      [-1, downhill],
    ] as const)
      c.sign(
        label,
        0,
        signCentre,
        side * (signDepth / 2 + 0.002),
        width - 0.08,
        signHeight - 0.08,
        "#264132",
        "#fff2ce",
        side > 0 ? 0 : Math.PI,
        "wulao-" + id,
      );
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.markMovedObstacles(obstacles);
}
