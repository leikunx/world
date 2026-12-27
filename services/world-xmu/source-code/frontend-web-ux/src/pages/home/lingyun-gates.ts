import type { Place } from "./campus-index";
import { distanceToSegment, type Pair } from "./geography";
import { lingyunGateApproaches, lingyunNorthStairApproach } from "./lingyun-pass";

const closed = "游戏内闭门 · 外侧查看";
const gates = [
  {
    id: 371,
    name: "凌云北路东院门",
    aliases: ["凌云北路东门", "C67"],
    label: closed,
    streetHint: "游戏内闭门。沿凌云北路向南绕过院栏南端，再沿坡路上行。",
    insideHint: "台阶下的院门在游戏内关闭。留在坡上，沿院侧小路向南绕过栏杆南端，接凌云北路。",
    insideApproach: lingyunNorthStairApproach,
  },
  {
    id: 372,
    name: "凌云六舍西院门",
    aliases: ["凌云六舍西门", "凌云6西院门", "C131"],
    label: "街侧待核 · 外侧查看",
    streetHint: "西院门街侧待核。沿凌云北路往北，在上坡岔口转上坡路，经上方路口去凌云6。",
    insideHint: "西院门街侧待核。返回凌云6外的小路，向北经上方路口，再沿坡路下到凌云北路。",
    // The walk from the residence reaches the hedge before the lower apron.
    insideApproach: { x: -329.89, z: -398.93 },
  },
  {
    id: 373,
    name: "凌云四舍东院门",
    aliases: ["凌云四舍东门", "凌云4东院门", "C71"],
    label: closed,
    streetHint: "游戏内闭门。沿外侧坡路向北，在栏杆北端绕到院侧。",
    insideHint: "东院门在游戏内关闭。沿院内栏杆向北，到北端绕回外侧坡路。",
    insideApproach: lingyunGateApproaches[373].inside,
  },
] as const;

const pair = ({ x, z }: { x: number; z: number }): Pair => [x, z];
const entries = gates.map((gate) => {
  const { center, street, inside } = lingyunGateApproaches[gate.id];
  const place: Place = {
    ...center,
    key: "courtyard-" + gate.id,
    kind: "院门",
    name: gate.name,
    aliases: [String(gate.id), "凌云园区入口", ...gate.aliases],
    walk: pair(street),
    look: pair(center),
    noStamp: true,
    access: { label: gate.label, hint: gate.streetHint },
  };
  return {
    gate,
    place,
    center: pair(center),
    street,
    apron: pair(inside),
    approach: pair(gate.insideApproach),
  };
});

export const lingyunGatePlaces = entries.map(({ place }) => place);

export function lingyunGateApproachAt(x: number, z: number) {
  for (const { gate, place, center, street, apron, approach } of entries) {
    const dx = x - place.x;
    const dz = z - place.z;
    const streetSide = dx * (street.x - place.x) + dz * (street.z - place.z) > 0;
    if (streetSide) {
      if (Math.hypot(dx, dz) < 7) return { place, side: "street" as const, hint: gate.streetHint };
    } else if (
      distanceToSegment(x, z, center, apron) < 4.5 ||
      distanceToSegment(x, z, apron, approach) < 4.5
    ) {
      return { place, side: "inside" as const, hint: gate.insideHint };
    }
  }
}
