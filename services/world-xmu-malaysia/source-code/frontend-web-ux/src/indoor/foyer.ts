import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { wall } from "./room";
import { leafDoor } from "./elements";
import { plant, chair, desk } from "./furniture";

// The inner hall faces the long axis of the auditorium. VT176 looks
// across the rear corners to the side windows. Both stage corridors
// turn there (VT183/184). Positions and radii remain local estimates.
const radius = 74,
  bay = 1.294,
  corner = 7.46,
  edge = -2.57,
  spare = 8;
const join = 4.5 * bay;
function segment(r: Layout, m: number, make: () => void) {
  const side = Math.sign(m);
  if (Math.abs(m) < join) {
    const a = m / radius;
    r.at(radius * Math.sin(a), radius * (Math.cos(a) - 1), a, make);
    return;
  }
  // Preserve the previous door, stairs, camera and panel spacing under
  // one rigid transform. The straight run is tangent to the curved wall.
  const a = (Math.abs(m) - join) / radius;
  const x = corner + radius * (Math.cos(a) - 1),
    z = edge - spare * bay - radius * Math.sin(a);
  r.at(side * x, z, side * (Q + a), make);
}
function lights(r: Layout) {
  for (const v of [-1.332, -0.188, 0.991, 1.976]) {
    r.round("steel", 0.046, 4.837, v, 0.101, 0.033);
    r.round("lamp", 0.046, 4.803, v, 0.085, 0.047);
  }
  r.box("warm", 0, 4.579, -2.12, 1.294, 0.088, 0.419);
  r.box("ivory", 0, 4.732, -2.18, 1.333, 0.248, 0.588);
}
function corridorBay(r: Layout, i: number, extension = false) {
  if (Math.abs(i) > 4) r.floor("polishedTile", 0, 0.073, 1.381, 5.499);
  r.box("ivory", 0, 4.914, 0.085, 1.395, 0.136, 5.596);
  lights(r);
  if (Math.abs(i) > 3 && (i % 2 === 0 || Math.abs(i) < 8)) pendant(r);
  if (!extension && (i === -12 || i === -13)) vipEntrance(r);
  else inner(r, Math.abs(i) < 4);
  if (Math.abs(i) > 4) portico(r, i);
}
function roundArch(r: Layout, span: number) {
  const half = span / 2;
  range(19, H / 19, (theta) => {
    const a = theta + Q,
      u = half * Math.cos(a),
      v = 0.81 * Math.sin(a);
    const slope = Math.atan2(-0.81 * Math.cos(a), half * Math.sin(a));
    const len = (H / 19) * Math.hypot(half * Math.sin(a), 0.81 * Math.cos(a));
    r.box("chalk", u, 3.743 + v, 0, len + 0.038, 0.247, 0.677, 0, 0, slope);
    r.box("chalk", u, 4.262 + v / 2, 0, len + 0.06, 1.12 - v, 0.575);
  });
}
function windowWall(r: Layout, length: number, n: number) {
  r.solid("glass", 0, 2.396, 0, length, 4.792, 0.026);
  range(n + 1, length / n, (u) => r.box("black", u, 2.4, 0, 0.073, 4.8, 0.093));
  for (const y of [0.05, 2.744, 3.4, 4.144, 4.786]) r.box("iron", 0, y, 0, length, 0.077, 0.09);
}
function portico(r: Layout, index: number) {
  const outer = 2.791;
  {
    r.solid("glass", 0, 2.411, outer, 1.35, 4.822, 0.017);
    r.box("black", 0.672, 2.411, outer, 0.064, 4.823, 0.103);
    for (const h of [0.065, 2.731, 3.39, 4.178, 4.795])
      r.box("iron", 0, h, outer, 1.36, 0.072, 0.111);
  }
  r.box("marble", 0, -0.059, 3.982, 1.422, 0.113, 2.568);
  r.box("chalk", 0, 4.851, 3.982, 1.422, 0.132, 2.558);
  if (index % 3 === 0 || Math.abs(index) === 16) {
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
// VT176 is a full turn. The rear pair of piers flanks the entrance,
// with the two inside piers standing to either side of the timber screen.
function hallColumns(r: Layout) {
  const front = 0.916,
    rear = 6.342,
    outside = 7.46;
  for (const s of [-1, 1]) {
    const x = s * 2.713;
    for (const z of [front, rear]) {
      r.pillar("chalk", x, z, 1.182);
      r.round("marble", x, 0.409, z, 1.214, 0.811);
      r.round("iron", x, 0.051, z, 1.235, 0.096);
      r.barrier(x, z, 1.235, 1.235, 0, true, 0.099);
      r.barrier(x, z, 1.214, 1.214, 0, true, 0.815);
      r.round("warm", x, 4.31, z, 1.211, 0.877);
      range(36, H / 18, (a) =>
        r.at(x, z, a, () => {
          for (const slope of [-0.66, 0.66])
            r.box("oak", 0, 4.315, 0.617, 0.024, 0.965, 0.023, 0, 0, slope);
          for (const y of [3.897, 4.748]) r.box("merbau", 0, y, 0.619, 0.117, 0.04, 0.051);
        }),
      );
    }

    r.solid("glass", s * 1.965, 1.29, 6.527, 0.036, 2.58, 1.866);
    for (const y of [0.086, 2.517]) r.box("iron", s * 1.965, y, 6.527, 0.073, 0.081, 1.935);
    r.box("iron", s * 1.965, 1.284, 5.596, 0.068, 2.555, 0.064);
    r.round("steel", s * 1.885, 1.18, 5.83, 0.041, 0.618);
    r.solid("glass", s * 3.039, 1.339, outside, 2.148, 2.678, 0.036);
    for (const v of [1.965, 3.043, 4.113])
      r.box("black", s * v, 2.418, outside, 0.093, 4.836, 0.162);
    r.solid("black", s * 1.965, 1.328, outside, 0.093, 2.656, 0.162);
    r.box("glass", s * 3.037, 3.733, outside, 2.144, 2.016, 0.024);
  }
  for (const y of [2.699, 3.707, 4.78]) r.box("iron", 0, y, outside, 8.228, 0.096, 0.14);
  r.box("glass", 0, 3.739, outside, 3.928, 2.019, 0.026);
  r.sign("KELUAR", 0, 2.818, 7.353, 0.596, 0.154, H, "teal");
  r.floor("polishedTile", 0, 2.298, 8.226, 10.324);
  r.floor("marble", 0, 8.339, 8.302, 1.764);

  r.box("ivory", 0, 4.914, 5.997, 8.35, 0.137, 6.461);
  for (const x of [-3.64, -1.202, 0, 1.202, 3.64])
    range(4, 1.167, (z) => r.round("lamp", x, 4.833, 5.225 + z, 0.094, 0.028));
  // The unoccupied security desk and narrow frame are visible at the
  // exit. The through route is clear on the other side of the desk.
  r.at(-1.464, 6.907, 0, () => {
    for (const sign of [-1, 1]) r.solid("ivory", sign * 0.457, 1.068, 0, 0.053, 2.136, 0.275);
    r.box("putty", 0, 2.105, 0, 0.969, 0.16, 0.287);
  });
  desk(r, -1.496, 5.066, 0.722, 0.524, "maple");
  chair(r, -1.46, 5.731, 0, "graphite", "chrome", true);
  r.box("base", 0, -0.099, 19.394, 3.178, 0.115, 21.613);
  r.box("day", 0, 6, 31.957, 9.149, 12, 0.091);
  r.box("sprout", 0, -0.138, 20.569, 9.114, 0.146, 22.65);
}
// VT176 and the opposing hallway views. The square piers belong inside
// the panes, the curved spans join the external round columns.
function lobbyWings(r: Layout) {
  for (const side of [-1, 1]) {
    const x = 5.848 * side;
    // A limestone reveal where the perforated panels end. Avoid the
    // clear strip linking the entrance to the two side aisles.
    r.solid("marble", side * 4.609, 2.417, -2.194, 0.239, 4.834, 0.651);
    r.box("marble", side * 3.903, 2.356, -2.216, 1.236, 4.712, 0.187);
    r.box("warm", side * 4.598, 4.533, -2.161, 0.257, 0.047, 0.765);
    r.solid("oak", x, 2.78, 1.846, 0.876, 4.125, 0.908);
    r.solid("marble", x, 0.36, 1.846, 0.891, 0.72, 0.923);
    r.box("iron", x, 0.052, 1.846, 0.915, 0.096, 0.947);
    r.box("black", x, 1.832, 1.375, 0.537, 0.836, 0.062);
    r.box("screen", x, 1.832, 1.34, 0.491, 0.783, 0.024);
    const outer = corner + 2.791;
    // A narrow return into the vestibule and five glazed leaves along
    // the forecourt. The window ends at the long side of the building.
    const front = edge + 6 * bay;
    r.at(4.113 * side, (front + 7.46) / 2, side * Q, () => windowWall(r, 7.46 - front, 2));
    r.at(((outer + 4.113) * side) / 2, front, 0, () => windowWall(r, outer - 4.113, 5));
    const span = outer - 4.113;
    r.box(
      "ivory",
      (side * (outer + 4.113)) / 2,
      4.914,
      (front + edge) / 2,
      span + 0.03,
      0.136,
      6 * bay + 0.06,
    );
    r.floor("polishedTile", (side * (outer + 4.113)) / 2, (front + edge) / 2, span, 6 * bay);
    for (let i = 0; i < 6; i++) {
      const z = edge + (i + 0.5) * bay;
      r.at(corner * side, z, side * Q, () => {
        portico(r, side * (14 - i));
        for (const v of [-2.666, -1.205, 0.34, 1.873]) r.round("lamp", 0, 4.822, v, 0.087, 0.042);
      });
    }
    for (let i = 0; i < spare; i++)
      r.at(corner * side, edge - (i + 0.5) * bay, side * Q, () => {
        // Continue the window rhythm. The remaining bends are kept in
        // the same local units as the far side of the passage.
        corridorBay(r, side * (6 + i), true);
      });
    // Side arcade seen straight on from the lobby and obliquely
    // through the same glazing from both long corridors.
    for (let i = -8; i <= 4; i += 3) {
      r.at((corner + 4.447) * side, edge + bay * i, Q, () => roundArch(r, 3 * bay));
    }
    r.box("marble", side * 8.02, -0.109, 6.623, 7.889, 0.192, 2.881);
    r.box("ivory", side * 8.02, 4.914, 6.623, 7.889, 0.14, 2.881);
    for (const u of [5.787, 9.727]) {
      r.round("chalk", side * u, 2.604, 7.041, 0.678, 4.48);
      r.box("marble", side * u, 0.317, 7.041, 0.99, 0.631, 1.011);
      r.box("base", side * u, 0.076, 7.041, 1.113, 0.15, 1.136);
    }
    r.at(side * 7.757, 7.041, 0, () => roundArch(r, 3.94));
    // The chamfer connects the front and side arches at the corner pier.
    const u = corner + 4.447 - 9.727,
      v = 7.041 - (edge + 5.5 * bay);
    r.at(side * (9.727 + u / 2), 7.041 - v / 2, side * Math.atan2(v, u), () =>
      roundArch(r, Math.hypot(u, v)),
    );
    planter(r, side * 4.573, 4.751, 1.68);
    if (side < 0) {
      // The left forecourt had a temporary blue screen in this survey.
      r.box("denim", -16.8, 1.187, -7.6, 0.12, 2.46, 31.2);
      r.round("steel", -4.981, 0.342, 4.745, 0.344, 0.679);
      r.round("black", -4.981, 0.685, 4.745, 0.313, 0.019);
      r.barrier(-4.981, 4.745, 0.354, 0.354, 0, true, 0.695);
    }
    if (side === 1) {
      for (const z of [4.344, 1.117, -3.66, -7.542, -11.424]) planter(r, 9.66, z, 1.728);
    }
    r.box("day", side * 20.5, 5.67, 13.84, 0.082, 13.22, 39.604);
    r.box("sprout", side * 14.694, -0.13, 18.378, 20.248, 0.127, 20.702);
    for (let i = 6; i <= 12; i += 3) {
      const n = 13;
      segment(r, side * (i + 1.5) * bay, () => {
        for (let j = 0; j < n; j++) {
          const a = ((j + 0.5) * H) / n;
          const u = 1.997 * Math.cos(a),
            v = 0.899 * Math.sin(a);
          const slope = Math.atan2(-0.899 * Math.cos(a), 1.997 * Math.sin(a));
          const width = (H / n) * Math.hypot(1.997 * Math.sin(a), 0.899 * Math.cos(a));
          r.box("chalk", u, 3.793 + v, 4.421, width + 0.052, 0.24, 0.624, 0, 0, slope);
          r.box("chalk", u, 4.268 + v * 0.5, 4.453, width + 0.044, 1.081 - v, 0.567);
        }
      });
    }
  }
  for (const d of [6.921, 8.144, 9.478, 13.268, 18.87]) {
    segment(r, d, () => {
      plant(r, 0, 2.26, 1.826);
      r.round("black", 0, 0.268, 2.26, 0.451, 0.514);
    });
  }
  // Door, bin and video panel are visible from the left-hand gallery.
  segment(r, -14.52, () => {
    r.round("steel", 0, 0.34, -2.028, 0.408, 0.68);
    r.round("black", 0, 0.683, -2.028, 0.367, 0.024);
    r.round("steel", 0, 0.702, -2.028, 0.252, 0.031);
    r.barrier(0, -2.028, 0.416, 0.416, 0, true, 0.717);
  });
  segment(r, -16.5 * bay, () =>
    r.at(0, 0.124, Q, () => {
      r.box("black", 1.582, 1.867, 0.169, 1.737, 0.986, 0.08);
      r.box("screen", 1.582, 1.867, 0.219, 1.657, 0.906, 0.027);
    }),
  );
}
function vipEntrance(r: Layout) {
  const w = bay;
  r.solid("glass", 0, 1.923, -2.597, w + 0.02, 3.847, 0.038);
  for (const u of [-0.628, 0.628]) {
    r.box("black", u, 1.952, -2.588, 0.073, 3.911, 0.113);
  }
  r.box("black", 0, 2.396, -2.587, 1.319, 0.082, 0.096);
  r.box("merbau", 0, 4.296, -2.587, 1.313, 1.118, 0.145);
  r.round("chrome", 0.453, 1.18, -2.489, 0.032, 0.855);
  // Fixed glazing, viewed from the public side. The room has its
  // own measured eye height and an independent return point.
  r.box("plumCarpet", 0, -0.067, -4.7, 1.363, 0.122, 4.189);
  r.box("curtain", 0, 1.865, -6.721, 1.389, 3.741, 0.1);
  r.box("ivory", 0, 4.042, -4.699, 1.362, 0.124, 4.2);
  for (const u of [-0.693, 0.693]) r.box("oak", u, 2.023, -4.702, 0.059, 4.057, 4.214);
  r.box("walnut", 0, 0.338, -5.069, 0.88, 0.651, 0.876);
  r.box("merbau", 0, 0.859, -5.461, 0.88, 0.588, 0.18);
}
function pendant(r: Layout) {
  const z = 1.069;
  r.round("iron", 0, 4.05, z, 0.033, 1.59);
  r.round("silver", 0, 3.329, z, 0.111, 0.286);
  for (let j = 0; j < 5; j++) r.round("steel", 0, 3.259 - j * 0.047, z, 0.145 + j * 0.071, 0.048);
  r.round("warm", 0, 3.026, z, 0.442, 0.069);
  r.oval("lamp", 0, 2.968, z, 0.256, 0.108, 0.256);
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
// VT176 looks down between the near pair of columns. Inlay follows the
// column axes, not the joints of the curved ceiling. Use one continuous
// stone surface for the darker strips and their reflections.
function foyerStone() {
  return `
    if(f==23 && a.y>.68){
      vec2 t=vP.xz;
      float x=abs(t.x), z=t.y;
      float ax=abs(x-2.713), az=abs(z-.916);
      float edgeX=abs(ax-.973)-.194;
      float edgeZ=abs(az-.973)-.194;
      float entrance=min(abs(x-1.74)-.194,abs(z-5.37)-.194);
      float nearPiers=min(max(edgeX,z-1.889),max(edgeZ,x-3.686));
      float framed=max(abs(z-1.889)-.194,x-5.848);
      float wing=min(max(abs(x-5.848)-.149,z-1.889),max(abs(z+1.75)-.146,5.848-x));
      float limits=min(min(entrance,nearPiers),min(framed,wing));
      // Four narrow transverse bands inside each square stone border.
      float narrow=max(max(ax-.804,az-.804),abs(abs(az-.438)-.174)-.058);
      float hall=min(limits,narrow);
      // Coordinate the side aisles with the external piers.
      float across=abs(fract((z+3.217)/3.882+.5)-.5)*3.882;
      float flank=min(abs(x-5.54)-.089,max(across-.129,5.54-x));
      float line=z< -2.57 ? flank : hall;
      float pixel=max(.001,max(fwidth(x),fwidth(z))*.52);
      float ink=1.-smoothstep(-pixel,pixel,line);
      vec2 grid=vec2(t.x-t.y,t.x+t.y)*.7071;
      float joints=mix(seam(grid/.615,.0018),seam(t/.615,.0022),ink);
      float aggregate=.17*grain(t*.33)+.42*grain(t*1.21)+.36*grain(t*2.9);
      base=mix(vec3(.484,.456,.433),vec3(.038,.035,.034),ink);
      base*=1.+aggregate+.051*grain(t*.072)+joints*(.62*ink-.31);
      return base;
    }
  `;
}
function planter(r: Layout, x: number, z: number, height: number) {
  plant(r, x, z, height);
  r.round("black", x, 0.235, z, 0.449, 0.461);
  r.round("earth", x, 0.468, z, 0.413, 0.014);
}

export function foyer(id: string) {
  const r = new Layout(id, 24.42, 40.8, 4.852, 1.496);
  r.stoneShader = foyerStone;
  for (let i = -16; i <= 16; i++) {
    if (Math.abs(i) === 4) continue;
    segment(r, i * bay, () => corridorBay(r, i));
  }
  hallColumns(r);
  lobbyWings(r);
  stairs(r);
  for (const s of [-1, 1]) {
    segment(r, s * 16.5 * bay, () =>
      r.at(0, 0.124, -s * Q, () => {
        wall(r, 5.577, "marble");
        leafDoor(r, -0.319, 0.079, 0, "walnut", 1.464);
      }),
    );
    if (s < 0) segment(r, -18.416, () => plant(r, 0, 2.238, 1.581));
  }
  if (id === "168") {
    r.entry(-0.023, 3.062, rad(-0.8));
    r.station("VT176", -0.023, 3.629, rad(-0.8));
  } else if (id === "174") segment(r, -8.35, () => r.station("VT183", 0, 0.164, Q + 0.038));
  else segment(r, 10.526, () => r.station("VT184", 0, 0.336, -Q + 0.032));
  return r;
}
