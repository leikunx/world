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
  shelf: { x: branch.x + 6.59, z: branch.z + 1.155, y: floor + 1.46 },
};
export type ReadingView = keyof typeof readingTargets;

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

  function lookAt(view: ReadingView) {
    if (!chair()) return false;
    const target = readingTargets[view];
    const dx = target.x - seat.x;
    const dz = target.z - seat.z;
    game.view = Math.atan2(dx, -dz);
    game.pitch = Math.atan2(seat.y + seatedEye - target.y, Math.hypot(dx, dz));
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
    return true;
  }

  return { chair, available, enter, lookAt, leave };
}
