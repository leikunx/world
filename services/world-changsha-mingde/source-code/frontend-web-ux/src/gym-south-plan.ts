import { gym, gymTreads, threshold } from "./field-plan";
import type { GymSolid } from "./gym-plan";

// The photographed stairs face the parking apron. The existing 470178175
// footprint includes the projecting lintel. Keep the whole recess inside it.
// Width, risers and setbacks are estimates at the north lobby's floor datum.
const x = -44;
const front = 62.1;
const rear = 51.1;
const door = front - (gym.door - gym.start);
const landing = door + 1.84;
const bedFoot = landing + 3;
export const southGym = {
  x,
  front,
  rear,
  door,
  landing,
  bedFoot,
  width: 63,
  height: 12.5,
  lintel: 10.56,
  half: 11.85,
  planter: 4.8,
  planterWidth: 2.36,
  shade: 6.88,
  canopy: door + 3.65,
  canopyWidth: 21.9,
  fascia: 0.59,
  clear: 13.86,
  outer: 16.33,
  threshold,
} as const;
const g = southGym;
export const southCanopyBraceWidth = 0.073;
export const southCanopyBraces = [-1, 1].flatMap((side) =>
  [1, 3, 5].map((i) => {
    const u = x + (side * i * g.clear) / 8;
    const from: [number, number, number] = [u, g.shade + g.fascia, g.canopy - 0.26];
    const to: [number, number, number] = [u, g.lintel - 0.91, door + 0.18];
    return { from, to };
  }),
);
export const southCanopySigns = [..."怀求体育馆"].map((text, i) => ({
  x: x + (i - 2) * 3.41,
  text,
}));
export const southCanopySign = {
  plate: { bottom: g.shade + g.fascia, z: g.canopy - 0.22, width: 1.29, height: 1.36, depth: 0.16 },
  face: { bottom: g.shade + 0.62, z: g.canopy - 0.11, width: 1.21, height: 1.29, depth: 0.065 },
};
export const southTreads = gymTreads.map(({ top }, i) => {
  const edge = (n: number) => (n < 11 ? front - n * 0.241 : bedFoot - (n - 11) * 0.3);
  return { top, high: edge(i), low: i === gymTreads.length - 1 ? door : edge(i + 1) };
});

export function southGymGround(u: number, z: number) {
  if (z < door || z > front || Math.abs(u - x) > g.half) return;
  for (let i = southTreads.length - 1; i >= 0; i--) {
    const t = southTreads[i]!;
    if (z <= t.high) return t.top;
  }
}

export function southGymSolids(solid: GymSolid) {
  const span = front - rear;
  const sideWidth = g.width / 2 - g.clear;
  // The south doors are shut. No unverified path through the stage wall.
  solid(x, (rear + door) / 2, g.width, door - rear, g.height);
  solid(x, (front + door) / 2, 2 * g.clear, front - door, g.height, g.lintel);
  // The roof cap in sports.ts sits on the 12.5 m walls. The existing
  // horizontal collision margin covers the slim overhang.
  solid(x, (front + rear) / 2, g.width, span, 13.05, g.height);
  solid(
    x,
    (g.canopy + door) / 2,
    g.canopyWidth,
    g.canopy - door,
    g.shade + g.fascia,
    g.shade - 0.034,
  );
  for (const { x: u } of southCanopySigns)
    for (const { bottom, z, width, height, depth } of Object.values(southCanopySign))
      solid(u, z, width, depth, bottom + height, bottom);
  for (const { from, to } of southCanopyBraces) {
    const [u, low, front] = from;
    const [, high, rear] = to;
    const count = Math.ceil((front - rear) / 0.45);
    const run = (front - rear) / count;
    const rise = (high - low) / count;
    const radius = southCanopyBraceWidth / 2;
    for (let i = 0; i < count; i++) {
      solid(
        u,
        front - (i + 0.5) * run,
        southCanopyBraceWidth,
        run + southCanopyBraceWidth,
        low + (i + 1) * rise + radius,
        low + i * rise - radius,
      );
    }
  }
  for (const side of [-1, 1]) {
    solid(
      x + side * (g.clear + sideWidth / 2),
      (front + door) / 2,
      sideWidth,
      front - door,
      g.height,
    );
    solid(
      x + (side * (g.clear + g.half)) / 2,
      (front + door) / 2,
      g.clear - g.half,
      front - door,
      threshold - 0.16,
    );
    solid(
      x + side * g.planter,
      (bedFoot + landing) / 2,
      g.planterWidth,
      bedFoot - landing,
      g.threshold + 0.78,
    );
  }
}
