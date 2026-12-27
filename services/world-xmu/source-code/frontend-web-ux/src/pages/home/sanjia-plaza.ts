import { stops } from "../../../../backend-service/landmarks";
import type { Place } from "./campus-index";

export const sanjiaPlazaStopId = 12;
const inscription = "三家村學生廣場";

// The modeled lettering sits 0.95 m in front of the stone along its local axis.
const stone = { x: -484.6, z: -100.8, yaw: -1.49 };
export const sanjiaPlazaInscription = {
  x: stone.x + 0.95 * Math.sin(stone.yaw),
  z: stone.z + 0.95 * Math.cos(stone.yaw),
};

// The high sightline clears the avatar's head even over the first two characters.
export const sanjiaPlazaFraming = { offset: 0.27, pitch: 0.49 };
const west = { x: -489.05, z: -100.43 };
export const sanjiaPlazaWalk: [number, number, number, number] = [
  west.x,
  west.z,
  Math.atan2(sanjiaPlazaInscription.x - west.x, west.z - sanjiaPlazaInscription.z) -
    sanjiaPlazaFraming.offset,
  sanjiaPlazaFraming.pitch,
];

const { name, x, z } = stops[sanjiaPlazaStopId]!;

export const sanjiaPlazaPlace: Place = {
  key: "stop-" + sanjiaPlazaStopId,
  name,
  kind: "广场",
  x,
  z,
  aliases: ["三家村学生广场", inscription, "334"],
  walk: [west.x, west.z],
  look: [sanjiaPlazaInscription.x, sanjiaPlazaInscription.z],
  pitch: sanjiaPlazaFraming.pitch,
  access: {
    label: "题字石西侧 · 广场会合",
    hint: `沿同心圆铺地到题字石西侧空地。面向刻有「${inscription}」的圆石。`,
  },
};
