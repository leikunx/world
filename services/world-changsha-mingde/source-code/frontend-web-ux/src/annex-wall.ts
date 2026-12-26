import { pitchY } from "./field-plan";
import type { Facade } from "./kit";
import { base, trackWallDepth } from "./annex-plan";

export const annexPlaster = 0xdedbd2;
export const annexBrick = 0xad5c48;
const surround = 0x767b78;
const blue = 0x34566a;
const shadow = 0x3d4548;
const pane = 0x526d78;

// 080 · 光26 / 跑25. The low blue service doors and slit windows
// face the green run-off. The street elevation is modeled separately.
export function annexWall(
  f: Facade,
  low: boolean,
  { w, d, height, bays }: { w: number; d: number; height: number; bays: number },
  east: boolean,
) {
  const face = -d / 2;
  const finish = east ? "brick" : "stone";
  const wall = east ? annexBrick : annexPlaster;
  f(
    "block",
    wall,
    0,
    pitchY - 0.12,
    face + trackWallDepth / 2,
    w,
    base - pitchY + 0.12,
    trackWallDepth,
    finish,
  );
  f("block", wall, 0, base - 0.024, face - 0.035, w, height - base + 0.024, 0.1, finish);
  const onFace = (
    color: number,
    x: number,
    y: number,
    width: number,
    h: number,
    depth: number,
    projection = 0.08,
  ) => f("block", color, x, y, face - projection, width, h, depth);

  if (!east) {
    f("block", 0x9c9d96, 0, pitchY, face - 0.046, w, 1.13, 0.147, "stone");
    onFace(0xb6b6ac, 0, pitchY + 1.08, w + 0.035, 0.076, 0.16);
    for (const y of [0.75, 3.27, 6.44, 9.7]) onFace(0xaaa9a1, 0, y, w, 0.165, 0.125);
    for (const x of [-5.7, -3.2, 2.6, 4.55, 6.15])
      f("oculus", 0xa86758, x, 0.13, face - 0.06, 0.49, 0.51, 0.032);
  }

  const count = east ? 3 : bays;
  const spacing = w / (east ? 4.5 : count);
  const levels = east ? [7.91] : [3.68, 6.88];
  for (const y of levels) {
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * spacing;
      onFace(shadow, x, y, 0.81, 1.56, 0.1);
      f("block", pane, x, y + 0.056, face - 0.137, 0.69, 1.44, 0.032, "glass");
      onFace(surround, x, y - 0.065, 0.91, 0.07, 0.2);
      if (!low) onFace(surround, x, y + 1.11, 0.72, 0.053, 0.036, 0.162);
    }
  }

  const door = east ? w * 0.34 : 0.38;
  const doorWidth = east ? 2.12 : 1.12;
  onFace(shadow, door, pitchY + 0.035, doorWidth + 0.17, 2.38, 0.113, 0.095);
  onFace(blue, door, pitchY + 0.067, doorWidth, 2.28, 0.052, 0.173);
  if (east) onFace(shadow, door, pitchY + 0.105, 0.026, 2.23, 0.038, 0.212);
  onFace(0x838580, door, pitchY, doorWidth + 0.32, 0.081, 0.36, 0.16);
  onFace(0x737975, door, pitchY + 2.76, doorWidth + 0.66, 0.12, 0.67, 0.32);
  if (!low)
    for (const sign of [-1, 1])
      onFace(0x656a68, door + sign * doorWidth * 0.54, pitchY + 2.59, 0.075, 0.19, 0.46, 0.24);
}
