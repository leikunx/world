import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { wall } from "./room";
import { leafDoor } from "./elements";
import { plant } from "./furniture";

// The two corridors share a frame with the lobby. The photographs establish
// which side has glazing and the stair, not a surveyed radius or arc length.
const radius = 74,
  bay = 1.294;
function segment(r: Layout, m: number, make: () => void) {
  const a = m / radius;
  r.at(radius * Math.sin(a), radius * (Math.cos(a) - 1), a, make);
}
function portico(r: Layout, index: number) {
  const outer = 2.791;
  r.solid("glass", 0, 2.411, outer, 1.35, 4.822, 0.017);
  r.box("black", 0.672, 2.411, outer, 0.064, 4.823, 0.103);
  for (const h of [0.065, 2.731, 3.39, 4.178, 4.795])
    r.box("iron", 0, h, outer, 1.36, 0.072, 0.111);
  r.box("marble", 0, -0.059, 3.982, 1.422, 0.113, 2.568);
  r.box("chalk", 0, 4.851, 3.982, 1.422, 0.132, 2.558);
  if (index % 3 === 0) {
    r.round("chalk", 0, 2.61, 4.447, 0.729, 4.477);
    r.box("marble", 0, 0.298, 4.447, 1.111, 0.59, 1.086);
    r.box("base", 0, 0.069, 4.447, 1.263, 0.138, 1.213);
  }
  if (index % 4 === 0) {
    r.round("walnut", 0, 1.628, 10.654, 0.24, 3.434);
    r.oval("leaf", 0.213, 3.61, 10.654, 3.947, 3.664, 3.662);
    range(9, 0.698, (u, i) =>
      r.oval(
        i % 2 ? "sprout" : "#577e43",
        1.28 * Math.sin(u),
        3.302 + Math.sin(3 * u) * 0.69,
        10.654 + 1.34 * Math.cos(u),
        2.227,
        1.716,
        2.049,
      ),
    );
  }
  r.box("sprout", 0, -0.099, 18.934, 1.937, 0.136, 27.607);
  r.box("day", 0, 6.031, 31.946, 2.018, 12.284, 0.071);
  if (index < -5) r.box("denim", 0, 1.115, 15.819, 1.587, 2.273, 0.061);
}
function inner(r: Layout, centre: boolean) {
  r.solid("marble", 0, 2.433, -2.597, 1.31, 4.866, 0.124);
  r.box("graphite", 0, 0.019, -2.503, 1.283, 0.038, 0.155);
  if (centre) {
    r.box("warm", 0, 2.846, -2.515, 1.264, 3.826, 0.054);
    for (const t of [-1, 1]) {
      range(13, 0.097, (u, i) => {
        const angle = i % 2 === 0 ? 0.039 : -0.039;
        r.box(
          i % 3 ? "walnut" : "oak",
          u,
          2.864 + t * 0.917,
          -2.383,
          0.061,
          1.948,
          0.163,
          angle * 11,
          0,
          t * angle,
        );
      });
    }
  } else {
    r.box("slat", 0, 2.776, -2.523, 1.273, 4.016, 0.046);
    range(5, 0.792, (u, i) =>
      r.box(i % 3 === 2 ? "oak" : "acousticPanel", 0, u + 2.779, -2.456, 1.259, 0.786, 0.132),
    );
    r.box("beech", 0, 0.746, -2.473, 1.293, 0.04, 0.246);
  }
}
function hallColumns(r: Layout) {
  for (const s of [-1, 1]) {
    const x = s * 2.713;
    r.pillar("chalk", x, 0.916, 1.63);
    r.round("marble", x, 0.409, 0.916, 1.662, 0.811);
    r.round("iron", x, 0.072, 0.916, 1.682, 0.133);
    r.round("warm", x, 4.31, 0.916, 1.672, 0.877);
    range(46, H / 23, (a) =>
      r.at(x, 0.916, a, () => {
        r.box("oak", 0, 4.305, 0.862, 0.046, 0.936, 0.049, 0, 0, 0.147);
        for (const y of [4.119, 4.495]) r.box("merbau", 0, y, 0.876, 0.161, 0.025, 0.038);
      }),
    );
    r.box("iron", x, 0.003, 0.351, 0.21, 0.005, 5.223);
    r.solid("glass", s * 2.712, 1.339, 2.791, 1.346, 2.678, 0.036);
    for (const xx of [2.032, 3.345]) r.box("black", s * xx, 2.418, 2.791, 0.093, 4.836, 0.162);
    r.solid("glass", s * 1.965, 1.29, 3.633, 0.036, 2.58, 1.677);
    for (const y of [0.086, 2.517]) r.box("iron", s * 1.965, y, 3.633, 0.073, 0.081, 1.753);
    r.box("iron", s * 1.965, 1.284, 4.464, 0.068, 2.555, 0.064);
    r.round("steel", s * 1.885, 1.18, 4.28, 0.041, 0.618);
    r.box("marble", s * 2.597, 0.003, 4.019, 1.262, 0.006, 2.633);
  }
  r.box("iron", 0, 2.699, 2.791, 6.786, 0.127, 0.153);
  r.box("glass", 0, 3.739, 2.792, 6.742, 2.019, 0.026);
  r.box("iron", 0, 3.707, 2.792, 6.781, 0.069, 0.131);
  r.floor("marble", 0, 4.752, 4.058, 3.991);
  // Close the visual seam between the apron and the outer planting strip.
  r.box("marble", 0, -0.085, 5.967, 7.376, 0.145, 1.817);
  r.box("ivory", 0, 4.859, 4.774, 6.883, 0.139, 3.974);
  r.box("day", 0, 6, 31.957, 9.149, 12, 0.091);
  r.box("sprout", 0, -0.138, 19.299, 9.114, 0.146, 25.14);
  r.box("base", 0, -0.099, 17.455, 3.178, 0.115, 21.613);
}
function stairs(r: Layout) {
  segment(r, 16.429, () => {
    // Rise from the window corridor to a timber landing. Both the rail
    // and the actual step surfaces constrain movement.
    for (let i = 0; i < 6; i++) {
      const h = 0.161 * (i + 1),
        x = -0.92 + i * 0.319;
      r.floor("oak", x, -1.41, 0.32, 1.817, h);
      r.box("walnut", x, h - 0.087, -1.41, 0.318, 0.172, 1.818);
      r.box("brass", x - 0.134, h + 0.002, -1.406, 0.025, 0.003, 1.781);
    }
    r.floor("walnut", 1.467, -1.41, 1.601, 1.817, 0.966);
    r.solid("marble", 1.151, 0.94, -0.416, 2.312, 1.88, 0.159);
    r.solid("marble", -0.549, 0.662, -0.416, 1.082, 1.324, 0.159);
    r.box("oak", -0.12, 1.556, -0.411, 2.223, 0.103, 0.151, 0, 0, 0.465);
    r.solid("ivory", 2.312, 1.594, -1.412, 0.144, 3.188, 1.886);
    r.at(0, 0, 0, () => leafDoor(r, 2.188, -1.399, -Q, "walnut", 1.466, false), 0.966);
  });
}
export function foyer(id: string) {
  const r = new Layout(id, 44.5, 11.06, 4.852, 1.496);
  for (let i = -16; i <= 16; i++) {
    segment(r, i * bay, () => {
      r.floor("polishedTile", 0, 0.073, 1.381, 5.499);
      r.box("ivory", 0, 4.914, 0.085, 1.395, 0.136, 5.596);
      for (const v of [-1.332, -0.188, 0.991, 1.976]) {
        r.round("steel", 0.046, 4.837, v, 0.101, 0.033);
        r.round("lamp", 0.046, 4.803, v, 0.085, 0.047);
      }
      if (i % 3 === 0) {
        r.box("graphite", 0, 0.003, 0.178, 0.161, 0.004, 5.079);
        if (Math.abs(i) > 4) {
          r.round("silver", 0, 4.381, 0.368, 0.023, 0.896);
          r.oval("warm", 0, 3.896, 0.368, 0.341, 0.29, 0.341);
        }
      }
      for (const v of [-1.893, 2.205]) r.box("slate", 0, 0.005, v, 1.371, 0.004, 0.138);
      r.box("warm", 0, 4.579, -2.12, 1.294, 0.088, 0.419);
      r.box("ivory", 0, 4.732, -2.18, 1.333, 0.248, 0.588);
      inner(r, Math.abs(i) < 4);
      if (Math.abs(i) > 2) portico(r, i);
    });
  }
  hallColumns(r);
  stairs(r);
  for (const s of [-1, 1]) {
    segment(r, s * 16.5 * bay, () =>
      r.at(0, 0.124, -s * Q, () => {
        wall(r, 5.577, "marble");
        leafDoor(r, -0.319, 0.079, 0, "walnut", 1.464);
      }),
    );
    segment(r, s * 11.416, () => plant(r, 0, 2.238, 1.581));
  }
  if (id === "168") r.station("VT176", -0.023, 3.062, rad(-0.8));
  else if (id === "174") segment(r, -8.35, () => r.station("VT183", 0, 0.164, Q + 0.038));
  else segment(r, 10.526, () => r.station("VT184", 0, 0.336, -Q + 0.032));
  return r;
}
