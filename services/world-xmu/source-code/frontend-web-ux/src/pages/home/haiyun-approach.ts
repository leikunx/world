import { type Campus, post, round } from "./campus";
import type { Outline } from "./geography";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";
import { sportsAxis, sportsPoint } from "./sports-coordinates";
import { diningPoint, diningRoad } from "./haiyun-dining-plan";
import { apartmentLane, trackSteps } from "./track-approach";
import { walks } from "./walk-surfaces";

// The slate green facing, pale stone nosings and square landing tiles
// are distinct materials in the view from the apartment side.
function terrace(c: Campus, pavement: GradedPaving, track: Outline) {
  const { bands, toe, rise, run, end } = trackSteps;
  const top = terrainHeight(...sportsPoint(12, 290.4));
  const rear = toe + 3 * run;
  const surfaces = walks(c);
  const stone = ["#c1beb4", "#b8b6af", "#cbcac2"];
  c.base = top;
  for (const [a, b, count] of bands) {
    const width = b - a,
      v = (a + b) / 2;
    const first = rear - run * count;
    // Local x now follows the long side of the track. Climbing -z
    // means walking away from the road toward the football pitch.
    c.place(...sportsPoint(0, v), sportsAxis - Math.PI / 2);
    surfaces.flight(c, 0, -first, width, run, count, top, rise);
    surfaces.landing(c, 0, -(end + rear) / 2, width, end - rear, top);
    // Narrower courses leave a longer strip of paving below the wall.
    const inner = 1.57;
    pavement.box(0, 0.013, -(inner + first) / 2, width, 0.008, first - inner, "#c2b8a8", true);
    for (let j = 0; j < count; j++) {
      const front = first + j * run;
      const height = (1 + j - count) * rise;
      const cap = 0.068;
      const bottom = -3 * rise - 0.08;
      c.box(
        0,
        (bottom + height - cap) / 2,
        -front - run / 2,
        width,
        height - cap - bottom,
        run - 0.026,
        "#325d50",
      );
      // Recessed light joints catch the grazing view along the verge.
      if (c.high) {
        for (let i = 0; i < width * 5; i++)
          c.box(
            i / 5 - width / 2 + 0.001,
            height - (rise + cap) / 2,
            -front - 0.012,
            0.009,
            rise - cap,
            0.005,
            "#678074",
          );
        c.box(0, height - 0.149, -front - 0.011, width, 0.007, 0.006, "#536f61");
      }
      // Bed the whole course under the joints. Allow 0.1 mm per edge for
      // the Float32 instance translation at campus coordinates over 1 km.
      const finish = 0.006;
      const overlap = 0.0002;
      c.box(
        0,
        height - (cap + finish) / 2,
        -front - run / 2,
        width + overlap,
        cap - finish,
        run + overlap,
        "#a2a097",
      );
      for (let i = 0; i < width; i++)
        c.box(
          i - width / 2 + 0.5,
          height - finish / 2,
          -front - run / 2,
          0.996,
          finish,
          run,
          stone[(i + j) % 3]!,
        );
    }
    c.box(0, -0.42, -(rear + end) / 2, width + 0.0002, 0.824, end - rear, "#868d88");
    // The square joints continue across the top of the stairs.
    for (let i = 0; i < width * 2; i++)
      for (let k = 0; k < 3; k++) {
        const d = (end - rear) / 3;
        c.box(
          i / 2 - width / 2 + 0.25,
          -0.012,
          -rear - (k + 0.5) * d,
          0.492,
          0.024,
          d - 0.009,
          ["#d5d3c9", "#dedcd2", "#cecec4"][(i + 2 * k) % 3]!,
        );
      }
  }
  c.base = undefined;
  c.place(...sportsPoint(0, 0), sportsAxis);
  // The red rubber remains the original OSM track polygon. Let its
  // surveyed straight and curve trim the blue-green safety strip.
  pavement.box((end + 8.95) / 2, 0.005, 288.5, 8.95 - end, 0.005, 41, "#2e8787");
  // Only the mapped rubber carries the extra finish. Both the straight
  // and its run-out follow the fine terrain through the white lines.
  const apron = surfaces.landing(c, (end + 17.5) / 2, 288.5, 17.5 - end, 41, top);
  apron.finish = { outline: track, offset: 0.018 };
}

