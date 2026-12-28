import { terrainHeight } from "./relief";
import { branch } from "./zengcuoan-plan";
import {
  rooms,
  roomFootprintAt,
  roomApproachAt,
  type HaiyunRoom,
  type HaiyunRoomId,
} from "./haiyun-room-plan";
export type { HaiyunRoom, HaiyunRoomDoor, HaiyunRoomId } from "./haiyun-room-plan";

// The game imports this module before the saved area or full terrain has
// populated the grid. Use the same current height as the room geometry.
function floorHeight(id: HaiyunRoomId) {
  const { x, z } = rooms.find((room) => room.id === id)!;
  return terrainHeight(x, z);
}

function onFloor(room: HaiyunRoom, y?: number) {
  return y === undefined || Math.abs(y - floorHeight(room.id)) <= 0.65;
}

export function haiyunRoomAt(x: number, z: number, footY?: number): HaiyunRoom | undefined {
  const room = roomFootprintAt(x, z);
  if (room && onFloor(room, footY)) return room;
}

export function haiyunRoomDoorAt(x: number, z: number, footY?: number, approach = 1.65) {
  const entry = roomApproachAt(x, z, approach);
  if (entry && onFloor(entry.room, footY)) return entry;
}

const libraryDisplays = [
  { id: "bears", x: branch.x - 0.95, z: branch.z - 7.36, height: 0.855 },
  { id: "shelf", x: branch.x + 6.59, z: branch.z + 1.155, height: 1.46 },
] as const;

// Use only when the walker explicitly switches to eye level while facing a
// nearby display. The hands-free view starts at the original player position.
export function haiyunLibraryLook(x: number, z: number, footY: number, view: number) {
  if (haiyunRoomAt(x, z, footY)?.id !== "library") return;
  for (const display of libraryDisplays) {
    const dx = display.x - x;
    const dz = display.z - z;
    const distance = Math.hypot(dx, dz);
    if (dz >= 0 || distance < 0.43 || distance > 2.15) continue;
    const change = Math.atan2(dx, -dz) - view;
    const turn = Math.atan2(Math.sin(change), Math.cos(change));
    if (Math.abs(turn) > 0.55) continue;
    const height = floorHeight("library") + display.height;
    const pitch = Math.atan2(footY + 1.62 - height, distance);
    return { id: display.id, view: view + turn, pitch: Math.min(0.85, pitch) };
  }
}
