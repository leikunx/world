// VT198 to VT200. Separate banquet service, large private table, and
// smaller round-table room. All cutlery and lighting are geometric.
import { Layout, quarterTurn as Q, halfTurn as H, range, rad } from "./layout";
import { chamber, coffers, downlights, gather, curtainWindow } from "./exchange";
import { edge } from "./room";
import { leafDoor, bands } from "./elements";
import { lounge } from "./furniture";

function banquetChair(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.559, 0.629, 0, false, 1.06);
    r.box("bronzeOak", 0, 0.235, 0, 0.554, 0.47, 0.626);
    r.box("saddle", 0, 0.473, 0, 0.528, 0.044, 0.591);
    r.box("bronzeOak", 0, 0.678, -0.265, 0.545, 0.666, 0.105, 0, -0.116);
    r.oval("bronzeOak", 0, 0.978, -0.308, 0.549, 0.221, 0.106);
    range(4, 0.078, (u, i) =>
      r.box(
        "saddle",
        0,
        0.701 + u,
        -0.319 - u * 0.116,
        0.539,
        0.017,
        0.027,
        0,
        -0.103,
        ((i % 2) - 0.5) * 0.141,
      ),
    );
  });
}

function chineseTable(r: Layout, x: number, z: number) {
  r.at(x, z, 0, () => {
    r.barrier(0, 0, 2.024, 2.024, 0, true, 0.771);
    r.round("slat", 0, 0.362, 0, 1.548, 0.724);
    r.round("porcelainWhite", 0, 0.739, 0, 2.024, 0.069);
    r.round("steel", 0, 0.804, 0, 0.431, 0.064);
    r.round("jadeResin", 0, 0.832, 0, 1.076, 0.022);
    r.round("glass", 0, 0.852, 0, 1.086, 0.015);
    r.box("bronzeOak", 0, 0.978, 0, 0.144, 0.272, 0.065);
    r.box("linen", 0, 0.986, -0.039, 0.109, 0.214, 0.018);
    range(16, H / 8, (v, i) => {
      r.at(0, 0, v, () => {
        r.box("eggshell", 0, 0.586, 1.004, 0.419, 0.336, 0.028, 0, 0.057);
        if (i % 2 === 0) r.oval("eggshell", 0, 0.469, 0.964, 0.467, 0.493, 0.119, 0, 0.116);
      });
    });
    range(8, Q / 2, (v) => banquetChair(r, Math.sin(v) * 1.229, Math.cos(v) * 1.229, H + v));
  });
}

function banquet(id: string) {
  const r = chamber(id, 19.2, 24.6, 3.656, "polishedTile", ["front", "left"], "eggshell");
  edge(r, "front", (w) => curtainWindow(r, w, false));
  edge(r, "left", (w) => curtainWindow(r, w, false));
  for (const s of [-1, 1]) {
    r.box("bronzeOak", s * 8.402, 3.467, 0, 2.411, 0.377, 24.6);
    range(4, 5.638, (u) => r.pillar("bronzeOak", s * 4.748, u, 0.754));
    range(7, 3.361, (z) => r.solid("bronzeOak", s * 9.363, 1.737, z, 0.428, 3.474, 0.446));
    range(13, 1.797, (z) => r.round("warm", s * 8.63, 3.247, z, 0.117, 0.048));
    range(4, 5.643, (z) => {
      chineseTable(r, s * 2.56, z);
      chineseTable(r, s * 6.999, z);
    });
  }
  // Recessed illuminated panels separated by seams and the air returns.
  range(7, 2.035, (x, i) =>
    range(12, 2.029, (z, j) => {
      const y = 3.5 + ((j + i) % 3) * 0.032;
      r.box("chalk", x, y, z, 2.015, 0.14, 2.01);
      r.box("day", x, y - 0.075, z - 1.007, 2.003, 0.012, 0.033);
      if ((i + j) % 2 === 0) {
        r.round("steel", x, y - 0.093, z, 0.308, 0.039);
        r.round("iron", x, y - 0.112, z, 0.251, 0.019);
        r.round("linenGrey", x, y - 0.133, z, 0.202, 0.023);
      }
    }),
  );
  range(32, 0.744, (z, i) => {
    const xx = 9.34;
    r.box("bronzeOak", xx, 1.651, z, 0.143, 3.179, 0.073);
    range(5, 0.611, (u, j) =>
      r.box((i + j) % 2 ? "slat" : "linen", xx - 0.079, 1.724 + u, z + 0.22, 0.062, 0.568, 0.366),
    );
  });
  downlights(r, 0, 0, 7, 10, 2.382, 2.356, 0.218);
  r.station("VT198", 0.307, 5.945, rad(-5));
  return r;
}

