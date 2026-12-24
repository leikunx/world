import { Layout, quarterTurn as Q, halfTurn as H, rad, range } from "./layout";
import { lounge, chair, lowCupboard } from "./furniture";
import { glass, wallLight } from "./room";
import { leafDoor } from "./elements";

// A walk-through study of the Memorial Room at the south end of 2F. The
// labelled period displays use original graphic studies rather than copies
// of archival portraits or invented paragraphs of historical text.
const head = 3.159;
function notice(
  r: Layout,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  ink: string,
  i: number,
) {
  r.box(ink, x, y, z, w, h, 0.025);
  r.box(
    i % 2 ? "printSepia" : "printNight",
    x - w * 0.146,
    y + h * 0.151,
    z + 0.015,
    w * 0.611,
    h * 0.516,
    0.007,
  );
  range(6, h * 0.031, (v, j) => {
    const width = w * (0.39 + ((j * 5 + i) % 4) * 0.095);
    r.box(
      ink === "ivory" ? "merbau" : "chalk",
      x - w * 0.41 + width * 0.5,
      y - h * 0.274 + v,
      z + 0.017,
      width,
      h * 0.009,
      0.004,
    );
  });
}
function arch(r: Layout, x: number, w: number, finish: string, bell = false) {
  const top = 1.943,
    low = 0.962,
    radius = w * 0.5;
  r.at(x, 0, 0, () => {
    r.barrier(0, 0, w, 0.153, 0, false, head);
    r.box(finish, 0, low / 2, 0, w, low, 0.148);
    r.box("chalk", 0, low, 0, w + 0.137, 0.073, 0.236);
    for (let i = 0; i < 22; i++) {
      const u = ((i + 0.5) / 22 - 0.5) * w;
      const base = top + Math.sqrt(radius ** 2 - u ** 2);
      r.box(finish, u, (head + base) * 0.5, 0, w / 22 + 0.001, head - base, 0.148);
      const a = ((i + 0.5) * H) / 22;
      r.box(
        "ivory",
        radius * Math.cos(a),
        top + radius * Math.sin(a),
        0,
        (radius * H) / 22 + 0.009,
        0.048,
        0.199,
        0,
        0,
        Q + a,
      );
    }
    for (const sign of [-1, 1]) r.box("ivory", sign * radius, top, 0, 0.116, 0.056, 0.194);
    r.box("ivory", 0, top + radius, 0, 0.082, 0.139, 0.234);
    if (bell) {
      r.round("brass", 0, top + 0.227, 0, 0.017, 0.291);
      r.round("merbau", 0, top + 0.048, 0, 0.144, 0.148);
      r.round("brass", 0, top - 0.017, 0, 0.236, 0.023);
      r.round("merbau", 0, top - 0.041, 0, 0.259, 0.022);
      r.oval("brass", 0, top - 0.08, 0, 0.053, 0.087, 0.053);
    } else {
      r.box("glass", 0, 1.482, 0, w, 0.995, 0.026);
      r.box("merbau", 0, 1.618, 0, 0.043, 1.328, 0.051);
      r.box("merbau", 0, 1.836, 0, w, 0.043, 0.062);
    }
  });
}
// Material, daylight and the door reveal change at the threshold.
function entrance(r: Layout) {
  r.at(0, 4.421, 0, () => {
    r.solid("walnut", -2.867, head * 0.5, 0, 1.119, head, 0.159);
    r.solid("chalk", -0.374, head * 0.5, 0, 0.676, head, 0.148);
    arch(r, 0.364, 0.801, "chalk", true);
    r.solid("chalk", 2.512, head * 0.5, 0, 3.502, head, 0.148);
    r.box("merbau", -1.522, 2.906, 0, 1.691, 0.536, 0.267);
    r.box("graphiteBlue", -1.557, 2.601, 0.116, 1.623, 0.187, 0.067);
    range(8, 0.192, (u) => r.box("atrium", -1.551 + u, 2.594, 0.152, 0.137, 0.022, 0.012));
    for (const s of [-1, 1]) {
      r.solid("walnut", -1.497 + s * 0.821, 1.364, -0.067, 0.077, 2.725, 0.431);
      r.box("brass", -1.497 + s * 0.784, 1.379, 0.159, 0.022, 2.749, 0.028);
    }
    r.sign(
      "The Legacy of Tan Kah Kee    校主的精神世界",
      1.676,
      1.815,
      0.083,
      1.649,
      0.089,
      0,
      "chalk",
    );
    r.sign("嘉 庚\n書 房", 3.197, 1.823, 0.086, 1.069, 1.106, 0, "chalk");
    r.sign("TAN KAH KEE STUDY", 3.199, 1.112, 0.088, 1.165, 0.192, 0, "chalk");
    r.box("brass", -1.539, 0.006, 0, 1.591, 0.012, 0.044);
  });
  r.at(0, 3.848, H, () => {
    lounge(r, -0.312, 0, 1.621, "leather", 0);
    r.box("merbau", -0.312, 0.217, 0, 1.707, 0.122, 0.776);
    for (const s of [-1, 1]) r.box("walnut", -0.312 + s * 0.796, 0.554, 0, 0.058, 0.048, 0.702);
  });
  // Short glazed vitrine in front of the bench.
  r.at(0.31, 2.147, 0, () => {
    r.solid("merbau", 0, 0.232, 0, 1.451, 0.464, 0.957);
    for (const s of [-1, 1]) {
      r.box("walnut", s * 0.718, 0.514, 0, 0.064, 0.154, 1.031);
      r.box("walnut", 0, 0.514, s * 0.48, 1.465, 0.154, 0.058);
      r.box("ivory", s * 0.298, 0.47, 0, 0.476, 0.009, 0.353, s * 0.147);
      r.box("brass", s * 0.298, 0.479, 0, 0.369, 0.009, 0.019, s * 0.147);
    }
    r.box("glass", 0, 0.581, 0, 1.41, 0.026, 0.924);
  });
}
function centre(r: Layout) {
  for (const side of [-1, 1]) {
    const floorX = side === 1 ? 1.598 : -0.041;
    r.box(
      "inlay",
      floorX,
      0.003,
      side === 1 ? -0.517 : 2.361,
      1.496,
      0.006,
      side === 1 ? 5.321 : 2.803,
    );
  }
  r.at(2.312, -0.361, -Q, () => {
    for (const s of [-1, 1]) arch(r, s * 0.581, 0.682, "olive");
    r.solid("olive", 0, head * 0.5, 0, 0.487, head, 0.15);
    for (const s of [-1, 1]) r.solid("olive", s * 1.915, head * 0.5, 0, 1.993, head, 0.15);
    range(6, 0.825, (x, i) => {
      lowCupboard(r, x, 0.379, 0.817, 0.866, 0.597, "merbau");
      r.box("warm", x, 0.902, 0.129, 0.808, 0.019, 0.051);
      if (i < 2 || i >= 4) notice(r, x, 1.6, 0.101, 0.724, 0.926, "olive", i);
    });
  });
  r.at(-3.207, 0.201, Q, () => {
    r.solid("merbau", 0, head / 2, 0, 7.811, head, 0.143);
    r.box("slat", 0, 2.801, 0.135, 7.78, 0.159, 0.209);
    range(7, 1.018, (u, i) => {
      const h = i % 2 ? 1.592 : 1.924;
      r.box("walnut", u - 0.497, 1.371, 0.23, 0.055, 2.722, 0.436);
      r.box("warm", u, 2.644, 0.391, 0.932, 0.059, 0.061);
      r.box("merbau", u, 0.374, 0.233, 1.018, 0.695, 0.46);
      notice(r, u, 1.567, 0.125, 0.921, h, i % 2 ? "slat" : "ivory", i);
      r.box("glass", u, 1.658, 0.462, 0.937, 1.907, 0.015);
    });
    r.barrier(0, 0.283, 7.791, 0.442, 0, false, head);
  });
  r.solid("merbau", 0.241, 0.433, -1.428, 0.918, 0.756, 1.661);
  r.box("glass", 0.241, 1.053, -1.428, 0.921, 0.496, 1.665);
  r.box("walnut", 0.241, 0.824, -1.428, 0.583, 0.062, 0.694);
  for (const s of [-1, 1]) {
    r.round("brass", 0.241, 1.067, -1.427 + s * 0.225, 0.192, 0.397, 0, Q);
    r.round("iron", 0.241, 1.067, -1.427 + s * 0.225, 0.089, 0.447, 0, Q);
  }
}
function rear(r: Layout) {
  r.at(0, -8.421, 0, () => {
    r.solid("slat", 0.406, head / 2, 0, 7.517, head, 0.188);
    leafDoor(r, -2.298, 0.131, 0, "walnut", 1.211);
    r.box("walnut", 0.379, 1.463, 0.132, 3.379, 1.339, 0.065);
    range(4, 0.765, (u, i) =>
      notice(
        r,
        0.389 + u,
        1.298 + Math.sin(i) * 0.114,
        0.19,
        0.708,
        0.896,
        i % 2 ? "walnut" : "oak",
        i,
      ),
    );
    r.sign("天 下 为 公", -0.43, 2.366, 0.159, 1.986, 0.312, 0, "ivory");
    r.box("warm", 0.363, 2.846, 0.112, 3.978, 0.063, 0.141);
    r.at(2.998, 0.398, 0, () => {
      lowCupboard(r, 0, 0, 2.063, 1.074, 0.678, "merbau");
      r.box("walnut", 0, 1.842, -0.161, 2.098, 1.539, 0.175);
      r.box("walnut", 0, 2.689, 0, 2.124, 0.156, 0.802);
      r.box("screen", 0, 1.719, -0.041, 0.732, 0.803, 0.111);
      for (const side of [-1, 1]) wallLight(r, 0.651 * side, 2.025, 0);
    });
  });
  r.at(-3.21, -5.976, Q, () => {
    r.solid("merbau", 0, head * 0.5, 0, 4.869, head, 0.188);
    r.box("oak", 0, 1.596, 0.176, 3.228, 1.331, 0.147);
    range(6, 0.441, (u, i) =>
      notice(r, u, 1.601 + 0.223 * Math.sin(i), 0.268, 0.326, 0.502, "walnut", i),
    );
    r.box("warm", 0, 2.621, 0.27, 3.247, 0.047, 0.123);
  });
  r.at(-2.473, -6.454, rad(33), () => {
    for (const s of [-1, 1]) {
      r.round("merbau", s * 0.432, 1.398, 0, 0.094, 2.796);
      range(3, 0.094, (y) => r.round("walnut", s * 0.432, 0.294 + y, 0, 0.128, 0.067));
    }
    r.solid("walnut", 0, 1.671, 0, 0.789, 1.482, 0.087);
    r.box("ivory", 0, 1.651, 0.051, 0.696, 1.381, 0.018);
    range(14, 0.043, (u) =>
      r.box("merbau", u, 1.707, 0.062, 0.008, 0.874 + 0.152 * Math.sin(12 * u), 0.006),
    );
    r.barrier(0, 0, 0.989, 0.157, 0, false, 2.819);
  });
  lowCupboard(r, 0.321, -4.184, 2.681, 0.816, 1.171, "merbau");
  r.box("walnut", 0.321, 0.839, -4.184, 2.829, 0.069, 1.271);
  chair(r, 0.436, -3.151, 0, "leather", "walnut");
  r.round("brass", 0.121, 1.107, -4.133, 0.021, 0.511);
  r.oval("olive", 0.121, 1.36, -4.133, 0.369, 0.163, 0.172);
  r.box("warm", 0.121, 1.322, -4.133, 0.317, 0.014, 0.178);
}
function passage(r: Layout) {
  r.at(4.152, -1.923, -Q, () => {
    r.solid("chalk", 0, head / 2, -0.023, 12.846, head, 0.133);
    range(4, 2.881, (u, i) => {
      const width = i === 1 ? 1.947 : 2.568;
      r.box(i % 2 ? "ochre" : "printSepia", u, 1.523, 0.089, width, 2.593, 0.053);
      range(3, 0.561, (a, j) =>
        notice(
          r,
          u + a,
          1.523 + 0.277 * Math.sin(2 * i + j),
          0.169,
          0.517,
          0.803,
          j === 1 ? "olive" : "ivory",
          j,
        ),
      );
      r.barrier(u, 0.126, width, 0.118, 0, false, 2.848);
    });
    // Recessed strips of glazing remain visible between neighbouring panels.
    const x = -0.157;
    r.box("day", x, 1.709, 0.104, 0.639, 1.707, 0.023);
    for (const q of [-1, 0, 1]) {
      r.box("merbau", x + 0.292 * q, 1.709, 0.137, 0.048, 1.719, 0.061);
      r.box("merbau", x, 1.709 + 0.671 * q, 0.137, 0.629, 0.041, 0.06);
    }
    glass(r, x, 0.238, 0.653, 2.628, 0, false, "merbau");
  });
  r.solid("chalk", 2.304, head * 0.5, 3.491, 0.154, head, 1.844);
  r.at(2.305, -3.866, Q, () => {
    r.solid("walnut", 0, head * 0.5, 0, 1.336, head, 0.136);
    for (const s of [-1, 1])
      r.at(0, 0, s === 1 ? 0 : H, () => notice(r, 0, 1.471, 0.09, 0.788, 1.217, "merbau", s));
  });
}
export function study(r: Layout) {
  r.at(-8.344, -16.725, Q, () => {
    r.box("chalk", 0.384, head + 0.074, -2.029, 7.684, 0.148, 12.998);
    range(6, 1.927, (z, i) => {
      for (const x of [-1.741, 0.281, 3.16]) {
        r.round("lamp", x, head - 0.025, z - 2.188, 0.085, 0.038);
        if (i % 2 === 0) r.round("steel", x, head - 0.019, z - 2.407, 0.067, 0.032);
      }
    });
    entrance(r);
    centre(r);
    rear(r);
    passage(r);
    if (r.id === "087") {
      r.station("VT043", -1.482, 6.167, -rad(35));
      r.station("VT044", 0.133, 0.87, H - rad(2));
      r.station("VT045", -1.017, -5.44, rad(25));
      r.station("VT046", 2.783, -2.75, -Q - rad(14));
    }
  });
}
