import type { Place } from "./campus-index";
import type { WalkTarget } from "./game";

type Coordinate = readonly [x: number, z: number];
type Address = {
  code: string;
  walk: Coordinate;
  look: Coordinate;
  pitch: number;
  label: string;
  hint: string;
  entrance?: true;
  location?: { name: string; en: string; halfWidth: number };
  reference?: true;
};

// These positions describe the existing game model. The directory retains
// the university map pins and links for the actual buildings and facilities.
const addresses = new Map<string, Address>([
  [
    "b390018",
    {
      code: "091",
      walk: [873.25, 461.67],
      look: [872.24, 466.41],
      pitch: -0.12,
      label: "铺地门前 · 仅楼外",
      hint: "从组团内侧的铺地看玻璃门和台阶。游戏内未开放室内。",
      entrance: true,
      location: { name: "海韵办公楼", en: "Haiyun Office Building", halfWidth: 2.5 },
    },
  ],
  [
    "b390022",
    {
      code: "093",
      walk: [846.1641295, 425.2623604],
      look: [846.9, 417.06],
      pitch: -0.12,
      label: "正面台阶 · 仅楼外",
      hint: "面向楼名下的玻璃门，可走上台阶。游戏内未开放室内。",
      entrance: true,
      location: { name: "海韵实验楼", en: "Haiyun Laboratory", halfWidth: 4 },
    },
  ],
  [
    "b390027",
    {
      code: "094",
      walk: [745.3, 400.77],
      look: [739.49, 400.86],
      pitch: -0.09,
      label: "东侧门廊 · 仅楼外",
      hint: "从东侧小路看科研一号楼门牌和门廊。游戏内未开放室内。",
      entrance: true,
      location: { name: "海韵科研楼1", en: "Haiyun Research Building 1", halfWidth: 2.4 },
    },
  ],
  [
    "b390029",
    {
      code: "095",
      walk: [733, 436.15],
      look: [734.5, 451.95],
      pitch: 0.025,
      label: "北侧路边 · 楼外参照",
      hint: "在道路南侧看整排窗和楼间空隙。游戏内未开放室内，实际入口待核。",
      location: { name: "海韵科研楼2", en: "Haiyun Research Building 2", halfWidth: 2.5 },
    },
  ],
  [
    "b390031",
    {
      code: "096",
      walk: [763.5, 366.94],
      look: [763.41, 358.04],
      pitch: -0.15,
      label: "正面门廊 · 仅楼外",
      hint: "从两棵树之间沿石阶到玻璃门外。游戏内未开放室内。",
      entrance: true,
      location: {
        name: "物理机电航空大楼",
        en: "Physical Science and Engineering",
        halfWidth: 8.3,
      },
    },
  ],
  [
    "p1585150",
    {
      code: "C309",
      walk: [948.66, -509.61],
      look: [943.5, -514.1],
      pitch: -0.06,
      label: "红砖通道 · 楼外参照",
      hint: "游戏仅标示附近楼宇。楼梯口和急救设备位置请查看厦大校图及现场标识。",
      reference: true,
    },
  ],
  [
    "p396366",
    {
      code: "C311",
      walk: [852.84, 454.08],
      look: [850.88, 460.78],
      pitch: -0.07,
      label: "组团内侧 · 楼外参照",
      hint: "游戏仅标示附近楼宇。C 栋入口及室内急救设备位置请查看厦大校图及现场标识。",
      reference: true,
    },
  ],
]);

export function haiyunAcademicAddress(place: Place): Place | undefined {
  const address = addresses.get(place.key);
  if (!address) return;
  return {
    ...place,
    aliases: [...new Set([...(place.aliases ?? []), address.code])],
    walk: [...address.walk],
    look: [...address.look],
    pitch: address.pitch,
    access: { label: address.label, hint: address.hint },
    ...(address.reference && { noStamp: true }),
  };
}

export function haiyunAcademicTarget(place: Place): WalkTarget | undefined {
  const address = addresses.get(place.key);
  if (!address) return;
  const [x, z] = address.walk;
  const [lookX, lookZ] = address.look;
  const heading = { x: lookX, z: lookZ };
  return {
    key: place.key,
    name: address.reference ? address.label : place.name,
    x,
    z,
    pitch: address.pitch,
    surface: "ground",
    arrivalHint: address.label,
    ...(address.entrance ? { entrance: heading } : { lookAt: heading }),
    ...(address.reference && {
      reference: { label: address.label, hint: address.hint, hideStamp: true },
    }),
  };
}

export function haiyunAcademicLocation(x: number, z: number) {
  if (x < 725 || x > 885 || z < 355 || z > 470) return;
  for (const { walk, look, location } of addresses.values()) {
    if (!location) continue;
    const dx = look[0] - walk[0];
    const dz = look[1] - walk[1];
    const length = Math.hypot(dx, dz);
    const u = x - walk[0];
    const v = z - walk[1];
    const along = (u * dx + v * dz) / length;
    const across = (u * dz - v * dx) / length;
    if (along >= -1.2 && along <= length + 0.45 && Math.abs(across) <= location.halfWidth)
      return { name: location.name, en: location.en };
  }
}
