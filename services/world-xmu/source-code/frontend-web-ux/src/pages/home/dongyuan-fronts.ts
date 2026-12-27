import { familyFrame, familyLook, familyWalk, familyYaw } from "./huaqiao-approach";
export { huaqiaoArrivalTilt } from "./huaqiao-approach";
import { map, type Pair } from "./geography";
import { frameAt } from "./lot-kit";
import { bayWidth, frontagePlan, porchLevel, publicPorch } from "./porch-plan";
import { terrainHeight } from "./relief";

type Access = { label: string; hint: string };
type Front = {
  key: string;
  name: string;
  walk: Pair;
  look: Pair;
  lookY: number;
  pitch: number;
  access: Access;
  at(x: number, z: number): boolean;
};

function eyePitch(walk: Pair, look: Pair, height: number) {
  const eye = terrainHeight(...walk) + 1.62;
  return Math.atan2(eye - height, Math.hypot(look[0] - walk[0], look[1] - walk[1]));
}

// The generic model's porch gives players an exterior reference on the
// correct lot. Its geometry supplies no evidence of a real entrance.
function porch(
  key: string,
  name: string,
  id: number,
  standOff: number,
  access: Access,
  side = 0,
): Front {
  const outline = map.buildings.find(([building]) => building === id)![2];
  const face = frontagePlan(outline, bayWidth(id), id).find(
    (candidate) => publicPorch(id, candidate) !== undefined,
  )!;
  const bay = publicPorch(id, face)!;
  const { yaw } = face;
  const x = face.x + Math.cos(yaw) * bay;
  const z = face.z - Math.sin(yaw) * bay;
  const project = frameAt(x, z, yaw);
  const walk = project(side, standOff);
  const look = project(0, 0.76);
  return {
    key,
    name,
    walk,
    look,
    get lookY() {
      return porchLevel({ ...face, door: bay }) + 3.2;
    },
    get pitch() {
      return eyePitch(walk, look, this.lookY);
    },
    access,
    at(east, south) {
      const dx = east - x;
      const dz = south - z;
      const depth = dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const across = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      return depth >= 0.5 && depth <= standOff + 1.8 && Math.abs(across) <= 4.8;
    },
  };
}

export const dongyuanFamilyFront: Front = {
  key: "b393354",
  name: "华侨之家",
  walk: familyWalk,
  look: familyLook,
  get lookY() {
    return terrainHeight(...familyFrame(-0.2, 8.3)) + 0.118 + 3.49;
  },
  get pitch() {
    return eyePitch(familyWalk, familyLook, this.lookY);
  },
  access: {
    label: "金字门楣外 · 仅外观",
    hint: "沿岔路绕到红砖楼南侧铺地，认金字门楣和红色双开门。游戏内仅开放楼外参观。",
  },
  at(x, z) {
    const dx = x - familyLook[0];
    const dz = z - familyLook[1];
    const depth = dx * Math.sin(familyYaw) + dz * Math.cos(familyYaw);
    const across = dx * Math.cos(familyYaw) - dz * Math.sin(familyYaw);
    return depth >= -1.3 && depth <= 11 && Math.abs(across) <= 4.8;
  },
};

// Stand west of the facade axis so the third-person boom clears the verge.
export const dongyuanComplexFront = porch(
  "b389971",
  "综合楼",
  560033617,
  6.8,
  {
    label: "北侧雨棚外 · 仅外观",
    hint: "沿球场东侧道路走到综合楼北侧雨棚外，可看棕色台基和门廊。游戏内仅开放楼外参观。",
  },
  2.5,
);

export const dongyuanDiningFront = porch("b389965", "东苑餐厅", 560033615, 5.25, {
  label: "楼外参考 · 入口待核",
  hint: "沿球场东侧小路往南，绕过浅色楼角，到南侧雨棚外看校图餐饮区域。餐厅入口及营业状态待核。",
});

export const dongyuanFronts = [dongyuanFamilyFront, dongyuanComplexFront, dongyuanDiningFront];

export function dongyuanVisit(key: string) {
  if (key === "p389983") return dongyuanDiningFront;
  return dongyuanFronts.find((site) => site.key === key);
}

export function dongyuanAt(x: number, z: number) {
  return dongyuanFronts.find((site) => site.at(x, z))?.key;
}
