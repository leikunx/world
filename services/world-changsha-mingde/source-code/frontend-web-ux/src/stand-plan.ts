import { drop, rostrum } from "./field-plan";

export const westBack = -60.28;
export const endBay = 68.47;
export const streetEnd = 75.5;
export const wingStart = 17;
export const wingEnd = endBay - 6.66;
export const wingSill = 4.55;
export const wingLintel = 5.88;
export const wingTop = wingLintel + 0.42;

export const stageRear = {
  u: rostrum.rear + 0.2,
  depth: 0.5,
  jamb: 11.24,
  middle: 0.89,
  shortSill: 5.35,
  shortHead: 6.24,
  openSill: 6.52,
  openHead: 8.62,
  headDepth: 0.48,
} as const;

export const stageRoof = {
  bearing: 11.2,
  eaves: 12.25,
  depth: 16,
  width: 36,
  u: -52.3,
} as const;
export const stagePiers = [-rostrum.edge + 0.2, 0, rostrum.edge - 0.2] as const;
export const streetStageTop = stageRear.openSill - drop - 0.04;

export function shortSlotJoints(side: number) {
  const start = stageRear.middle / 2;
  const spacing = (stageRear.jamb - start) / 5;
  return Array.from({ length: 4 }, (_, i) => side * (start + (i + 1) * spacing - 0.2));
}

export const towerDeck = {
  u: -55.09,
  width: 11.49,
  depth: 13.91,
  floor: 10.95,
} as const;

type FramePart = (
  u: number,
  v: number,
  w: number,
  d: number,
  low: number,
  high: number,
  tint: number,
) => void;

// The collar joins the four sides above the terrace. Each beam spans only its
// own strip, leaving the full depth visible between the roof slats.
export function towerLattice(v: number, part: FramePart) {
  const { u, width, depth } = towerDeck;
  const edge = 0.39;
  for (const sign of [-1, 1]) {
    const x = u + (sign * (width - edge)) / 2;
    const z = v + (sign * (depth - edge)) / 2;
    part(x, v, edge, depth, 12.78, 13.16, 0xece4da);
    part(u, z, width - 2 * edge, edge, 12.78, 13.16, 0xece4da);
    part(x, v, edge, depth, 13.16, 13.67, 0x655445);
    for (const end of [-1, 1]) {
      part(x, v + (end * (depth - edge)) / 2, edge, edge, towerDeck.floor - 0.02, 12.78, 0xece4da);
    }
  }
  for (let i = -5; i <= 5; i++) part(u, v + i * 1.265, 11.57, 0.445, 13.57, 13.965, 0x764639);
}