function streets(c: Campus, pavement: GradedPaving) {
  const lane = (u: number, d: number) => sportsPoint(u, apartmentLane(u) + d);
  const point = sportsPoint;
  // The apron runs from the last dining riser to the oblique kerb of
  // the mapped road. Cut the paving against the same triangles as feet.
  const edge = (u: number, v: number): [number, number] => {
    const at = diningPoint(u, v);
    return [at.x, at.z];
  };
  const porch = [
    edge(-6.69, 15.525),
    edge(-6.69, diningRoad - 5),
    edge(6.69, diningRoad - 5),
    edge(6.69, 15.525),
  ];
  pavement.quad(porch, 0.004, 0.01, "#baab9b");
  if (c.high) (c.scene.userData.pavedAreas ??= []).push(porch);
  const mask = (corners: [number, number][], yaw: number, span: number) => {
    const [x, z] = [0, 1].map((k) => corners.reduce((s, q) => s + q[k]!, 0) / 4);
    pavement.strip(corners, x!, z!, yaw, span, 0, 3);
    if (c.high) (c.scene.userData.pavedAreas ??= []).push(corners);
  };
  // Match the ten-metre drive between the buildings before tapering
  // into the mouth of the incline. No extra road across the stairs.
  for (const [u, w, U, W] of [
    [-73, 5, -46.04, 5],
    [-46.04, 5, -18, 4.35],
    [-18, 4.35, -7, 4.35],
  ] as const) {
    const yaw = sportsAxis - Math.atan2(apartmentLane(U) - apartmentLane(u), U - u);
    mask([lane(u, -w), lane(u, w), lane(U, W), lane(U, -W)], yaw, w + W);
    for (const sign of [-1, 1]) {
      const l = sign * w,
        r = sign * W;
      const a = sign < 0 ? -0.19 : 0;
      pavement.quad(
        [lane(u, l + a), lane(u, l + a + 0.19), lane(U, r + a + 0.19), lane(U, r + a)],
        0.093,
        0.105,
        "#bcb2a5",
      );
    }
  }
  const roadAngle = sportsAxis - Math.PI / 2;
  mask([point(-7.4, 245.22), point(-7, 268), point(1.38, 268), point(2.57, 245.22)], roadAngle, 9);
  mask([point(-7, 268), point(-7, 309), point(1.38, 309), point(1.38, 268)], roadAngle, 8.38);
  mask([point(-7, 309), point(0.7, 329.7), point(9.06, 329.7), point(1.38, 309)], roadAngle, 8.38);
  pavement.box(1.475, 0.018, 288.5, 0.19, 0.03, 41, "#b9b09d");
  // A transverse drain belongs to the slope mouth, several metres
  // before the tree pits, well clear of the bottom stair.
  const u = -8.14,
    v = apartmentLane(u);
  pavement.box(u, 0.011, v, 0.32, 0.008, 8.7, "#373938");
  for (let i = -42; i <= 42; i++)
    pavement.box(u, 0.021, v + i * 0.1, 0.255, 0.009, 0.031, "#8c8e89");
}

