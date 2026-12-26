import { boxJunction, gateZ, zebraZ } from "./box-junction";
import { laterBend } from "./edition";

// The west carriageway of Shuxiang Road (OSM 186035992) is 9 m wide.
// Use its segment at the gate in both the initial and surveyed scenes.
const slope = (177.8 - 175.8) / (-26.2 + 35.4);
const centreX = 175.8 + (gateZ + 35.4) * slope;
const halfWidth = 3.5;
const yaw = Math.atan(slope);

export function eastGateHatching(mark: Parameters<typeof boxJunction>[0], white = false) {
  boxJunction(mark, centreX, gateZ, yaw, halfWidth, 7, white);
}

// e67c69a8099b shows the independent red-white posts along the street edge
// of the yellow box, continuing beside the zebra. Pitch and endpoints are
// visual estimates. A gap lines up with both the gate and the zebra centre.
const pitch = (zebraZ - gateZ) / 8;
const bollardLine = centreX + halfWidth / Math.cos(yaw) + 0.12;
export const eastBollards = laterBend
  ? Array.from({ length: 22 }, (_, i) => {
      const z = gateZ + (i - 9.5) * pitch;
      return { x: bollardLine + (z - gateZ) * slope, z };
    })
  : [];

export const bollardFoot = 0.06;
export const bollardTop = 0.81;
export const bollardDiameter = 0.15;

type PostPart = (
  x: number,
  bottom: number,
  z: number,
  diameter: number,
  height: number,
  tint: number,
) => void;

export function eastStreetPosts(add: PostPart, white = false) {
  const red = white ? 0xb2b5b3 : 0xa45950;
  const whiteBand = white ? 0xebebe8 : 0xe8e4d9;
  for (const { x, z } of eastBollards) {
    add(x, bollardFoot, z, bollardDiameter, 0.055, 0x777477);
    add(x, bollardFoot + 0.055, z, 0.108, 0.285, red);
    add(x, bollardFoot + 0.34, z, 0.108, 0.245, whiteBand);
    add(x, bollardFoot + 0.585, z, 0.108, bollardTop - bollardFoot - 0.585, red);
  }
}