// VT200. A low curved shell wraps the cushion without the wooden arms
// used in the public lounges. Four tapered dark legs sit below the upholstery.
function diningSeat(r: Layout, z: number) {
  r.at(0, z, H, () => {
    r.barrier(0, 0, 0.615, 0.683, 0, false, 1.01);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        r.box(
          "slat",
          side * 0.216,
          0.212,
          end * 0.211,
          0.043,
          0.43,
          0.043,
          0,
          0.073 * end,
          -0.064 * side,
        );
      }
      r.oval("eggshell", side * 0.251, 0.519, -0.059, 0.091, 0.135, 0.61, 0, -0.227);
      r.oval("eggshell", side * 0.224, 0.708, -0.224, 0.132, 0.475, 0.141, 0, -0.188);
    }
    r.box("slat", 0, 0.407, 0, 0.514, 0.073, 0.523);
    r.box("cream", 0, 0.459, 0.018, 0.52, 0.105, 0.554);
    r.oval("eggshell", 0, 0.498, 0.028, 0.542, 0.059, 0.568);
    r.box("eggshell", 0, 0.738, -0.255, 0.506, 0.536, 0.101, 0, -0.172);
    r.oval("eggshell", 0, 1.0, -0.302, 0.517, 0.064, 0.105);
  });
}

