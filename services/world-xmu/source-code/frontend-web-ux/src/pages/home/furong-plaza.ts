import { MathUtils } from "three";
import type { Place } from "./campus-index";
import { arcadeVisit, furongHouses } from "./furong-plan";
import { frameAt } from "./lot-kit";
import { wing } from "./ziqin-frame";

const secondHall = arcadeVisit("b382474")!;
export const furongGroupPlace: Place = {
  key: "furong-dorm",
  name: "芙蓉宿舍楼群",
  aliases: ["芙蓉宿舍"],
  kind: "居住",
  x: -469,
  z: -251,
  walk: secondHall.walk,
  look: secondHall.look,
  pitch: secondHall.pitch,
  access: { label: "芙蓉2连廊外", hint: "从芙蓉2花园外看宿舍楼群，可沿步道探访其他楼栋。" },
  view: "?scene=furong-arcades",
  noStamp: true,
};

// Both directions use the recorded walking endpoint across from Furong 4.
const x = -445.18;
const z = -130.82;
const [fourthX, fourthZ, fourthYaw] = furongHouses[3];
const fourthFront = frameAt(fourthX, fourthZ, fourthYaw)(0, 8.4);
const canopy = frameAt(wing.x, wing.z, wing.yaw)(8.4, 12.8);
const photoSpot = {
  kind: "景观",
  x,
  z,
  walk: [x, z],
  noStamp: true,
};
export const furongPlazaPlaces = [
  {
    ...photoSpot,
    key: "furong-plaza-f4",
    name: "广场拍照点 · 芙蓉4",
    aliases: ["芙蓉4拍照点", "芙蓉4取景", "芙蓉广场拍照点"],
    look: fourthFront,
    pitch: -0.17,
    access: { label: "广场 · 芙蓉4方向", hint: "在广场看芙蓉4的山花、拱门和红灯笼。" },
  },
  {
    ...photoSpot,
    key: "furong-plaza-ziqin",
    name: "广场拍照点 · 自钦楼",
    aliases: ["自钦楼拍照点", "自钦楼取景", "芙蓉广场拍照点"],
    look: canopy,
    pitch: -0.17,
    access: { label: "广场 · 自钦楼方向", hint: "在同一处广场回看自钦楼的扇顶、玻璃门厅和立柱。" },
  },
] satisfies [Place, Place];

export function furongPlazaFraming(
  playerX: number,
  playerZ: number,
  view: number,
  aspect: number,
  fov: number,
  distance: number,
  speed: number,
) {
  const nearby = 1 - MathUtils.smoothstep(Math.hypot(playerX - x, playerZ - z), 0.95, 2.65);
  if (!nearby) return;
  const stationary = 1 - MathUtils.smoothstep(Math.abs(speed), 0.1, 0.75);
  if (!stationary) return;
  const alignment = ([u, v]: [number, number]) => {
    const heading = Math.atan2(u - playerX, playerZ - v);
    return MathUtils.smoothstep(Math.cos(view - heading), Math.cos(0.42), Math.cos(0.1));
  };
  const ziqin = alignment(canopy);
  const strength = nearby * stationary * Math.max(alignment(fourthFront), ziqin);
  if (!strength) return;

  // The canopy spans a wider angle than the middle of Furong 4. Keep
  // that angle available on tall phones while the player faces Ziqin Hall.
  const canopyLens = Math.min(92, MathUtils.radToDeg(2 * Math.atan(0.38 / aspect)));
  const lens = MathUtils.lerp(fov, Math.max(fov, canopyLens), strength * ziqin);
  const third = (distance * aspect * Math.tan(MathUtils.degToRad(lens / 2))) / 3;
  return { fov: lens, shoulder: third * strength };
}
