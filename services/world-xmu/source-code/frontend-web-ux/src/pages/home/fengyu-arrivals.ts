import { entrances } from "./college-steps";
import { hallPoint, wallFace } from "./fengyu-plan";
import { distanceToSegment, type Pair } from "./geography";

type Arrival = {
  key: string;
  name: string;
  walk: Pair;
  look: Pair;
  pitch: number;
  access: { label: string; hint: string };
  radius: number;
};

const [nanguangX, nanguangZ, nanguangAxis] = entrances.nanguang;
const nanguangFront = (distance: number): Pair => [
  nanguangX + Math.sin(nanguangAxis) * distance,
  nanguangZ + Math.cos(nanguangAxis) * distance,
];

// The walk points are outdoor stops in the game model. The directory keeps
// the campus map pins and uses these bearings when the player arrives.
const arrivals: readonly Arrival[] = [
  {
    key: "b382448",
    name: "风雨球场",
    walk: hallPoint(0, -18),
    look: hallPoint(0, -wallFace - 0.26),
    pitch: -0.07,
    access: {
      label: "有顶球场 · 楼外参观",
      hint: "沿石阶可到三扇绿色拱门前。游戏开放外部平台，拱门关闭。实地开放安排待核。",
    },
    radius: 6,
  },
  {
    key: "b382446",
    name: "蔡清洁楼",
    walk: [-526.6, -8.9],
    look: [-526.6, 1.7],
    pitch: -0.13,
    access: {
      label: "楼体参照 · 实地入口待核",
      hint: "游戏步行停在红砖窗列对面的路缘。可按海外教育服务中心检索此楼，实地入口和服务窗口待核。",
    },
    radius: 3.4,
  },
  {
    key: "b382411",
    name: "南光楼",
    walk: nanguangFront(13),
    look: nanguangFront(2.86),
    pitch: -0.12,
    access: {
      label: "院系楼 · 门廊参观",
      hint: "校图关联历史与文化遗产学院、中国语言文学系。沿石阶看中央门廊和楼名，游戏开放门廊外部，实地开放安排待核。",
    },
    radius: 4.5,
  },
];

export function fengyuArrival(key?: string) {
  return arrivals.find((arrival) => arrival.key === key);
}

export function fengyuArrivalAt(x: number, z: number) {
  return arrivals.find(({ walk, look, radius }) => distanceToSegment(x, z, walk, look) < radius)
    ?.key;
}
