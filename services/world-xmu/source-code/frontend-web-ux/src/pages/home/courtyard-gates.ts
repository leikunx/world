import type { Place } from "./campus-index";
import type { Pair } from "./geography";
import { lingyunGatePlaces } from "./lingyun-gates";
import { residenceArrival } from "./residence-arrivals";
import { fengtingPoint, residenceLines, type ResidenceEdge } from "./residence-lines";

const westGap = "到路口后沿西侧巷道向南，沿西院门南侧的浅色石条穿过栏杆缺口。";
const jingxianDetour = "沿敬贤路北行，转到笃行对街，沿院栏绕至西院门南侧缺口。";
const dananDetour = "沿门外巷道走，向北接幼儿园前街，向南接住宅小路。";

// The passage is beside the west gate's leaf, at the break in the fence.
const west = fengtingPoint(-40, 31.9);
const [fengting4X, fengting4Z] = residenceArrival("b390917")!.walk;
export const fengtingWestWalk = [
  west,
  fengtingPoint(-34, 31.9),
  [fengting4X!, fengting4Z!],
] satisfies [Pair, Pair, Pair];
export const fengtingWestPassage = { x: west[0], z: west[1] };

function gateLine(name: string) {
  return residenceLines.find(([line, kind]) => line === name && kind === "gate")!;
}
const [northLintel, southLintel] = residenceLines
  .filter(([name, kind]) => name === "大南北巷门楼" && kind === "gate")
  .sort((a, b) => a[2][0]![1] - b[2][0]![1]);

function gatePlace(
  id: number,
  name: string,
  edge: ResidenceEdge,
  streetNormal: 1 | -1,
  setback: number,
  aliases: string[],
  direction: string,
): Place {
  const [a, b] = edge[2] as [Pair, Pair];
  const x = (a[0] + b[0]) / 2;
  const z = (a[1] + b[1]) / 2;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const offset = (streetNormal * setback) / Math.hypot(dx, dz);
  return {
    key: "courtyard-" + id,
    name,
    kind: "院门",
    noStamp: true,
    x,
    z,
    walk: [x + dz * offset, z - dx * offset],
    look: [x, z],
    aliases: [String(id), ...aliases],
    access: { label: "游戏内闭门 · 外侧查看", hint: "游戏内闭门。" + direction },
  };
}

const westGate = {
  ...gatePlace(
    380,
    "丰庭园区西院门",
    gateLine("丰庭西院"),
    1,
    4,
    ["丰庭西院门", "C144"],
    "沿浅色石条走门南侧的栏杆缺口。",
  ),
  // Keep the gate jamb and the passable gap in the same arrival view.
  look: fengtingPoint(-37, 30.4),
};

const jingxianGates = [
  gatePlace(
    378,
    "丰庭园区敬贤路弧顶院门",
    gateLine("丰庭东院"),
    1,
    4,
    ["敬贤路弧顶院门", "丰庭东院门", "C5"],
    jingxianDetour,
  ),
  gatePlace(
    379,
    "丰庭园区敬贤路伸缩门",
    gateLine("丰庭东院伸缩门"),
    1,
    4,
    ["敬贤路伸缩门", "丰庭东院伸缩门", "C142"],
    jingxianDetour,
  ),
];

export const courtyardGatePlaces: Place[] = [
  gatePlace(
    376,
    "丰庭园区北院门",
    gateLine("丰庭北院"),
    1,
    4,
    ["丰庭北院门", "C3"],
    "沿院栏向西。" + westGap,
  ),
  gatePlace(
    377,
    "丰庭园区北院小门",
    gateLine("丰庭北院小门"),
    1,
    3.9,
    ["丰庭北院小门", "C138"],
    "沿院栏向西经过宽门。" + westGap,
  ),
  gatePlace(
    383,
    "大南北巷北侧石门楼",
    northLintel!,
    -1,
    4,
    ["大南北巷北门楼", "C109"],
    dananDetour,
  ),
  gatePlace(
    384,
    "大南北巷南侧石门楼",
    southLintel!,
    -1,
    4,
    ["大南北巷南门楼", "C112"],
    dananDetour,
  ),
  westGate,
  ...jingxianGates,
  ...lingyunGatePlaces,
];

export function courtyardGateAt(x: number, z: number) {
  let nearest: Place | undefined;
  let range = 7 * 7;
  for (const gate of courtyardGatePlaces) {
    const dx = x - gate.x;
    const dz = z - gate.z;
    const [streetX, streetZ] = gate.walk;
    const distance = dx * dx + dz * dz;
    const streetSide = dx * (streetX! - gate.x) + dz * (streetZ! - gate.z) > 0;
    if (distance < range && (gate === westGate || streetSide)) {
      nearest = gate;
      range = distance;
    }
  }
  return nearest;
}
