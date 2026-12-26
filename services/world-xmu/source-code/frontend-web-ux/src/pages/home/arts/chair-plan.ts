import { base, frame, level, north, west, type Frame } from "./axes";

export type Chair = Readonly<{
  hall: "main" | "small";
  section: "centre" | "left" | "right" | "gallery-left" | "gallery-right";
  row: number;
  number: number;
  id: string;
  x: number;
  y: number;
  z: number;
  // Three.js yaw with the front of the chair on its local -Z axis.
  yaw: number;
  target: Readonly<{ x: number; y: number; z: number }>;
}>;

// The split between the raked stalls and upper galleries is estimated from
// the two empty-house photographs. The opening report counts 365 seats.
export const centreRows = [13, 14, 15, 16, 17, 18, 19, 20, 21, 21, 21, 20, 20] as const;
export const sideRows = [7, 6, 6, 5, 5, 4, 3, 2] as const;
export const upperRow = 27;
export const seatPitch = 0.55;
export const houseCentre = 14;
export const rakeStart = 18.5;
export const course = 0.46;
export const rakeEnd = rakeStart + 24 * course;
export const seatOffset = -0.126;

const mainFloor = base + level(1) + 0.6;
const upperFloor = base + level(2);
const smallFloor = base + level(0);

export function aisleOffset(index: number) {
  return (centreRows[index]! * seatPitch) / 2 + 0.776;
}

type Row = {
  axes: Frame;
  y: number;
  pitch: number;
  seats: readonly Chair[];
};

const rows: Row[] = [];
function viewTarget(axes: Frame, localX: number, localZ: number, y: number): Chair["target"] {
  const { x, z } = frame(axes, localX, localZ);
  return { x, y, z };
}
const targets: Record<Chair["hall"], Chair["target"]> = {
  main: viewTarget(west, houseCentre, 10.85, mainFloor + 1.32),
  small: viewTarget(north, 35.26, -31.75, smallFloor + 1.55),
};

function addRow(
  hall: Chair["hall"],
  section: Chair["section"],
  row: number,
  axes: Frame,
  y: number,
  count: number,
  pitch: number,
) {
  const seats = Array.from({ length: count }, (_, index): Chair => {
    const number = index + 1;
    const { x, z, yaw } = frame(axes, (index - (count - 1) / 2) * pitch, seatOffset);
    return {
      hall,
      section,
      row,
      number,
      id: `${hall}-${section}-${row}-${number}`,
      x,
      y,
      z,
      yaw,
      target: targets[hall],
    };
  });
  rows.push({ axes, y, pitch, seats });
}

for (const [r, n] of centreRows.entries()) {
  const z = r ? rakeStart + (2 * r - 0.52) * course : 18.071;
  const rowY = mainFloor + r * 0.27;
  addRow("main", "centre", r + 1, frame(west, houseCentre, z), rowY, n, seatPitch);
  const side = sideRows[r];
  if (side) {
    const dx = aisleOffset(r) + 0.776 + (side * seatPitch) / 2;
    addRow("main", "left", r + 1, frame(west, houseCentre - dx, z), rowY, side, seatPitch);
    addRow("main", "right", r + 1, frame(west, houseCentre + dx, z), rowY, side, seatPitch);
  }
}
addRow(
  "main",
  "gallery-left",
  1,
  frame(west, houseCentre - 8.756, 18.38, -Math.PI / 2),
  upperFloor,
  upperRow,
  0.578,
);
addRow(
  "main",
  "gallery-right",
  1,
  frame(west, houseCentre + 8.756, 18.38, Math.PI / 2),
  upperFloor,
  upperRow,
  0.578,
);
for (let r = 0; r < 8; r++) {
  addRow("small", "centre", r + 1, frame(north, 35.28, -28.62 + r * 1.22), smallFloor, 7, 0.82);
}

export const chairRows: readonly Row[] = rows;
export const chairs: readonly Chair[] = rows.flatMap((row) => row.seats);

function local(axes: Frame, x: number, z: number) {
  const dx = x - axes.x,
    dz = z - axes.z;
  const c = Math.cos(axes.yaw),
    s = Math.sin(axes.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

function atHeight(y: number, floor: number) {
  return Math.abs(y - floor) <= 0.072;
}

// Compare feet with the actual finished surfaces. The rake shares the main
// hall footprint with a higher balcony and a lower exhibition floor.
export function hallAt(x: number, y: number, z: number): Chair["hall"] | undefined {
  const main = local(west, x, z);
  if (Math.abs(main.x - houseCentre) < 10.05 && main.z > 5.32 && main.z < 32.58) {
    const side = Math.abs(main.x - houseCentre);
    if (main.z >= rakeEnd || (side > 8.27 && main.z > 5.56 && atHeight(y, upperFloor))) {
      return atHeight(y, upperFloor) ? "main" : undefined;
    }
    let floor = mainFloor;
    if (main.z >= rakeStart) {
      const blockedReturn = Math.floor((main.z - rakeStart) / (2 * course)) - 5;
      if (blockedReturn >= 0 && side >= Math.max(7.49, 8.55 - 0.31 * Math.min(5, blockedReturn))) {
        return;
      }
      const step = Math.min(24, Math.max(1, Math.ceil((main.z - rakeStart + 1e-7) / course)));
      floor += 0.135 * step;
    } else if (main.z < 6.95 && side < 7.4) {
      const step = Math.min(3, Math.ceil((6.95 - main.z) / ((6.95 - 5.32) / 3)));
      floor += 0.195 * step;
    }
    return atHeight(y, floor) ? "main" : undefined;
  }

  const small = local(north, x, z);
  if (small.x > 30.87 && small.x < 39.77 && small.z > -32.66 && small.z < -17.695) {
    let floor = smallFloor;
    if (small.x > 30.95 && small.x < 39.73 && small.z < -29.98) {
      floor += small.z <= -30.33 ? 0.36 : 0.18;
    }
    return atHeight(y, floor) ? "small" : undefined;
  }
}

const byHall: Record<Chair["hall"], readonly Chair[]> = {
  main: chairs.filter((chair) => chair.hall === "main"),
  small: chairs.filter((chair) => chair.hall === "small"),
};

export function nearestChair(hall: Chair["hall"], x: number, y: number, z: number): Chair {
  const available = byHall[hall];
  let closest = available[0]!;
  let distance = Infinity;
  for (const chair of available) {
    const squared = (x - chair.x) ** 2 + (y - chair.y) ** 2 + (z - chair.z) ** 2;
    // Equal distances keep the first entry in the stable row/number order.
    if (squared < distance - 1e-9) {
      closest = chair;
      distance = squared;
    }
  }
  return closest;
}