// V2 827.8–835.5 s. The planted retaining wall turns back along
// the cross street at the foot of the apartment drive.
function verge(c: Campus) {
  const stone = ["#898b83", "#a29f91", "#8e8b83", "#999991"];
  const leaf = ["#759835", "#688632", "#8aab39", "#7aa33d"];
  const edge = (a: number, b: number, x: number, z: number, side: number, h: number) => {
    const n = Math.ceil(Math.hypot(x - a, z - b) / 1.18);
    const du = (x - a) / n,
      dv = (z - b) / n,
      length = Math.hypot(du, dv);
    const angle = sportsAxis - Math.atan2(dv, du);
    for (let j = 0; j < n; j++) {
      const u = a + (j + 0.5) * du,
        v = b + (j + 0.5) * dv;
      c.place(...sportsPoint(u, v), angle);
      const p = c.project(0, -side * 0.275);
      const anchor = terrainHeight(p.x, p.z);
      c.base = anchor;
      c.support(0, h / 2 - 0.19, 0, length + 0.055, h + 0.38, 0.55, "#737169");
      c.box(0, h, 0.0, length + 0.074, 0.106, 0.65, "#c2bbad");
      const rows = Math.ceil(h / 0.315);
      for (let k = 0; k < rows; k++) {
        const y = ((k + 0.5) * h) / rows;
        const columns = c.high && k % 2 === 0 ? 2 : 1;
        for (let i = 0; i < columns; i++)
          c.box(
            ((i + 0.5 - columns / 2) * length) / columns,
            y,
            -side * 0.3,
            length / columns - 0.016,
            h / rows - 0.018,
            0.062,
            stone[(j + 2 * k + i) % 4]!,
          );
      }
      c.solid(0, 0, length + 0.07, 0.65, h + 0.54, true, anchor + h + 0.54);
      walks(c).wall(c, 0, 0, length + 0.07, 0.65, anchor - 0.42, anchor + h + 0.54);
      c.add(
        round,
        0,
        h + 0.284,
        side * 0.055,
        0.99,
        0.49,
        0.54,
        leaf[j % 4]!,
        0,
        0.05 * Math.sin(j),
      );
      if (c.high)
        for (let i = -1; i <= 1; i++)
          c.add(
            round,
            i * length * 0.33,
            h + 0.43 + 0.055 * Math.sin(j + i),
            -side * 0.14,
            0.435,
            0.3,
            0.328,
            leaf[(j + i + 3) % 4]!,
            0,
            0.19 * i,
          );
    }
  };
  // Facing the field, building 9 and its bright hedge are on the left.
  edge(-53, apartmentLane(-53) - 5.74, -46, apartmentLane(-46) - 5.74, -1, 0.61);
  edge(-46, apartmentLane(-46) - 5.74, -18, apartmentLane(-18) - 5.03, -1, 0.93);
  edge(-18, apartmentLane(-18) - 5.03, -10.3, 284.96, -1, 1.13);
  edge(-10.3, 284.96, -9.1, 284.53, -1, 1.13);
  edge(-9.1, 284.53, -8.34, 283.67, -1, 1.13);
  edge(-8.34, 283.67, -8.1, 282.61, -1, 1.13);
  edge(-8.1, 282.61, -8.1, 268, -1, 1.13);
  edge(-41, apartmentLane(-41) + 5.71, -18, apartmentLane(-18) + 5.05, 1, 0.53);
  c.place(...sportsPoint(0, 0), sportsAxis);
  c.base = undefined;
}

function streetTrees(c: Campus) {
  // The blanket court mask is for scattered vegetation. These positions
  // are the planted wells in the sidewalk itself.
  const blocked = c.clearPlanting;
  c.clearPlanting = undefined;
  const surfaces = walks(c);
  const edging = new GradedPaving(c, (outline, offset) => surfaces.pave(outline, offset));
  for (const v of [269.6, 275.45, 281.2, 286.8, 293.95, 299.8, 305.45]) {
    const u = 2.55;
    c.base = terrainHeight(...sportsPoint(u, v));
    edging.box(u, 0.012, v, 1.07, 0.033, 1.14, "#67503a");
    for (const side of [-1, 1]) {
      edging.box(u + side * 0.575, 0.032, v, 0.082, 0.089, 1.3, "#969180");
      edging.box(u, 0.032, v + side * 0.607, 1.07, 0.089, 0.086, "#9f9988");
    }
    c.tree(u, v, false, 1.21);
    // The white lower trunk and angled stakes are visible below the canopy.
    c.add(post, u, 0.595, v, 0.333, 1.19, 0.333, "#e3e0ce");
    for (const s of [-1, 1])
      c.add(post, u, 0.81, v + s * 0.38, 0.046, 1.64, 0.046, "#695642", 0, 0, -s * 0.225);
  }
  edging.finish();
  c.base = undefined;
  c.clearPlanting = blocked;
}

export function drawApproach(c: Campus, track: Outline) {
  const { ox, oz, axis, base, seed } = c;
  c.seed = 479151598;
  const first = c.game.obstacles.length;
  c.place(...sportsPoint(0, 0), sportsAxis);
  const pavement = new GradedPaving(c);
  streets(c, pavement);
  terrace(c, pavement, track);
  pavement.finish();
  streetTrees(c);
  verge(c);
  c.markMovedObstacles(first);
  c.place(ox, oz, axis);
  c.seed = seed;
  c.base = base;
}
