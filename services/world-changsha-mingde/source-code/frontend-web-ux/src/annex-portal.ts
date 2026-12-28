import type { Facade, Material } from "./kit";
import { stepRise } from "./apron";
import { revisedGround } from "./edition";
import { pitchY } from "./field-plan";
import {
  portalPlaques,
  portalPlanting,
  portalSoffitLight,
  portalStairEdges,
  type PortalBeam,
} from "./annex-portal-details";
import {
  base as seam,
  portalBack as back,
  portalCore as core,
  portalFront as front,
  portalLeft as left,
  portalPlinthFront,
  portalRear as rear,
  portalRight as right,
  portalSteps,
  stairLeft,
  stairRight,
  stairTop,
  westRoof,
} from "./annex-plan";

export { westRoof } from "./annex-plan";

// 080 · 跑25 / 访校20. The west-facing door is closed. The photographs
// show the approach and the return, with the street connection still unknown.
const clay = 0xad5c48,
  frost = 0xe3ded7,
  stone = 0xb9b3ac,
  line = 0x9a9490;
const recess = 0x383b3d,
  pane = 0x4d6574;
export const portalSoffit = 8.07,
  lowerRoof = 10.64;

// Extents in the frame of the brick tower. Sharing the wall sections
// lets a pilot see and fly under the same deep overhang.
export const portalMass = [
  [core, right, front, rear, seam, westRoof, clay],
  [left, core, back, rear, seam, lowerRoof, frost],
  [left, core, front, back, portalSoffit, lowerRoof, frost],
] as const;
export const portalFoot = [
  [core, 5.32, -5.1, -4.72, pitchY, seam, clay],
  [core, -0.18, -4.72, back, pitchY, seam, clay],
  [left, core, back, 2.45, pitchY, seam, frost],
] as const;
export const portalInfill = [
  [core, right, portalPlinthFront, -4.72, pitchY, seam, clay],
  [left, core, 2.45, rear, pitchY, seam, frost],
] as const;

