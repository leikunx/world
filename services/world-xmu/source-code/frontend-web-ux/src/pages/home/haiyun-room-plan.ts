import { insideFirstHall } from "../../../../backend-service/landmarks";
import { diningCourts } from "./east-plan";
import { diningDoor, diningLocal } from "./haiyun-dining-plan";
import { branch } from "./zengcuoan-plan";

export type HaiyunRoomId = "library" | "first-dining" | "second-dining";
export type HaiyunRoomDoor = { readonly x: number; readonly z: number; readonly halfWidth: number };
export type HaiyunRoom = {
  readonly id: HaiyunRoomId;
  readonly name: string;
  readonly doors: readonly HaiyunRoomDoor[];
};

const library = {
  ...branch,
  id: "library",
  name: "海韵学生公寓分馆",
  doors: [{ x: branch.x, z: branch.z + 11.5, halfWidth: 1.275 }],
} as const;
const firstDining = {
  ...diningCourts[0],
  id: "first-dining",
  name: "海韵学生公寓一期餐厅",
  doors: [-17.25, 17.25].map((u) => ({
    x: diningCourts[0].x + u,
    z: diningCourts[0].z + 15,
    halfWidth: 1.69,
  })),
} as const;
const secondDining = {
  ...diningCourts[1],
  id: "second-dining",
  name: "海韵学生公寓二期餐厅",
  doors: [{ ...diningDoor, halfWidth: 2 }],
} as const;
export const rooms = [library, firstDining, secondDining] as const;
const bayAngle = Math.PI / 10;

function indoors(room: (typeof rooms)[number], x: number, z: number) {
  const u = Math.abs(x - room.x);
  const v = z - room.z;
  if (room.id === "library") {
    if (u > 11.65 || Math.abs(v) > 11.65) return false;
    // Use the same twenty bays and apothem as the reading room walls.
    const bearing = Math.atan2(u, v);
    const bay = Math.round(bearing / bayAngle) * bayAngle;
    return Math.hypot(u, v) * Math.cos(bearing - bay) <= 11.5;
  }
  if (room.id === "second-dining") {
    const [across, out] = diningLocal(x, z);
    return Math.abs(across) <= 18 && Math.abs(out) <= 12 + 1e-8;
  }
  return insideFirstHall(u, v);
}

export function roomFootprintAt(x: number, z: number) {
  return rooms.find((room) => indoors(room, x, z));
}

export function roomApproachAt(
  x: number,
  z: number,
  approach = 1.65,
): { room: HaiyunRoom; door: HaiyunRoomDoor } | undefined {
  for (const room of rooms) {
    for (const door of room.doors) {
      // The second hall's portico includes a broad outdoor landing. Start
      // its approach beyond the bottom riser and keep the indoor line at 12.
      const [across, depth] =
        room.id === "second-dining" ? diningLocal(x, z) : [x - door.x, z - door.z];
      const dz = room.id === "second-dining" ? depth - 12 : depth;
      const landing = room.id === "second-dining" ? 3.525 : 0;
      if (dz >= -1e-8 && dz <= approach + landing && Math.abs(across) < door.halfWidth)
        return { room, door };
    }
  }
}