function crockery(r: Layout, d: number, light: boolean) {
  // Each place is tangent to the rim. The larger dark table has a lazy Susan.
  // The pair nearest the camera is pulled closer together than the
  // chairs at the sides. The spacing is estimated, not surveyed.
  const angles = light
    ? [-161, -119, -69, -15, 15, 69, 119, 161].map(rad)
    : Array.from({ length: 16 }, (_, i) => (i - 7.5) * (H / 8));
  for (const a of angles) {
    r.at(0, 0, a, () => {
      r.at(0, d - 0.249, 0, () => {
        // The red rectangle is a small card at the edge of each pale mat.
        // A stone rim remains exposed between adjacent settings.
        r.box(light ? "linen" : "eggshell", 0, 0.796, 0, 0.523, 0.006, 0.339);
        if (light) r.box("scarlet", -0.209, 0.801, 0.075, 0.087, 0.004, 0.166);
        r.round("brass", 0, 0.805, 0, 0.32, 0.015);
        r.round("linen", 0, 0.823, 0, 0.305, 0.023);
        r.round("travertine", 0, 0.835, 0, 0.237, 0.006);
        r.round("linen", 0, 0.841, 0, 0.217, 0.009);
        r.oval("porcelainWhite", -0.205, 0.838, -0.087, 0.139, 0.077, 0.139);
        r.round("chalk", -0.205, 0.871, -0.087, 0.122, 0.012);
        r.round("linen", 0.133, 0.875, -0.124, 0.08, 0.145);
        range(2, 0.02, (u) => r.box("slat", 0.208 + u, 0.813, 0.014, 0.012, 0.012, 0.245));
      });
      if (light) diningSeat(r, d + 0.327);
      else {
        r.at(0, d + 0.324, H, () => {
          r.barrier(0, 0, 0.6, 0.59, 0, false, 1.017);
          r.box("eggshell", 0, 0.465, 0, 0.563, 0.113, 0.536);
          for (const s of [-1, 1]) {
            r.box("slat", s * 0.264, 0.487, -0.25, 0.049, 0.973, 0.048, 0, 0.096);
            r.box("slat", s * 0.264, 0.297, 0.204, 0.047, 0.6, 0.041);
            r.box("slat", s * 0.264, 0.153, 0, 0.037, 0.043, 0.55);
            r.box("slat", s * 0.264, 0.634, -0.024, 0.051, 0.053, 0.505, 0, 0.217);
          }
          r.box("slat", 0, 0.814, -0.259, 0.576, 0.186, 0.058);
          r.oval("bronzeOak", 0, 0.964, -0.279, 0.573, 0.103, 0.095);
        });
      }
    });
  }
  r.round(light ? "slat" : "brass", 0, 0.829, 0, light ? 0.289 : 0.546, 0.055);
  const tray = light ? 1.29 : 2.997;
  r.round(light ? "marble" : "bronzeOak", 0, 0.852, 0, tray, 0.035);
  r.round("glass", 0, 0.881, 0, tray, 0.019);
  if (!light) {
    range(22, H / 11, (a, i) =>
      r.oval(
        ["scarlet", "ochre", "moss", "sun"][i % 4]!,
        Math.cos(a) * 0.323,
        0.947 + Math.cos(i) * 0.037,
        Math.sin(a) * 0.329,
        0.189,
        0.134,
        0.187,
      ),
    );
  } else r.round("slat", 0, 0.894, 0, 0.225, 0.021);
}
function chandelier(r: Layout, small: boolean) {
  r.round("slat", 0, 3.351, 0, 0.395, 0.089);
  if (small) {
    range(3, (H * 2) / 3, (a, i) => {
      const h = 0.415 + 0.174 * i,
        x = 0.214 * Math.cos(a),
        z = 0.214 * Math.sin(a);
      r.round("iron", x, 3.333 - h * 0.5, z, 0.011, h);
      r.round("slat", x, 3.265 - h, z, 0.093, 0.163);
      r.oval("day", x, 3.144 - h, z, 0.241, 0.184, 0.25);
    });
  } else {
    range(2, 0.237, (u) => {
      const radius = 0.678 - u * 1.145;
      range(64, H / 32, (a, i) =>
        r.at(0, 0, a, () => {
          r.box("brass", 0, 2.542 + u, radius, radius * 0.101, 0.086, 0.058);
          r.box("warm", 0, 2.498 + u, radius, radius * 0.102, 0.055, 0.059);
          if (i % 8 === 0)
            r.box(
              "steel",
              0,
              2.944 + u / 2,
              radius / 2,
              0.008,
              Math.hypot(radius, 0.766 - u),
              0.009,
              0,
              -Math.atan2(radius, 0.766 - u),
            );
        }),
      );
    });
  }
}
function coatStand(r: Layout, x: number, z: number) {
  r.barrier(x, z, 0.51, 0.51, 0, true, 1.894);
  r.round("bronzeOak", x, 0.937, z, 0.066, 1.874);
  range(6, H / 3, (a) =>
    r.at(x, z, a, () => {
      r.box("slat", 0, 0.123, 0.12, 0.048, 0.309, 0.044, 0, -0.77);
      r.oval("bronzeOak", 0, 1.795, 0.121, 0.049, 0.331, 0.049, 0, 0.839);
      r.oval("slat", 0, 1.911, 0.238, 0.071, 0.077, 0.061);
    }),
  );
}
function privateDining(id: string) {
  const small = id === "184",
    d = small ? 1.133 : 1.99;
  const r = chamber(
    id,
    small ? 7.2 : 10.4,
    small ? 8.4 : 13.2,
    3.42,
    "smokingMarble",
    [],
    "bronzeOak",
    1.461,
  );
  const z = small ? -0.493 : -1.628;
  r.at(0, z, 0, () => {
    const w = r.width;
    r.barrier(0, 0, d * 2, d * 2, 0, true, 0.78);
    r.round(small ? "eggshell" : "slat", 0, 0.372, 0, small ? 0.872 : 2.074, 0.744);
    r.round(small ? "marble" : "bronzeOak", 0, 0.75, 0, d * 2, 0.086);
    crockery(r, d, small);
    chandelier(r, small);
    if (small) {
      bands(r, "chalk", 0, 3.302, 0, 1.943, 0.236, 0.221);
      bands(r, "warm", 0, 3.261, 0, 1.811, 0.035, 0.058);
      bands(r, "bronzeOak", 0, 3.177, 0, 1.937, 0.194, 0.035);
    }
    coffers(r, w - 0.153, w - 0.153);
    for (const s of [-1, 1]) {
      r.box("warm", s * (w * 0.5 - 0.557), 3.397, 0, 0.096, 0.043, w - 1.126);
      r.box("bronzeOak", 0, 3.388, s * (w * 0.5 - 0.526), w - 0.916, 0.052, 0.053);
      r.box("naturalStone", s * (w * 0.5 - 0.948), 0.012, 0, 0.062, 0.009, w - 1.865);
      r.box("naturalStone", 0, 0.012, s * (w * 0.5 - 0.948), w - 1.865, 0.009, 0.062);
    }
    downlights(r, 0, 0, 4, 4, (w - 2.496) / 3, (w - 2.496) / 3, 0.052);
  });
  const x = r.width / 2;
  if (!small) range(3, 3.625, (v) => gather(r, -x + 0.123, v, 2.877, Q));
  if (small) {
    for (const s of [-1, 1]) {
      r.solid("eggshell", s * (x - 0.088), 1.63, -0.147, 0.159, 3.26, 3.654);
      for (const end of [-1, 1]) {
        r.box("warm", s * (x - 0.142), 1.679, end * 1.848 - 0.147, 0.048, 3.154, 0.046);
        r.box("bronzeOak", s * (x - 0.092), 1.646, end * 1.923 - 0.147, 0.193, 3.292, 0.104);
      }
      range(5, 0.726, (v) =>
        r.box("travertine", s * (x - 0.176), 1.578, v - 0.148, 0.019, 3.139, 0.007),
      );
    }
    leafDoor(r, -2.396, -4.107, 0, "slat", 1.177);
    coatStand(r, 2.824, 3.41);
    gather(r, 0, 4.047, 4.464, H);
  } else {
    r.solid("eggshell", 0, 1.619, -6.445, 4.126, 3.238, 0.233);
    r.solid("travertine", x - 0.05, 1.686, -2.374, 0.178, 3.372, 3.624);
    leafDoor(r, x - 0.133, 0.982, -Q, "slat", 1.181);
    lounge(r, 0, 6.118, 2.676, "eggshell", H);
    lounge(r, 2.537, 5.04, 1.285, "eggshell", -Q);
    r.solid("bronzeOak", 0.043, 0.204, 4.86, 1.692, 0.408, 0.791);
    r.box("glass", 0.043, 0.426, 4.86, 1.708, 0.036, 0.812);
    gather(r, 0, 6.487, 5.922, H);
    coatStand(r, -4.711, -5.81);
  }
  r.station(small ? "VT200" : "VT199", 0, z + (small ? 2.469 : 3.551), small ? rad(8) : 0);
  return r;
}
export function banquetRoom(id: string) {
  return id === "182" ? banquet(id) : privateDining(id);
}
