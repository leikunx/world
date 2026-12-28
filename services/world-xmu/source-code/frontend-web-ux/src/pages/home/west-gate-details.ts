import { type Campus, disk, post, roof } from "./campus";
import { westGate } from "./east-plan";
import type { Pair } from "./geography";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";

// Photo 347-01 looks towards the road from the grey apron. Its near
// paint runs across the existing paving under the road-side edge of the shelter.
function hatch(c: Campus) {
  const paint = new GradedPaving(c);
  const line = (a: Pair, b: Pair, width: number) => {
    const du = b[0] - a[0];
    const dv = b[1] - a[1];
    const halfWidth = width / (2 * Math.hypot(du, dv));
    function corner([u, v]: Pair, side: number): Pair {
      const p = c.project(u - side * dv * halfWidth, v + side * du * halfWidth);
      return [p.x, p.z];
    }
    paint.quad([corner(a, -1), corner(a, 1), corner(b, 1), corner(b, -1)], 0.072, 0, "#cfaa46");
  };
  const left = -3.08;
  const right = 2.36;
  const near = -6.26;
  const far = -1.92;
  line([left, near], [right, near], 0.107);
  line([left, far], [right, far], 0.107);
  line([left, near], [left, far], 0.107);
  line([right, near], [right, far], 0.107);
  for (let i = 0; i < 4; i++) {
    const u = left + ((right - left) * i) / 4;
    const end = left + ((right - left) * (i + 1)) / 4;
    for (let j = 0; j < 3; j++) {
      const v = near + ((far - near) * j) / 3;
      const edge = near + ((far - near) * (j + 1)) / 3;
      line([u, v], [end, edge], 0.078);
      line([u, edge], [end, v], 0.078);
    }
  }
  line([-3.38, -7.07], [2.44, -7.07], 0.145);
  paint.finish();
}

// Stow the folding leaves against the wall on the campus side. The photo
// supplies the form and side, while the game keeps its continuous opening.
function foldedGate(c: Campus) {
  const finish = ["#8c908a", "#b0b3a7"];
  for (let i = 0; i < 5; i++) {
    const u = 4.62 + i * 0.45;
    const v = -0.86 + 0.033 * (i % 2);
    const yaw = i % 2 ? 0.52 : -0.52;
    c.box(u, 1.32, v, 0.51, 2.36, 0.064, finish[i % 2]!, yaw);
    c.box(u, 2.506, v, 0.53, 0.074, 0.116, "#737874", yaw);
    c.box(u, 0.232, v, 0.53, 0.105, 0.116, "#646964", yaw);
    c.add(post, u + 0.23, 1.405, v + (i % 2 ? -0.112 : 0.112), 0.039, 2.35, 0.039, "#6b706b");
  }
  c.box(4.422, 1.334, -0.86, 0.113, 2.58, 0.247, "#7e847e");
  for (const u of [4.65, 6.34]) {
    c.box(u, 0.179, -0.86, 0.36, 0.16, 0.242, "#777a76");
    c.add(disk, u, 0.116, -0.99, 0.092, 0.079, 0.092, "#454743", 0, 0, Math.PI / 2);
  }
  c.solid(5.52, -0.841, 2.4, 0.41, 2.62, true);
}

// The white shelter and narrow red valance are seen over the flank on the
// published 2026 photograph. In the game the two feet sit outside the opening.
function sideShelter(c: Campus) {
  const u = 3.47;
  const v = -3.43;
  const frame = "#696d67";
  const overhang = 1.208;
  const postU = u + overhang;
  c.add(roof, u, 3.214, v, overhang, 0.53, 1.44, "#f2f1e9");
  for (const side of [-1, 1]) {
    c.box(u, 2.923, v + side * 1.431, 2.44, 0.135, 0.05, "#a7493d");
    c.box(u + side * overhang, 2.926, v, 0.045, 0.135, 2.87, "#ae4d3f");
    c.box(u, 2.828, v + side * 1.258, 2.412, 0.062, 0.078, frame);
    c.box(u + side * 1.165, 2.834, v, 0.052, 0.07, 2.54, frame);
    const foot = v + side * 1.254;
    c.support(postU, 1.385, foot, 0.067, 2.837, 0.067, frame, 0, post);
    c.box(postU, 0.061, foot, 0.204, 0.122, 0.186, "#8b8982");
    c.box(4.274, 2.596, foot, 0.94, 0.052, 0.052, frame, 0, -0.537);
    c.solid(postU, foot, 0.21, 0.19, 2.837, true);
  }
}

export function buildWestGateDetails(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, rooftop } = c;
  c.place(westGate.x, westGate.z, westGate.yaw);
  c.lot = "";
  c.rooftop = false;
  c.base = terrainHeight(westGate.x, westGate.z);
  foldedGate(c);
  sideShelter(c);
  hatch(c);
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
