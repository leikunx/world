import { type Campus, post } from "./campus";
import { GradedPaving } from "./graded-paving";
import { terrainHeight } from "./relief";
import { sportsAxis, sportsPoint } from "./sports-coordinates";
import { apartmentLane, trackSteps } from "./track-approach";
import { walks } from "./walk-surfaces";

// The slate green facing, pale stone nosings and square landing tiles
// are distinct materials in the view from the apartment side.
function terrace(c: Campus, pavement: GradedPaving) {
  const { bands, toe, top, rise, run, end } = trackSteps;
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
      for (let i = 0; i < width; i++)
        c.box(
          i - width / 2 + 0.5,
          height - cap / 2,
          -front - run / 2,
          0.996,
          cap,
          run,
          stone[(i + j) % 3]!,
        );
      c.box(0, height - 0.057, -front - 0.009, width, 0.012, 0.022, "#a2a097");
    }
    c.box(0, -0.42, -(rear + end) / 2, width, 0.824, end - rear, "#868d88");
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
}

function streets(c: Campus, pavement: GradedPaving) {
  const lane = (u: number, d: number) => sportsPoint(u, apartmentLane(u) + d);
  const point = sportsPoint;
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

function streetTrees(c: Campus) {
  for (const v of [269.6, 275.45, 281.2, 286.8, 293.95, 299.8, 305.45]) {
    const u = 2.55;
    c.base = terrainHeight(...sportsPoint(u, v));
    c.box(u, 0.012, v, 1.07, 0.033, 1.14, "#67503a");
    for (const side of [-1, 1]) {
      c.box(u + side * 0.575, 0.032, v, 0.082, 0.089, 1.3, "#969180");
      c.box(u, 0.032, v + side * 0.607, 1.07, 0.089, 0.086, "#9f9988");
    }
    const before = c.game.obstacles.length;
    c.tree(u, v, false, 1.32);
    if (c.game.obstacles.length !== before) {
      c.add(post, u, 0.595, v, 0.173, 1.19, 0.173, "#e3e0ce");
      for (const s of [-1, 1])
        c.add(post, u, 0.77, v + s * 0.27, 0.048, 1.6, 0.05, "#695642", 0, 0, -s * 0.31);
    }
  }
  c.base = undefined;
}

export function drawApproach(c: Campus) {
  const { ox, oz, axis, base, seed } = c;
  c.seed = 479151598;
  const first = c.game.obstacles.length;
  c.place(...sportsPoint(0, 0), sportsAxis);
  const pavement = new GradedPaving(c);
  streets(c, pavement);
  terrace(c, pavement);
  pavement.finish();
  streetTrees(c);
  c.markMovedObstacles(first);
  c.place(ox, oz, axis);
  c.seed = seed;
  c.base = base;
}
