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
export const galleryEdge = 8.27;
// 426 / 两翼座席复核. The rear view establishes the direction of the fan,
// not an exact angle. Pivot each bench at the lit aisle, including its tread.
const fan = Math.PI / 10;
export const wingFront = -0.54;
export const wingBack = 0.24;
export const footWidth = 0.05;
// Inside of the woodwork below the side galleries. Leave the entrances clear.
export const wingReturns = [
  [16.48, 21.8, 9.03],
  [21.8, 22.98, 8.76],
  [22.98, 24.04, 8.52],
  [24.04, 25.1, 8.27],
  [25.1, rakeEnd, 7.49],
] as const;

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
    const inside = aisleOffset(r) + 0.71;
    for (const sign of [-1, 1]) {
      const edge = frame(west, houseCentre + sign * inside, z - 0.052, sign * fan);
      const axes = frame(edge, (sign * side * seatPitch) / 2, 0);
      addRow("main", sign < 0 ? "left" : "right", r + 1, axes, rowY, side, seatPitch);
    }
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
export const wings = rows
  .filter(({ seats }) => {
    const section = seats[0]!.section;
    return section === "left" || section === "right";
  })
  .map((row) => {
    // The last arm support is centred at the edge of the row. Support the
    // entire foot on the wall side without encroaching on the lit aisle.
    const half = (row.seats.length * row.pitch) / 2;
    const lip = footWidth / 2 + 0.005;
    const left = row.seats[0]!.section === "left";
    return { ...row, start: left ? -half - lip : -half, end: left ? half : half + lip };
  });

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
    if (main.z >= rakeEnd || (side > galleryEdge && main.z > 5.56 && atHeight(y, upperFloor))) {
      return atHeight(y, upperFloor) ? "main" : undefined;
    }
    if (wingReturns.some(([lo, hi, dx]) => main.z >= lo && main.z < hi && side >= dx)) return;
    if (side > 4.8) {
      for (const row of wings) {
        const p = local(row.axes, x, z);
        if (p.x >= row.start && p.x <= row.end && p.z >= wingFront && p.z <= wingBack)
          return atHeight(y, row.y) ? "main" : undefined;
      }
    }
    let floor = mainFloor;
    if (main.z >= rakeStart) {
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
  // The stage and the galleries overlap in plan. A straight-line search from
  // the piano used to reach through the floor, skipping all the stalls.
  // Both side galleries and the back landing meet at the same height.
  // Do not discard a closer seat just because the player crossed the join.
  const upstairs = hall === "main" && atHeight(y, upperFloor);
  let closest = available[0]!;
  let distance = Infinity;
  for (const chair of available) {
    if (!upstairs && (chair.section === "gallery-left" || chair.section === "gallery-right"))
      continue;
    const squared = (x - chair.x) ** 2 + (y - chair.y) ** 2 + (z - chair.z) ** 2;
    // Equal distances keep the first entry in the stable row/number order.
    if (squared < distance - 1e-9) {
      closest = chair;
      distance = squared;
    }
  }
  return closest;
}
