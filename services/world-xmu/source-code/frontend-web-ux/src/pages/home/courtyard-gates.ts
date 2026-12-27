import type { Place } from "./campus-index";
import type { Outline, Pair } from "./geography";
import { residenceArrival } from "./residence-arrivals";
import { fengtingPoint, residenceLines, type ResidenceEdge } from "./residence-lines";

const westGap = "到路口后沿西侧巷道向南，可经西院门旁的栏杆缺口步行。";
const dananDetour = "沿门外巷道走，向北接幼儿园前街，向南接住宅小路。";

// The passage is beside the west gate's leaf, at the break in the fence.
const west = fengtingPoint(-40, 31.9);
const [fengting4X, fengting4Z] = residenceArrival("b390917")!.walk;
export const fengtingWestWalk: Outline = [
  west,
  fengtingPoint(-34, 31.9),
  [fengting4X!, fengting4Z!],
];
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
];

export function courtyardGateAt(x: number, z: number) {
  return courtyardGatePlaces.find((gate) => {
    const dx = x - gate.x;
    const dz = z - gate.z;
    const [streetX, streetZ] = gate.walk;
    return dx * dx + dz * dz < 49 && dx * (streetX! - gate.x) + dz * (streetZ! - gate.z) > 0;
  });
}
