import type { Game, Point } from "./game";
import { haiyunRoomAt } from "./haiyun-rooms";
import { frameAt } from "./lot-kit";
import { seatedEye } from "./qinye-camera";
import { terrainHeight } from "./relief";
import { branch } from "./zengcuoan-plan";

// The first bay east of the south door has a clear view across the room.
const bayAngle = Math.PI / 10;
const bayFacing = bayAngle + Math.PI;
const bay = frameAt(
  branch.x + 11.5 * Math.sin(bayAngle),
  branch.z + 11.5 * Math.cos(bayAngle),
  bayFacing,
);
const floor = terrainHeight(branch.x, branch.z);

function point(x: number, z: number) {
  const [worldX, worldZ] = bay(x, z);
  return { x: worldX, z: worldZ };
}

export const readingChair = {
  ...point(-0.954, 1.03),
  y: floor,
  seatY: floor + 0.6,
  yaw: -bayFacing,
  approach: point(-0.954, 1.68),
};

export const readingTargets = {
  window: { ...point(-0.97, 0), y: floor + 1.4 },
  bears: { x: branch.x - 0.95, z: branch.z - 7.36, y: floor + 0.875 },
  shelf: { x: branch.x + 6.59, z: branch.z + 1.155, y: floor + 1.61 },
};
export type ReadingView = keyof typeof readingTargets;

// Minimum field dimensions at the display, in metres. Keep both bear faces
// and the shelf's sign and printed book row in frame on a portrait screen.
const closeUps = {
  bears: { width: 0.84, height: 0.54 },
  shelf: { width: 0.86, height: 0.82 },
};

function clearSegment(game: Game, from: Point, to: Point, y: number) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    if (haiyunRoomAt(x, z, y)?.id !== "library" || !game.clearFootstep(x, z)) return false;
  }
  return true;
}

export function createReadingSeating(game: Game) {
  const seat = readingChair;
  let occupied = false;
  let aim: { id: ReadingView; yaw: number; pitch: number } | undefined;

  function chair() {
    occupied &&= game.seated && game.player.x === seat.x && game.player.z === seat.z;
    return occupied ? seat : undefined;
  }

  function available() {
    if (!game.walkingOnGround || game.underground) return;
    const from = game.player;
    if (Math.hypot(from.x - seat.approach.x, from.z - seat.approach.z) > 0.42) return;
    const y = game.height;
    if (!clearSegment(game, from, seat.approach, y)) return;
    if (!clearSegment(game, seat.approach, seat, y)) return;
    return seat;
  }

  function view() {
    // Dragging the view releases the close-up while the player stays seated.
    if (aim && (!chair() || game.view !== aim.yaw || game.pitch !== aim.pitch)) aim = undefined;
    return aim?.id;
  }

  function fov(aspect: number) {
    const id = view();
    if (id === undefined || id === "window") return;
    const { width, height } = closeUps[id];
    const target = readingTargets[id];
    const depth = Math.hypot(target.x - seat.x, target.y - seat.y - seatedEye, target.z - seat.z);
    const span = Math.max(height, width / aspect);
    return (360 / Math.PI) * Math.atan(span / (2 * depth));
  }

  function lookAt(id: ReadingView) {
    if (!chair()) return false;
    const target = readingTargets[id];
    const dx = target.x - seat.x;
    const dz = target.z - seat.z;
    const yaw = Math.atan2(dx, -dz);
    const pitch = Math.atan2(seat.y + seatedEye - target.y, Math.hypot(dx, dz));
    aim = { id, yaw, pitch };
    game.view = yaw;
    game.pitch = pitch;
    return true;
  }

  function enter() {
    if (!available()) return false;
    game.occupy({ ...seat, yaw: -seat.yaw, rememberWalkingView: true }, seat.yaw, 0);
    occupied = game.seated;
    return lookAt("window");
  }

  function leave() {
    if (!chair()) return false;
    game.standUp();
    occupied = false;
    aim = undefined;
    return true;
  }

  return { chair, available, enter, lookAt, leave, view, fov };
}