export function portal(f: Facade, low: boolean, beam?: PortalBeam, lettering?: Material) {
  const box = (color: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
    f("block", color, x, y, z, w, h, d);
  for (const [a, b, l, r, y, h, color] of [...portalMass, ...portalFoot, ...portalInfill]) {
    f(
      "block",
      color,
      (a + b) / 2,
      y,
      (l + r) / 2,
      b - a,
      h - y,
      r - l,
      color === clay ? "brick" : "stone",
    );
  }
  // Weathered tower deck and parapet. The gym's blue ridge remains higher.
  const middle = (core + right) / 2;
  box(0x837969, middle, westRoof, 0, right - core + 0.22, 0.13, 11.86);
  for (const s of [-1, 1]) {
    box(frost, middle, westRoof + 0.13, s * 5.82, right - core + 0.23, 0.43, 0.19);
    box(frost, s < 0 ? core : right, westRoof + 0.13, 0, 0.19, 0.435, 11.79);
  }
  box(0xab9f92, (left + core) / 2, lowerRoof, 0, 6.67, 0.154, 11.92);
  box(frost, (left + core) / 2, 10.794, front, 6.73, 0.177, 0.229);
  box(frost, left, 10.794, 0, 0.203, 0.177, 11.87);
  box(frost, (left + core) / 2, 10.794, rear, 6.73, 0.177, 0.229);
  // The canopy wraps the brick recess. Its underside and forward fascia
  // terminate against the pale side wall, which continues down to the apron.
  const soffitBottom = portalSoffit - 0.039;
  box(0xd5ccbc, (left + core) / 2, soffitBottom, (front + back) / 2, 6.614, 0.08, 8.058);
  box(frost, (left + core) / 2, soffitBottom + 0.035, front - 0.056, 6.58, 0.37, 0.151);
  box(
    frost,
    left - 0.039,
    soffitBottom + 0.035,
    (front + back) / 2,
    0.157,
    0.37,
    back - front + 0.21,
  );
  portalSoffitLight(f, soffitBottom);
  box(0xc5bfb4, (left + core) / 2, pitchY, back - 0.015, core - left, portalSoffit - pitchY, 0.066);
  const band = (x: number, y: number, z: number, length: number, n: number, turn = false) => {
    const strip = (
      color: number,
      u: number,
      a: number,
      w: number,
      h: number,
      d: number,
      push: number,
    ) => {
      if (turn) box(color, x - push, a, z + u, d, h, w);
      else box(color, x + u, a, z - push, w, h, d);
    };
    strip(0x554d49, 0, y, length, 0.87, 0.087, 0.038);
    const colors = [0x745042, 0x99553d, 0xb08045, 0x4d6764, 0x89534f, 0x5e5e6a];
    for (let i = 0; i < n; i++) {
      const u = length * ((i + 0.5) / n - 0.5);
      strip(colors[i % colors.length]!, u, y + 0.071, length / n - 0.047, 0.722, 0.064, 0.096);
    }
    strip(frost, 0, y - 0.103, length + 0.15, 0.105, 0.27, 0.046);
  };
  band(-3.92, 9.01, front, 6.26, 21);
  band(left, 9.01, -2.03, 7.6, 25, true);
  portalPlaques(f, lettering);
  const stairY = pitchY + stairTop;
  const stairWidth = stairRight - stairLeft;
  for (const { from, to, rise } of portalSteps) {
    box(
      stone,
      (from + to) / 2,
      pitchY - 0.03,
      (stairLeft + stairRight) / 2,
      to - from,
      rise + 0.03,
      stairWidth,
    );
    if (!low)
      box(
        0xd2ccc1,
        from + 0.014,
        pitchY + rise - 0.026,
        (stairLeft + stairRight) / 2,
        0.044,
        0.026,
        stairWidth,
      );
  }
  portalStairEdges(f, pitchY, low, beam);
  portalPlanting(f, pitchY, stepRise * 2, low);
  // The tall gridded glazing sits in the brick wall facing the stairs.
  const onBrick = (
    color: number,
    v: number,
    y: number,
    w: number,
    h: number,
    proud: number,
    mat?: Parameters<Facade>[8],
  ) => f("block", color, core - proud, y, v, 0.073, h, w, mat);
  const glassWidth = 4.75;
  const glassRight = back - 0.06;
  const glassLeft = glassRight - glassWidth;
  const glassCenter = revisedGround ? (glassLeft + glassRight) / 2 : -0.75;
  const door = revisedGround ? glassCenter - 0.16 : glassCenter;
  const glassBase = stairY + 0.06;
  const glassHeight = 5.5;
  const doorJambOffset = 1.65;
  const doorJambWidth = 0.28;
  const doorLintelBottom = 2.86;
  const doorLintelHeight = 0.27;
  const panes = (
    center: number,
    width: number,
    y: number,
    h: number,
    fields: number,
    rows: number,
    tint: number,
  ) => {
    for (let col = 0; col < fields; col++) {
      const v = center + ((col + 0.5) / fields - 0.5) * width;
      for (let row = 0; row < rows; row++)
        onBrick(
          tint,
          v,
          y + (row * h) / rows + 0.046,
          width / fields - 0.064,
          h / rows - 0.081,
          0.07,
          "glass",
        );
    }
  };
  const lowerTint = 0x7899ad;
  onBrick(recess, glassCenter, glassBase, glassWidth, glassHeight, 0.041);
  if (revisedGround) {
    // cfbe65e95945 / 92dd350f727d: the glazing meets the pale return,
    // and the panes on either side extend below the door head to the stair landing.
    const glassTop = glassBase + glassHeight;
    const header = stairY + doorLintelBottom + doorLintelHeight;
    const halfFrame = doorJambOffset + doorJambWidth / 2;
    const sidelights = [
      [glassLeft, door - halfFrame],
      [door + halfFrame, glassRight],
    ] as const;
    for (const [a, b] of sidelights)
      panes((a + b) / 2, b - a, glassBase, header - glassBase, 1, 2, lowerTint);
    panes(glassCenter, glassWidth, header, glassTop - header, 6, 2, lowerTint);
  } else {
    panes(glassCenter, glassWidth, glassBase, glassHeight, 6, 4, lowerTint);
  }
  onBrick(recess, glassCenter, 5.05, glassWidth, 2.96, 0.041);
  panes(glassCenter, glassWidth, 5.05, 2.96, 6, 2, 0x526978);
  onBrick(recess, door, stairY, 3.27, 2.92, 0.137);
  for (const side of [-1, 1]) {
    onBrick(frost, door + side * doorJambOffset, stairY, doorJambWidth, 3.1, 0.204);
    onBrick(0x39484e, door + side * 0.75, stairY + 0.075, 1.45, 2.73, 0.174, "glass");
    if (!low) onBrick(0xd0cbc2, door + side * 0.101, stairY + 0.99, 0.034, 0.76, 0.225);
  }
  onBrick(frost, door, stairY + doorLintelBottom, 3.55, doorLintelHeight, 0.204);
  onBrick(0x305262, -4.66, stairY, 0.98, 2.23, 0.079);
  for (const y of [0.84, 4.12, 7.84]) {
    box(line, (left + core) / 2, y, back - 0.024, core - left, 0.112, 0.096);
    box(line, left - 0.04, y, (back + rear) / 2, 0.121, 0.112, rear - back + 0.17);
  }
  box(stone, (left + core) / 2, pitchY, back - 0.018, core - left, 0.61, 0.159);
  box(stone, left - 0.032, pitchY, (back + rear) / 2, 0.128, 0.61, rear - back);
  box(0xcfc3b9, core - 0.025, pitchY, portalPlinthFront - 0.028, 0.168, 10.901, 0.207);
  box(frost, core + 0.064, seam, front - 0.063, 0.144, 10.5, 0.136);
  // A single upright stack faces the track, instead of curtain glazing.
  const opening = (x: number, y: number, z: number, sign: number, w: number, h: number) => {
    box(recess, x, y, z + sign * 0.037, w, h, 0.106);
    f("block", pane, x, y + 0.056, z + sign * 0.096, w - 0.122, h - 0.136, 0.047, "glass");
    box(stone, x, y - 0.08, z + sign * 0.053, w + 0.186, 0.097, 0.233);
    box(0xb1a79f, x, y + 0.031, z + sign * 0.127, 0.053, h - 0.064, 0.047);
    if (!low) box(0xcdc8bb, x, y + 0.67 * h, z + sign * 0.13, w - 0.043, 0.045, 0.047);
  };
  for (const y of [-0.63, 2.08, 6.96, 10.85]) {
    opening(1.233, y, y < seam ? portalPlinthFront : front, -1, 0.998, 1.38);
  }
  for (const i of [0, 1, 2])
    for (const x of [1.36, 4.94]) opening(x, 5.11 + 3.45 * i, rear, 1, 1.853, 1.45);
  // A narrow return and drain pipe catch the sunlight on the brick corner.
  f("column", 0xcbc5ba, core + 0.41, seam - 0.01, front - 0.137, 0.083, 10.73, 0.083);
  if (!low)
    for (let i = 0; i < 5; i++)
      box(0x8a8281, core + 0.41, seam + 1.14 + i * 2.11, front - 0.099, 0.142, 0.053, 0.15);
}
