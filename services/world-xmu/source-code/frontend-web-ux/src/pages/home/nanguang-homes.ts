import { map, type Pair } from "./geography";
import { frameAt } from "./lot-kit";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { along, rows } from "./public-places";
import { terrainHeight } from "./relief";

type HomeExterior = {
  key: string;
  name: string;
  x: number;
  z: number;
  walk: Pair;
  look: Pair;
  lookY: number;
  pitch: number;
  access: { label: string; hint: string };
};

function exterior(
  key: string,
  name: string,
  [x, z]: Pair,
  walk: Pair,
  look: Pair,
  height: () => number,
  label: string,
  hint: string,
): HomeExterior {
  return {
    key,
    name,
    x,
    z,
    walk,
    look,
    get lookY() {
      return height();
    },
    get pitch() {
      const eye = terrainHeight(...walk) + 1.62;
      return Math.atan2(eye - height(), Math.hypot(look[0] - walk[0], look[1] - walk[1]));
    },
    access: { label, hint },
  };
}

function porch(
  key: string,
  name: string,
  pin: Pair,
  lot: number,
  side: number,
  setback: number,
  hint: string,
) {
  const outline = map.buildings.find(([id]) => id === lot)![2];
  const face = frontagePlan(outline, bayWidth(lot), lot).find(
    (candidate) => publicPorch(lot, candidate) !== undefined,
  )!;
  const door = publicPorch(lot, face)!;
  const frame = frameAt(face.x, face.z, face.yaw);
  return exterior(
    key,
    name,
    pin,
    frame(door + side, setback),
    frame(door, 1.28),
    () => porchLevel({ ...face, door }) + 2.02,
    "宿舍楼外 · 门不通行",
    hint + "游戏内仅开放楼外，实景楼牌待核。",
  );
}

// The two campus labels use separate sectors of the same modeled shell.
// The shop uses its own glass door farther east along the street.
const gallery = rows.find(({ building }) => building === "b382456")!;
export const nanguangHomes = [
  porch(
    "b382454",
    "南光四",
    [-404.9, -12.4],
    152570670,
    2.2,
    8.7,
    "从风雨球场沿路往东，认绿篱之间的低台阶和深色双扇门。",
  ),
  porch(
    "b382452",
    "南光五",
    [-459, -4.4],
    152570697,
    -2.2,
    8.7,
    "从风雨球场的绿拱门看向路对面，认矮绿篱和低台阶上的深色玻璃门。",
  ),
  exterior(
    "b382456",
    "南光六",
    [-451.8, -78.7],
    along(gallery, 4.5, 5),
    along(gallery, 5.53, -3.18),
    () => gallery.floor + 2.19,
    "连廊中段外 · 仅楼外",
    "沿三家村广场旁的道路，停在连廊中段的砖柱、栏杆和窗列外。游戏内仅开放楼外。中行有独立导航。",
  ),
  exterior(
    "b382458",
    "南光七",
    [-478, -72],
    along(gallery, 13.4, 5.8),
    along(gallery, 15, -3.18),
    () => gallery.floor + 1.75,
    "西段短阶外 · 楼外连廊",
    "从三家村广场沿铺地到连廊西段短阶，认黑色栏杆和砖墙窗列。可沿楼外连廊步行，游戏内不进宿舍。",
  ),
  porch(
    "b382460",
    "南光八",
    [-456.8, -100.5],
    154987218,
    0,
    8.2,
    "从广场沿路绕到楼北侧，看浅色门柱和挑檐下的深色玻璃双门。",
  ),
];

export function nanguangHomeVisit(key: string) {
  return nanguangHomes.find((home) => home.key === key);
}

export function nanguangHomeAt(x: number, z: number) {
  return nanguangHomes.find(({ walk, look }) => {
    const dx = look[0] - walk[0];
    const dz = look[1] - walk[1];
    const length = Math.hypot(dx, dz);
    const sx = x - walk[0];
    const sz = z - walk[1];
    const depth = (sx * dx + sz * dz) / length;
    const across = (sx * dz - sz * dx) / length;
    return depth > -1.8 && depth < length && Math.abs(across) <= 2.55;
  })?.key;
}
