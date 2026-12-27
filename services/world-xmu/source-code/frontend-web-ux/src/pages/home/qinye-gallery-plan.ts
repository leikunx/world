import { qinyeFrame } from "./qinye-front";
import type { QinyeChair } from "./qinye-seat";
import { terrainHeight } from "./relief";

const [x, z, axis] = qinyeFrame;
const cos = Math.cos(axis);
const sin = Math.sin(axis);
const at = (u: number, v: number) => ({
  x: x + u * cos + v * sin,
  z: z - u * sin + v * cos,
});

export const qinyeSlab = { rx: 22.4, rz: 17.6, y: 0.06, height: 0.35 };
export const qinyeFurniture = {
  tabletop: { y: 0.99, width: 1.43, height: 0.09, depth: 0.63 },
  tableLeg: { offset: 0.46, y: 0.61, width: 0.091, height: 0.71, depth: 0.51 },
  bench: { offset: 0.54, y: 0.67, width: 1.49, height: 0.1, depth: 0.28 },
  benchBase: { y: 0.43, width: 0.81, height: 0.46, depth: 0.13 },
};

export const qinyeTables = Array.from({ length: 6 }, (_, i) => {
  const a = 0.49 + i * 0.171;
  return { a, u: -16.97 * Math.sin(a), v: 13.58 * Math.cos(a) };
});

export const qinyeSeatRoad = at(-6.65, 29.271247);
export const qinyeSeatRoute = [at(-6.65, 24.1), at(-6.65, 16.3), at(-6.65, 13.08)] as const;

const table = qinyeTables[0]!;
const bench = qinyeFurniture.bench;
const outward = bench.offset + 0.115;
const seatU = table.u - outward * Math.sin(table.a);
const seatV = table.v + outward * Math.cos(table.a);
const base = terrainHeight(x, z);

// The first outward bench boards from its open end. Face the white table
// with the hips over the back of the cushion and room under the tabletop.
export const qinyeChairs: readonly QinyeChair[] = [
  {
    ...at(seatU, seatV),
    y: base + qinyeSlab.y + qinyeSlab.height / 2,
    seatY: base + bench.y + bench.height / 2,
    yaw: table.a - axis,
    approach: at(seatU + 1.13 * Math.cos(table.a), seatV + 1.13 * Math.sin(table.a)),
  },
];
