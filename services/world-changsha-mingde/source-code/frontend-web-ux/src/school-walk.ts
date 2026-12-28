import {
  bridgeAt,
  classAt,
  onStairs,
  walkingWing,
  schools,
  storey,
  levelY,
  type School,
} from "./school-plan";
import { internationalName } from "./dining-places";
import type { State } from "./navigation";
import type { Place } from "./site";

// Keep the ten-stop stamp circuit independent of interior visits.
const mainWing = schools.find((p) => p.clock)!;
export const wingIds = [
  "lecheng-north",
  "lecheng-middle",
  "lecheng-south",
  "international",
  "dacai",
  "chengde-north",
  "chengde-south",
] as const;
export const floorNumber = (rise: number) => Math.floor((rise + 0.001) / storey) + 1;
// Count playable rooms west to east on this floor. An open bay at ground
// level may carry classrooms above it, so a section index is not a room number.
export function floorRooms(wing: School, level: number) {
  return wing.rooms.filter((room) => room.y === levelY(level - 1));
}
export function defaultClass(wing: School, level: number) {
  // Retain the original landing for links without a room selection.
  const section =
    wing.sections.find((s) => s.a > wing.stair.x && s.type === "room") ??
    wing.sections.find((s) => s.type === "room")!;
  return section.rooms[level - 1]!;
}
export function visitSchool(
  id: string | null,
  level = 1,
  wingId?: string | null,
  room = 0,
): Place | undefined {
  if (id !== "classroom" && id !== "stairs" && id !== "passage") return;
  const wing = schools[wingIds.findIndex((id) => id === wingId)] ?? mainWing;
  const k = Number.isInteger(level) && level > 0 && level <= wing.n ? level - 1 : 0;
  const rise = k * storey;
  const selected =
    id === "classroom" && Number.isInteger(room) && room > 0
      ? floorRooms(wing, k + 1)[room - 1]
      : undefined;
  const r = selected ?? defaultClass(wing, k + 1);
  const center = (r.front + r.back) / 2;
  if (id === "classroom")
    return {
      id,
      name: "教室",
      x: r.right - 1.05,
      z: center + 0.73,
      rise,
      heading: -85,
      pitch: -3,
      pin: [r.left + 0.1, r.y + 1.9, center],
      note: "沿过道走到讲台，前后门通向外廊。",
    };
  if (id === "stairs")
    return {
      id,
      name: "楼梯间",
      x: k === wing.n - 1 ? wing.stair.down : wing.stair.up,
      z: wing.face + 1.37,
      rise,
      heading: 180,
      pitch: k === wing.n - 1 ? -17 : 4,
      pin: [wing.stair.x, r.y + 1.5, wing.stair.turn],
      note: "沿扶手上楼，到平台后转身走另一段。",
    };
  return {
    id,
    name: "架空连廊",
    x: 62,
    z: -28.59,
    heading: -4,
    pitch: 1,
    pin: [62, 1.9, -34],
    note: "穿过乐诚堂首层，左右两侧连接庭院和外廊。",
  };
}

export function interior(st: Pick<State, "x" | "z" | "rise" | "flying">) {
  if (st.flying) return;
  const { x, z, rise } = st;
  const level = floorNumber(rise);
  const p = walkingWing(x, z, rise);
  if (!p) {
    if (bridgeAt(x, z))
      return { id: "passage", name: "成德楼连廊", level, area: "成德楼", heading: 0, pitch: 0 };
    if (x > 64.7 && x < 76 && Math.abs(z + 34) > 12 && Math.abs(z + 34) < 38.3)
      return {
        id: "arcade",
        name: "拱廊",
        level,
        area: "乐诚堂",
        heading: z < -34 ? 0 : 180,
        pitch: 2,
      };
    return;
  }
  const area = wingIds[p.index] === "international" ? internationalName : p.name;
  if (classAt(p, x, z, rise))
    return { id: "classroom", name: "教室", level, area, heading: -90, pitch: -3 };
  if (x > p.stair.a && x < p.stair.b && z > p.front - 1.47 && z < p.back) {
    const up = x < p.stair.x;
    return {
      id: "stairs",
      name: "楼梯间",
      level,
      area,
      heading: up ? 180 : 0,
      pitch: onStairs(p, x, z) ? 12 : -8,
    };
  }
  if (z >= p.front && z <= p.back)
    return {
      id: "passage",
      name: rise ? "转角连廊" : "架空连廊",
      level,
      area,
      heading: 0,
      pitch: 1,
    };
  return {
    id: "gallery",
    name: p.clock ? "乐诚堂外廊" : "教学外廊",
    level,
    area,
    heading: z < p.front ? 90 : -90,
    pitch: 0,
  };
}

// Aim the wayfinder at a usable opening. Never point at the centre of a
// room full of desks or through the high side of a stairwell.
export function indoorTarget(st: State, label: NonNullable<ReturnType<typeof interior>>) {
  const { x, z, rise } = st;
  const p = walkingWing(x, z, rise);
  if (!p) return;
  const r = classAt(p, x, z, rise);
  if (r)
    return {
      title: "外廊",
      x: x < (r.left + r.right) / 2 ? r.left + 1.05 : r.right - 1.05,
      z: p.face + 1.2,
    };
  const s = p.stair;
  if (label.id === "stairs") {
    if (z > s.start && z < s.turn - 0.1)
      return { title: "平台", x: x < s.x ? s.up : s.down, z: s.landing };
    if (z >= s.turn - 0.1) return { title: "转身", x: x < s.x ? s.down : s.up, z: s.start };
    return rise > 0
      ? { title: "下楼", x: s.down, z: s.start + 0.62 }
      : { title: "上楼", x: s.up, z: s.start + 0.62 };
  }
  if (z > p.back || label.id === "passage") {
    const link = p.passages.find((a) => a.type === "link" || a.type === "single")!;
    return { title: "连廊", x: link.b - 1.34, z: p.face + 1.15 };
  }
  return { title: "楼梯", x: rise > 0 ? s.down : s.up, z: p.front - 0.04 };
}
