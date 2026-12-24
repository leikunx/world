import { BoxGeometry, CylinderGeometry, type BufferGeometry } from "three";
import type { WallPen } from "./wall-geometry";
import hallPlan from "../../../../../data/survey/landmark-shells/jiannan.json" with { type: "json" };
import centrePlan from "../../../../../data/survey/landmark-shells/ziqin.json" with { type: "json" };
import { hall, stand, porchSteps, porch } from "./shangxian";

// Blender stores the top of each component in a right, inward, up frame.
// Both viewers use the same metre dimensions. The terrain datum differs.
export const auditorium = hallPlan;
export const studentCentre = centrePlan;
export const hallLift = stand.top + porch.rise * (porch.inner + porch.outer);
type Plan = typeof hallPlan | typeof centrePlan;
type Profile = [
  mode: string,
  tint: number,
  x: number,
  inward: number,
  top: number,
  width: number,
  depth: number,
  height: number,
  yaw?: number,
  sides?: number,
  pitch?: number,
];
export type Member = {
  mode: string;
  x: number;
  z: number;
  top: number;
  width: number;
  depth: number;
  height: number;
  angle: number;
  sides: number;
  pitch: number;
};
const tubes = new Map<number, BufferGeometry>();
function cylinder(n: number) {
  let geometry = tubes.get(n);
  if (!geometry) {
    geometry = new CylinderGeometry(0.5, 0.5, 1, n, 1, false, Math.PI / 2);
    tubes.set(n, geometry);
  }
  return geometry;
}

// Follow the actual loft in landmarks/massing.py, including the recessed
// front ends of the two roofs below the belfry. One roof remains landable.
function hip(width: number, depth: number, rise: number, cut: boolean) {
  const shell = new BoxGeometry(2, 1, 2, 36, 1, 14);
  const v = shell.getAttribute("position");
  for (let i = 0; i < v.count; i++) {
    const u = v.getX(i),
      t = v.getZ(i);
    const eave = 1.02 * Math.abs(u) ** 6 * (0.23 + 0.77 * Math.abs(t) ** 3);
    const roof = rise * Math.max(0, Math.min(1 - Math.abs(t), (1 - Math.abs(u)) * 3)) ** 1.42;
    const recess =
      cut && t > 0 ? 0.53 * Math.min(1, Math.max(0, (7.4 - (Math.abs(u) * width) / 2) * 2)) : 0;
    v.setXYZ(
      i,
      (u * width) / 2,
      eave + (v.getY(i) > 0 ? roof : -0.48),
      ((t * depth) / 2) * (1 - recess),
    );
  }
  shell.computeVertexNormals();
  return shell;
}

// The glazed tile tips use the same sixteen bays as the fascia. The
// short central return on the two lower eaves stops at the open gallery.
function fascia(
  c: WallPen,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  cut: boolean,
) {
  const bay = width / 16;
  for (const side of [-1, 1]) {
    for (let j = 0; j < 16; j++) {
      const u = j / 8 - 1;
      const offset = (j - 7.5) * bay;
      if (cut && side === 1 && Math.abs(offset) < 7.9) continue;
      const left = 1.02 * u ** 6,
        right = 1.02 * (u + 0.125) ** 6;
      c.box(
        x + offset,
        y + (left + right) * 0.5 + 0.036,
        z + side * depth * 0.5,
        Math.hypot(bay, right - left) + 0.03,
        0.14,
        0.16,
        "#697761",
        0,
        Math.atan2(right - left, bay),
      );
    }
  }
}

export function fieldStairs(c: WallPen) {
  for (const { height, width, depth } of porchSteps) {
    c.box(0, stand.top + height / 2, depth / 2, width, height, depth, "#aca292");
    c.box(0, stand.top + height - 0.022, depth - 0.052, width + 0.02, 0.042, 0.116, "#eee3cf");
  }
}

export function drawShell(c: WallPen, plan: Plan, datum: number, physics?: (p: Member) => void) {
  const { ox, oz, axis, base, rooftop } = c;
  c.place(plan.frame[0]!, plan.frame[1]!, plan.frame[2]!);
  c.base = datum;
  for (const row of plan.parts) {
    const [mode, tint, x, d, top, width, depth, height, angle = 0, sides = 0, pitch = 0] =
      row as Profile;
    const color = "#" + plan.colors[tint]!;
    c.rooftop = mode === "roof" || mode === "hip" || mode === "wall";
    if (mode === "hip") {
      c.add(hip(width, depth, height, !!angle), x, top, -d, 1, 1, 1, color);
      fascia(c, x, top, -d, width, depth, !!angle);
      continue;
    }
    if (sides)
      c.add(cylinder(sides), x, top - height / 2, -d, width, height, depth, color, angle, 0, pitch);
    else c.box(x, top - height / 2, -d, width, height, depth, color, angle, 0, pitch);
    if (physics && mode)
      physics({ mode, x, z: -d, top, width, depth, height, angle, sides, pitch });
  }
  c.rooftop = false;
  if (plan === hallPlan) {
    // Shadowed sign bed. The brass letters arrive with the existing
    // on-demand calligraphy kit in the walking view.
    c.box(0, 13.88, 1.664, 4.076, 0.856, 0.169, "#797566");
    c.box(0, 13.88, 1.751, 3.962, 0.747, 0.035, "#46493c");
  }
  c.place(ox, oz, axis);
  c.base = base;
  c.rooftop = rooftop;
}

export function sandboxHalls(c: WallPen) {
  // Source survey predates the graded track. Its original ground is at 0.
  const { ox, oz, axis, base } = c;
  c.place(hall.x, hall.z, hall.yaw);
  c.base = 0;
  fieldStairs(c);
  drawShell(c, hallPlan, hallLift);
  drawShell(c, centrePlan, 0);
  c.place(ox, oz, axis);
  c.base = base;
}
