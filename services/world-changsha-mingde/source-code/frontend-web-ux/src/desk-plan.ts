// Coordinates in the walker's metre grid. The corridor is at front (−Z).
// Students look towards −X, perpendicular to the two window walls.
export interface Room {
  left: number;
  right: number;
  front: number;
  back: number;
  y: number;
  variant: number;
  fitOut?: "E206";
}

export const desk = { width: 0.6, depth: 0.4, top: 0.76, seat: 0.44, pitch: 0.616 };
const span = (columns: number) => desk.width + (columns - 1) * desk.pitch;
const indices = (count: number, first: number, step: number) =>
  Array.from({ length: count }, (_, i) => first + i * step);

export function deskPlan({ left, right, front, back, fitOut }: Room) {
  const depth = back - front,
    center = (front + back) / 2;
  // The first desktop and last chair bound the whole row. Keep both
  // cross-aisles independent of the room width and its number of seats.
  const start = left + 2.56,
    end = right - 1.69;
  const rows = Math.max(1, Math.min(7, Math.floor((end - start + 0.06) / 0.82)));
  const xs = indices(rows, start + desk.depth / 2, (end - start - 0.8) / Math.max(1, rows - 1));

  // In the widest bays, split each bank again to give pairs their own
  // short aisle. Otherwise place one continuous bank on either side.
  const perSide = depth >= 8.44 ? 4 : 3;
  const split = depth >= 10.12;
  const columns = split ? 2 : perSide;
  const width = span(columns);
  const aisle = Math.min(
    1.68,
    Math.max(1.22, (depth - 2 * span(perSide) - (split ? 1.68 : 0)) / 3),
  );
  const banks = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < (split ? 2 : 1); i++) {
      const z = center + side * (aisle / 2 + width / 2 + i * (width + 0.85));
      const zs = indices(columns, z - width / 2 + desk.width / 2, desk.pitch);
      banks.push({ z, width, zs });
    }
  }
  const platform = { x: left + 0.655, z: center, w: 1.31, d: 4.88, h: 0.14 };
  const lectern = { x: left + 0.97, z: center + 0.27, w: 0.62, d: 1.32, h: 1.14 };
  const storage = { x: right - 0.17, z: center, w: 0.34, d: 3.84, h: 0.87 };
  const equipment =
    fitOut === "E206" ? { x: left + 0.27, z: center, w: 0.54, d: 2.12, h: 0.96 } : undefined;
  return { center, start, end, xs, banks, platform, lectern, storage, equipment };
}

type Solid = (x: number, z: number, w: number, d: number, hi: number, lo?: number) => void;

export function roomSolids(room: Room, solid: Solid) {
  const { start, end, banks, platform, lectern, storage, equipment } = deskPlan(room);
  for (const { z, width } of banks)
    solid((start + end) / 2, z, end - start, width, room.y + 1.01, room.y);
  for (const { x, z, w, d, h } of equipment ? [equipment] : [platform, lectern, storage])
    solid(x, z, w, d, room.y + h, room.y);
}

// Point of origin is the centreline of the desk, at floor level. Choose
// desks by distance to the central aisle so the same plan works with either
// two continuous banks or four separated pairs. No new collision volumes.
export interface PupilSeat {
  x: number;
  y: number;
  z: number;
  task: "read" | "write" | "raise" | "listen";
  style: number;
  phase: number;
}

export function pupilSeats(room: Room, low: boolean, plan = deskPlan(room)): PupilSeat[] {
  const { xs, banks, center } = plan;
  const zs = banks.flatMap((b) => b.zs).sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
  const seats: PupilSeat[] = [];
  const mirror = room.variant % 2 ? -1 : 1;
  function choose(row: number, side: number, column: number, task: PupilSeat["task"]) {
    const x = xs[row];
    const z = zs.filter((v) => (v - center) * side * mirror > 0)[column];
    if (x === undefined || z === undefined) return;
    const index = seats.length;
    seats.push({
      x,
      y: room.y,
      z,
      task,
      style: (room.variant + index) % 6,
      phase: (room.variant % 13) * 0.71 + index * 2.37,
    });
  }
  choose(1, 1, 0, "raise");
  choose(xs.length - 2, -1, 0, "write");
  choose(xs.length - 3, 1, 1, "read");
  choose(0, -1, 1, "listen");
  if (!low) {
    choose(2, -1, 2, "read");
    choose(0, 1, 3, "write");
  }
  return seats;
}
