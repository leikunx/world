import type { Campus } from "./campus";
import { GradedPaving } from "./graded-paving";
import { xiliGatePoint } from "./xili-approach";

// Start behind the closed barrier, taper the apron into a walk, and
// reach the existing lower estate road between the two residential lots.
const walk = [
  [0, -0.17, 2.78],
  [0, -6.5, 2.78],
  [0, -9.4, 1.15],
  [1.2, -16, 1.15],
  [3.2, -24, 1.15],
  [4.1, -35, 1.15],
  [4.1, -45.4, 1.15],
] as const;

export function xiliApproachPaving(c: Campus) {
  const paving = new GradedPaving(c);
  const corners = [
    ...walk.map(([u, v, half]) => xiliGatePoint(u - half, v)),
    ...walk.map(([u, v, half]) => xiliGatePoint(u + half, v)).reverse(),
  ];
  paving.polygon(corners, 0.039, "#8f8b80");
  paving.polygon(
    [
      xiliGatePoint(-2.34, -1.22),
      xiliGatePoint(-2.34, -1.4),
      xiliGatePoint(2.34, -1.4),
      xiliGatePoint(2.34, -1.22),
    ],
    0.042,
    "#e0d9c6",
  );
  if (c.high) (c.scene.userData.pavedAreas ??= []).push(corners);
  paving.finish();
}
