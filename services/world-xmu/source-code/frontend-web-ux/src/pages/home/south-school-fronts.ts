import { collegeFrames } from "./college-scenes";
import { map, type Pair } from "./geography";
import { frameAt } from "./lot-kit";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { terrainHeight } from "./relief";

type Access = { label: string; hint: string };
type ExteriorVisit = {
  walk: Pair;
  look: Pair;
  pitch: number;
  access: Access;
};

function exterior(
  project: ReturnType<typeof frameAt>,
  standOff: number,
  focus: number,
  height: () => number,
  access: Access,
): ExteriorVisit {
  const walk = project(0, standOff);
  const look = project(0, focus);
  return {
    walk,
    look,
    get pitch() {
      const eye = terrainHeight(...walk) + 1.62;
      return Math.atan2(eye - height(), Math.hypot(look[0] - walk[0], look[1] - walk[1]));
    },
    access,
  };
}

// A shared survey porch is an in-game landmark. The real doorway remains to be verified.
function porch(id: number, edge: number, standOff: number, access: Access) {
  const outline = map.buildings.find(([building]) => building === id)?.[2];
  if (!outline) return;
  const face = frontagePlan(outline, bayWidth(id), id).find(({ index }) => index === edge);
  if (!face) return;
  const door = publicPorch(id, face);
  if (door === undefined) return;
  const project = frameAt(face.x, face.z, face.yaw);
  return exterior(
    (_, depth) => project(door, depth),
    standOff,
    0.63,
    () => porchLevel({ ...face, door }) + 2.6,
    access,
  );
}

const chengzhi = collegeFrames.chengzhi;
const education = collegeFrames.education;

export const chengzhiExterior = exterior(
  frameAt(...chengzhi),
  12.5,
  2.55,
  () => terrainHeight(chengzhi[0], chengzhi[1]) + 4,
  {
    label: "面向上弦场的一侧 · 仅外观",
    hint: "沿上弦场一侧的楼前缓坡走到台阶外，面向成智楼牌匾。游戏内仅开放楼外参观。",
  },
);

const visits = new Map<string, ExteriorVisit | undefined>([
  ["b382432", chengzhiExterior],
  [
    "b382434",
    porch(155906955, 2, 5.25, {
      label: "窄巷门廊 · 门位待核",
      hint: "沿两栋楼之间的窄巷走到短台阶外，面向模型里的玻璃门。实景门位待核，游戏内仅开放外观。",
    }),
  ],
  [
    "b382438",
    exterior(
      frameAt(...education),
      11,
      4.9,
      () => terrainHeight(education[0], education[1]) + 4.68,
      {
        label: "南侧圆柱雨棚 · 仅外观",
        hint: "绕到楼南面的铺地，沿短台阶朝圆柱雨棚走。游戏内仅开放楼外参观。",
      },
    ),
  ],
  [
    "b382440",
    porch(155906972, 5, 8, {
      label: "北侧红檐 · 门位待核",
      hint: "沿南光楼间缓坡走到北侧红檐外，面向模型门廊。实景门位待核，游戏内仅开放外观。",
    }),
  ],
]);

export function southSchoolVisit(key: string) {
  return visits.get(key);
}
