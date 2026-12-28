import type { Place } from "./campus-index";
import { boreLength, borePoint, muralY } from "./mural-space";

export const furongTunnelKey = "s389686";

export type TunnelDirectoryStop = Place & {
  key: "furong-tunnel-west" | "furong-tunnel-east" | "furong-tunnel-murals";
  surface: "ground" | "bore";
  walk: [number, number];
  look: [number, number];
  pitch: number;
  access: NonNullable<Place["access"]>;
  noStamp: true;
};

function point(station: number, side = 0): [number, number] {
  const [x, , z] = borePoint(station, side, 0);
  return [x, z];
}

const westMouth = point(0);
const eastMouth = point(boreLength);
// The middle of the modeled bore is the station of the dragon boat mural.
const murals = point(boreLength / 2, -1.25);
const muralAim = point(boreLength / 2, 3.99);

export const tunnelDirectoryStops: readonly TunnelDirectoryStop[] = [
  {
    key: "furong-tunnel-west",
    name: "芙蓉隧道西口",
    aliases: ["隧道西口", "芙蓉隧道思明侧"],
    kind: "隧道口",
    x: westMouth[0],
    z: westMouth[1],
    surface: "ground",
    walk: point(-10.1),
    look: westMouth,
    pitch: -0.14,
    access: {
      label: "西口 · 思明校区",
      hint: "在芙蓉餐厅一侧的铺地会合，正对西口拱门。沿减速带步行进洞。",
    },
    noStamp: true,
  },
  {
    key: "furong-tunnel-east",
    name: "芙蓉隧道东口",
    aliases: ["隧道东口", "芙蓉隧道海韵侧"],
    kind: "隧道口",
    x: eastMouth[0],
    z: eastMouth[1],
    surface: "ground",
    walk: point(boreLength + 14.8, 0.9),
    look: eastMouth,
    pitch: -0.13,
    access: {
      label: "东口 · 海韵园",
      hint: "在海韵园一侧的闸外会合，朝白色拱门看。步行沿棚下的人行通道进洞。",
    },
    noStamp: true,
  },
  {
    key: "furong-tunnel-murals",
    name: "芙蓉隧道墙绘 · 看画会合点",
    aliases: ["芙蓉隧道墙绘", "隧道墙绘", "隧道看画", "芙蓉隧道壁画", "厦大龙舟队墙绘"],
    kind: "校园风光",
    x: murals[0],
    z: murals[1],
    surface: "bore",
    walk: murals,
    look: muralAim,
    pitch: Math.atan2(1.62 - muralY, 5.24),
    view: "?scene=furong-murals",
    access: {
      label: "洞内中段 · 看画会合",
      hint: "沿隧道走到中段龙舟画附近会合。靠另一侧停步，让开画墙和通行中线。",
    },
    noStamp: true,
  },
];

export function tunnelDirectoryStop(key: string) {
  return tunnelDirectoryStops.find((stop) => stop.key === key);
}
