import { map, type Pair } from "./geography";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { along, galleryEntry, rows, shopFront, type Front } from "./public-places";
import { terrainHeight } from "./relief";

type Approach = {
  frame: Front;
  between: readonly [left: number, right: number, inner: number, outer: number];
};

function visit(
  key: string,
  name: string,
  walk: Pair,
  look: Pair,
  height: () => number,
  label: string,
  hint: string,
  approach: Approach,
) {
  return {
    key,
    name,
    walk,
    look,
    get lookY() {
      return height();
    },
    get pitch() {
      return Math.atan2(
        terrainHeight(...walk) + 1.62 - height(),
        Math.hypot(look[0] - walk[0], look[1] - walk[1]),
      );
    },
    access: { label, hint },
    approach,
  };
}

function gallery(key: string, name: string) {
  const row = rows.find(({ building }) => building === key)!;
  const { u, approach } = galleryEntry(row);
  return visit(
    key,
    name,
    along(row, u, approach),
    along(row, u, shopFront + 0.35),
    () => row.floor + 1.85,
    "宿舍 · 楼外连廊",
    "从中央短阶上楼外连廊。住宅参观到此为止。实景宿舍门位与开放情况待核。",
    { frame: row, between: [u - 2.6, u + 2.6, shopFront, approach + 0.6] },
  );
}

const sevenLot = 560033607;
const outline = map.buildings.find(([id]) => id === sevenLot)![2];
const face = frontagePlan(outline, bayWidth(sevenLot), sevenLot).find(
  (candidate) => candidate.entry && Math.cos(candidate.yaw) > 0,
)!;
const door = publicPorch(sevenLot, face)!;

const homes = [
  gallery("b389897", "芙蓉5"),
  gallery("b389914", "芙蓉6"),
  visit(
    "b389920",
    "芙蓉7",
    // This side of the lane has room for the player's camera and a direct
    // approach to the steps. The former stop hugged the hedge at the wall.
    along(face, door - 6.8, 3.3),
    // Aim at the lower tread so walking forward joins the steps.
    along(face, door, 1.95),
    () => porchLevel({ ...face, door }) + 2.34,
    "宿舍楼外 · 门不通行",
    "沿黑色栏杆内侧的窄巷走向红色门檐和深色双门。可到门外短阶，游戏内双门关闭。实景宿舍门位与开放情况待核。",
    { frame: face, between: [door - 7.7, door + 2.4, 1.05, 4.12] },
  ),
];

export function furongHomeVisit(key: string) {
  return homes.find((home) => home.key === key);
}

export function furongHomeAt(x: number, z: number) {
  return homes.find(
    ({
      approach: {
        frame,
        between: [left, right, inner, outer],
      },
    }) => {
      const dx = x - frame.x;
      const dz = z - frame.z;
      const c = Math.cos(frame.yaw);
      const s = Math.sin(frame.yaw);
      const u = dx * c - dz * s;
      const v = dx * s + dz * c;
      return u >= left && u <= right && v >= inner && v <= outer;
    },
  )?.key;
}
