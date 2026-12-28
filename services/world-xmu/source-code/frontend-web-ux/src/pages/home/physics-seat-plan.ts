import { along, apartments } from "./public-places";

export const physicsRoom = {
  buildingKey: apartments.key,
  floor: 2,
  code: "203",
  course: apartments.course,
  topic: "位移与时间",
  formula: "x = A cos ωt",
} as const;

// The nearest desk row faces the board and the rear-wall windows. These
// anchors use its existing mesh and preserve the aisle and desk barriers.
export const physicsDeskLayout = {
  deskZ: -8.675,
  playerX: 5.17,
  pupilX: 3.87,
  bookTop: 0.829,
} as const;

const floorY = apartments.floor + apartments.rise;
const yaw = -apartments.yaw;
const { deskZ, playerX, pupilX, bookTop } = physicsDeskLayout;

function point(u: number, v: number, height: number) {
  const [x, z] = along(apartments, u, v);
  return { x, y: floorY + height, z };
}

export const physicsSeat = {
  floorY,
  player: {
    seat: { ...point(playerX, deskZ + 0.48, 0.475), yaw },
    stand: { ...point(6.12, deskZ + 0.48, 0), yaw },
    book: point(playerX, deskZ, bookTop),
  },
  pupil: {
    seat: { ...point(pupilX, deskZ + 0.48, 0.475), yaw },
    book: point(pupilX, deskZ, bookTop),
  },
  board: point(7.05, -12.54, 1.84),
  window: point(2.87, -12.88, 1.6),
};
