import { haiyunWestDescription } from "./haiyun-west-descriptions";
import type { Game, WalkTarget } from "./game";
import { haiyunBlockWalk } from "./haiyun-block-approaches";

type Coordinate = [x: number, z: number];
type Approach = { walk: Coordinate; look: Coordinate; pitch: number };
type Reference = {
  key: string;
  code: string;
  displayName: string;
  aliases: string[];
  access: { label: string; hint: string };
  approach?: Approach;
};

// These labels describe visible parts of the current model. The catalog IDs
// and legacy search terms stay available alongside the exterior descriptions.
const references: Reference[] = [
  {
    key: "seaside-N03",
    code: "N03",
    displayName: "海韵北侧围栏内 · 网格窗楼外",
    aliases: [
      "N03",
      "海韵街区 · N03",
      "海韵街区N03",
      "海韵网格窗楼外",
      haiyunWestDescription("seaside-N03")!.displayName,
    ],
    access: {
      label: "北侧草地 · 楼外参照",
      hint: "从园区内侧沿路到北侧草地，看成排的网格窗。围栏外的道路也可向西南远眺。楼名与入口待核。",
    },
    approach: { walk: [932, 189], look: [932, 197.5], pitch: -0.12 },
  },
  {
    key: "seaside-N10",
    code: "P488",
    displayName: "科研楼2东侧 · 浅墙窗列外",
    aliases: ["P488", "N10", "海韵街区 · N10", "海韵街区N10", "浅墙窗列外"],
    access: {
      label: "北侧草坡 · 楼外参照",
      hint: "从科研楼2向东，沿游戏草坡走到浅色墙外，可辨红褐竖管和成排深色窗。楼名与入口待核。",
    },
    approach: { walk: [768.88, 447.64], look: [768.45, 453], pitch: -0.09 },
  },
  {
    key: "seaside-N11",
    code: "P489",
    displayName: "科研楼2南侧 · 狭长楼外",
    aliases: ["P489", "N11", "海韵街区 · N11", "海韵街区N11", "科研楼2南侧狭长楼"],
    access: {
      label: "狭长楼北侧 · 楼外参照",
      hint: "从科研楼2先沿路向西，再顺可通行的园路绕到狭长楼北侧。近处围栏隔开了直达方向。楼名与入口待核。",
    },
  },
  {
    key: "east-1",
    code: "P437",
    displayName: "海韵教学楼群东端 · 楼外",
    aliases: ["P437", "海韵教学区 · 2", "海韵教学区2", "海韵教学楼群东端"],
    access: {
      label: "东端楼翼北侧 · 楼外参照",
      hint: "沿站牌旁的组团道路到东端楼翼北面，观察红墙窗列和浅色转角。该翼的楼名与入口待核。",
    },
  },
  {
    key: "east-3",
    code: "P438",
    displayName: "海韵教学楼群西端 · 红柱窗墙外",
    aliases: ["P438", "海韵教学区 · 4", "海韵教学区4", "海韵教学楼群西端"],
    access: {
      label: "红柱窗墙西侧 · 楼外参照",
      hint: "沿南侧草坡绕到楼群西端，红褐竖柱与横窗在前。该翼的楼名与入口待核。",
    },
  },
  {
    key: "east-5",
    code: "P439",
    displayName: "物理机电航空大楼东南 · 红柱楼外",
    aliases: ["P439", "海韵教学区 · 6", "海韵教学区6", "红柱楼北侧"],
    access: {
      label: "红柱楼北侧 · 楼外参照",
      hint: "从物理机电航空大楼一侧绕到红柱楼北面，可见玻璃门、台阶和侧窗。该翼的楼名与实际通行待核。",
    },
  },
];

export function haiyunBlockReference(key?: string) {
  return references.find((reference) => reference.key === key);
}

export function haiyunBlockApproach(key: string) {
  return haiyunBlockReference(key)?.approach ?? haiyunBlockWalk(key);
}

export function haiyunBlockTarget(key: string): WalkTarget | undefined {
  const reference = haiyunBlockReference(key);
  const approach = haiyunBlockApproach(key);
  if (!reference || !approach) return;
  return {
    key,
    name: reference.displayName,
    x: approach.walk[0],
    z: approach.walk[1],
    lookAt: { x: approach.look[0], z: approach.look[1] },
    pitch: approach.pitch,
    surface: "ground",
    reference: { label: reference.displayName, hint: reference.access.hint },
  };
}

export function haiyunBlockLocationAt(game: Game) {
  const { x, z } = game.player;
  if (x < 710 || x > 950 || z < 180 || z > 501) return;
  if (!game.walkingOnGround || game.underground || game.footSupport?.floor) return;
  if (game.loadedAt && !game.loadedAt(game.player)) return;
  let nearest: Reference | undefined;
  let distance = Infinity;
  let second = Infinity;
  for (const reference of references) {
    const approach = reference.approach ?? haiyunBlockWalk(reference.key);
    if (!approach) continue;
    const [u, v] = approach.walk;
    const gap = Math.hypot(u - x, v - z);
    if (gap > 4 || (game.loadedAt && !game.loadedAt({ x: u, z: v }))) continue;
    // Floor-level HUD labels stay with the same side of the nearby boundary.
    const steps = Math.max(1, Math.ceil(gap / 0.45));
    let clear = true;
    for (let i = 0; i <= steps; i++) {
      if (!game.clearFootstep(x + ((u - x) * i) / steps, z + ((v - z) * i) / steps)) {
        clear = false;
        break;
      }
    }
    if (!clear) continue;
    if (gap < distance) {
      second = distance;
      distance = gap;
      nearest = reference;
    } else if (gap < second) second = gap;
  }
  if (nearest && second - distance > 0.55)
    return { key: nearest.key, name: nearest.displayName, hint: nearest.access.hint };
}
