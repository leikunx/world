import type { Campus } from "./campus";
import { apartmentNumbers, apartmentWings } from "./east-plan";
import { GradedPaving } from "./graded-paving";
import { frameAt } from "./lot-kit";

// Dimensions describe the existing game courts. On paired foundations the
// two approaches turn towards the same end in opposing local frames.
const turns = new Map<number, [distance: number, cross: number, width: number]>([
  [2, [7.7, -6.5, 1.28]],
  [4, [9, -7.4, 1.44]],
  [11, [8.25, 8.5, 1.36]],
  [12, [8.7, -9, 1.28]],
  [13, [6.6, -7.5, 1.36]],
  [14, [7.9, -6.5, 1.32]],
  [15, [8.75, 10.25, 1.44]],
  [18, [7.2, -10.3, 1.18]],
]);
const threshold = 4;

export const haiyunCourtApproaches = apartmentWings.flatMap(([x, z, yaw, , depth], index) => {
  const number = apartmentNumbers[index]!;
  const turn = turns.get(number);
  if (!turn) return [];
  const [distance, across, width] = turn;
  const exit = yaw < Math.PI ? across : -across;
  const project = frameAt(x, z, yaw);
  const at = (u: number, v: number) => project(u, depth / 2 + v);
  return [{ number, index, distance, exit, width, at }];
});

type Approach = (typeof haiyunCourtApproaches)[number];

// Existing apron overlays define the contact heights. Continue the stone
// joints across their thresholds without raising the walking surface.
const apronEdge = 6.46;
const apronHalf = 3.11;
const curbNear = 7.42;
const curbFar = 7.56;
const apron = [0.081, "#d2cdc3", "#c6bfb6"] as const;
const brick = [0.048, "#b08b77", "#a58170"] as const;
const curb = [0.066, "#d0c6b6", "#c5baa9"] as const;
const walk = [0.041, "#c1b5a2", "#b6ab98"] as const;

function breaks(a: number, b: number, seams: readonly number[]) {
  return [a, ...seams.filter((line) => line > a && line < b), b];
}

function slab(
  paving: GradedPaving,
  at: Approach["at"],
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  shade: 1 | 2,
) {
  const x = breaks(u0, u1, [-apronHalf, apronHalf]);
  const z = breaks(v0, v1, [apronEdge, curbNear, curbFar]);
  for (let i = 1; i < x.length; i++) {
    for (let j = 1; j < z.length; j++) {
      const a = x[i - 1]!,
        b = x[i]!,
        c = z[j - 1]!,
        d = z[j]!;
      const u = (a + b) / 2,
        v = (c + d) / 2;
      const finish =
        v < apronEdge && Math.abs(u) < apronHalf
          ? apron
          : v < curbNear
            ? brick
            : v < curbFar
              ? curb
              : walk;
      paving.polygon([at(a, c), at(a, d), at(b, d), at(b, c)], finish[0], finish[shade]);
    }
  }
}

export function haiyunCourtDetails(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const paving = new GradedPaving(c);
  for (const { at, width, distance, exit } of haiyunCourtApproaches) {
    const half = width / 2;
    const joint = 0.032;
    const stem = distance + half - threshold;
    const rows = Math.ceil(stem / 0.86);
    for (let i = 0; i < rows; i++) {
      const v = threshold + (stem * i) / rows;
      slab(paving, at, -half, half, v, v + stem / rows - joint, i % 3 === 1 ? 2 : 1);
    }
    // At the bend the longer joints follow the connecting walk. No painted
    // arrow, new kerb or new furniture sits in the circulation path.
    const length = Math.abs(exit) - half;
    const across = Math.ceil(length / 1.02);
    const direction = Math.sign(exit);
    for (let i = 0; i < across; i++) {
      const a = half + joint + (length * i) / across;
      const b = a + length / across - 2 * joint;
      const u0 = direction > 0 ? a : -b;
      const u1 = direction > 0 ? b : -a;
      slab(paving, at, u0, u1, distance - half, distance + half - joint, i % 3 === 1 ? 2 : 1);
    }
  }
  paving.finish();
}
