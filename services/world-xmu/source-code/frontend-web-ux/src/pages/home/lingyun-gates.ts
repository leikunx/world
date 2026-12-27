import type { Place } from "./campus-index";
import { distanceToSegment, type Pair } from "./geography";
import { lingyunGateApproaches, lingyunNorthStairApproach } from "./lingyun-pass";

const closed = "游戏内闭门 · 外侧查看";
const westTurn: Pair = [-346.01, -391.08];
const westRail: Pair = [-343.51, -379.3];
const westLook = lingyunGateApproaches[372].center;
const meetingHint = "在短坡口南侧黑栏旁会合。抬头可见挡土墙和坡上的西院门。";
const westTurnHint =
  "沿挡土墙旁的短坡去六舍西院门外。游戏内闭门。去凌云6楼前，沿路向北走上坡岔口。";

export const lingyunStreetMeetingPlace: Place = {
  key: "lingyun-street-meeting",
  name: "凌云北路街边会合点",
  kind: "会合点",
  x: -342.5,
  z: -379.3,
  walk: [-342.5, -379.3],
  look: [westLook.x, westLook.z],
  aliases: ["凌云街边会合点", "凌云北路会合点", "凌云6街边等人", "街边等人"],
  noStamp: true,
  access: { label: "黑栏旁 · 街边会合", hint: meetingHint },
};
const gates = [
  {
    id: 371,
    name: "凌云北路东院门",
    aliases: ["凌云北路东门", "C67"],
    label: closed,
    streetHint: "游戏内闭门。浅柱间是金饰铁门，门后是石阶。进院向南绕过院栏南端。现实门禁待核。",
    insideHint: "台阶下的院门在游戏内关闭。沿上方院侧小路向南绕过栏杆南端，接凌云北路。",
    insideApproach: lingyunNorthStairApproach,
  },
  {
    id: 372,
    name: "凌云六舍西院门",
    aliases: ["凌云六舍西门", "凌云6西院门", "C131"],
    label: closed,
    streetHint:
      "游戏内闭门。黑铁门在挡土墙旁的短坡上。去凌云6楼前，向北经上坡岔口和上方路口。现实门禁待核。",
    insideHint:
      "六舍西院门在游戏内关闭。沿楼外小路向北，经上方路口下到凌云北路。可在短坡口南侧黑栏旁会合。",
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
    streetPoint: pair(street),
    apron: pair(inside),
    approach: pair(gate.insideApproach),
  };
});

export const lingyunGatePlaces = entries.map(({ place }) => place);

export function lingyunGateApproachAt(x: number, z: number) {
  const meeting = lingyunStreetMeetingPlace;
  if (Math.hypot(x - meeting.x, z - meeting.z) < 1.5)
    return { place: meeting, side: "street" as const, hint: meetingHint };

  for (const { gate, place, center, street, streetPoint, apron, approach } of entries) {
    const dx = x - place.x;
    const dz = z - place.z;
    const streetSide = dx * (street.x - place.x) + dz * (street.z - place.z) > 0;
    if (streetSide) {
      if (Math.hypot(dx, dz) < 7) return { place, side: "street" as const, hint: gate.streetHint };
      if (
        gate.id === 372 &&
        (distanceToSegment(x, z, westTurn, streetPoint) < 2.5 ||
          distanceToSegment(x, z, westRail, streetPoint) < 2.5)
      ) {
        return { place, side: "street" as const, hint: westTurnHint };
      }
    } else if (
      distanceToSegment(x, z, center, apron) < 4.5 ||
      distanceToSegment(x, z, apron, approach) < 4.5
    ) {
      return { place, side: "inside" as const, hint: gate.insideHint };
    }
  }
}
