import { frame, type Site } from "./frame";
import type { Room } from "./school";

const ebony = "#252327";
const blackKey = "#1e1d21";
const ivoryKey = "#eee9dc";
const brass = "#b8955b";

// The keyboard starts on A and ends on C, with 52 naturals and 36 sharps.
function keyboard(s: Site, y: number, width: number, detail: "grand" | "near" | "room") {
  const key = width / 52;
  if (detail === "grand") {
    for (let i = 0; i < 52; i++) {
      s.box((i - 25.5) * key, -0.108, key - 0.00165, 0.176, y + 0.736, y + 0.753, ivoryKey);
    }
  } else {
    s.box(0, -0.108, width, 0.176, y + 0.736, y + 0.753, ivoryKey);
  }
  if (detail === "room") {
    for (const x of [-0.47, -0.287, -0.103, 0.08, 0.263, 0.447]) {
      s.box(x, -0.143, 0.108, 0.101, y + 0.752, y + 0.771, blackKey);
    }
    return;
  }
  for (let i = 0; i < 51; i++) {
    const note = (i + 5) % 7;
    const x = (i - 25) * key;
    if (note !== 2 && note !== 6) {
      s.box(x, -0.148, key * 0.655, 0.095, y + 0.752, y + 0.774, blackKey);
    } else if (detail === "near" && i > 1 && i < 50) {
      s.box(x, -0.108, 0.0014, 0.175, y + 0.752, y + 0.754, "#a8a39a");
    }
  }
}

function bench(s: Site, y: number, shell: string, cushion: string, simple = false) {
  s.block(0, 0.71, 0.682, 0.335, y, y + 0.503);
  s.box(0, 0.71, 0.684, 0.335, y + 0.387, y + 0.458, shell);
  s.box(0, 0.71, 0.652, 0.319, y + 0.451, y + 0.503, cushion);
  for (const side of [-1, 1]) {
    if (simple) {
      s.box(side * 0.261, 0.71, 0.05, 0.253, y + 0.008, y + 0.39, shell);
      continue;
    }
    for (const z of [0.587, 0.833]) {
      s.box(side * 0.27, z, 0.049, 0.047, y + 0.01, y + 0.392, shell);
    }
  }
}

function score(s: Site, y: number, z: number, detailed: boolean) {
  const tilt = -0.17;
  s.box(0, z - 0.01, 0.489, 0.097, y - 0.147, y - 0.128, ebony);
  for (const side of [-1, 1]) {
    s.c.box(
      side * 0.113,
      y,
      z,
      0.224,
      0.264,
      0.012,
      side < 0 ? "#eee3c6" : "#f3e9d1",
      0,
      side * 0.019,
      tilt,
    );
  }
  // Staff rules sit on the same pitched plane as the pages.
  for (let i = 0; i < 5; i++) {
    const offset = 0.035 - i * 0.009;
    const lineY = y + offset * Math.cos(tilt);
    const lineZ = z + offset * Math.sin(tilt) + 0.008;
    if (detailed) {
      for (const x of [-0.113, 0.113]) {
        s.c.box(x, lineY, lineZ, 0.173, 0.0019, 0.0017, "#77706a", 0, 0, tilt);
      }
    } else {
      s.c.box(0, lineY, lineZ, 0.388, 0.0019, 0.0017, "#77706a", 0, 0, tilt);
    }
  }
}

function upright(s: Site, y: number, warm: boolean, featured: boolean) {
  const shell = warm ? "#60473b" : ebony;
  const accent = warm ? "#8c6951" : "#413d42";
  s.block(0, -0.31, 1.49, 0.62, y, y + 1.225);
  s.box(0, -0.375, 1.462, 0.475, y + 0.028, y + 1.211, shell);
  s.box(0, -0.373, 1.49, 0.499, y + 1.192, y + 1.227, accent);
  s.box(0, -0.116, 1.463, 0.232, y + 0.664, y + 0.737, shell);
  keyboard(s, y, 1.214, featured ? "near" : "room");
  if (featured) {
    s.box(0, -0.127, 1.214, 0.031, y + 0.805, y + 1.114, shell);
    s.box(0, -0.119, 0.168, 0.011, y + 0.964, y + 0.973, brass);
    s.box(0, -0.114, 1.239, 0.024, y + 0.749, y + 0.772, "#693a3b");
    s.box(0, -0.173, 1.372, 0.119, y + 0.028, y + 0.103, accent);
    for (const side of [-1, 1]) {
      s.box(side * 0.667, -0.105, 0.124, 0.211, y + 0.734, y + 0.783, accent);
      s.box(side * 0.66, -0.064, 0.09, 0.088, y + 0.04, y + 0.671, shell);
    }
    for (const x of [-0.081, 0, 0.081]) {
      s.box(x, -0.083, 0.036, 0.124, y + 0.053, y + 0.077, brass);
    }
    score(s, y + 1.125, -0.071, false);
  }
  bench(s, y, shell, warm ? "#4c413a" : "#3d4145", !featured);
}

function light(s: Site, z: number, y: number) {
  s.box(0, z, 0.421, 1.353, y + 3.512, y + 3.625, "#bbb5a9");
  s.box(0, z, 0.372, 1.289, y + 3.489, y + 3.518, "#fff4d1");
}

export function practice(s: Site, room: Room) {
  const { axes, d, id, w, y } = room;
  const previous = s.axes;
  const warm = id.startsWith("D");
  const featured = id === "C104" || id === "D103";
  // Leave the full door axis clear through both guided walking stops.
  const x = featured ? (warm ? 0.48 : -0.61) : 0.47;
  const z = featured ? (warm ? -4.67 : -5.87) : -d + 1.32;
  s.at(frame(axes, x, z, featured ? (warm ? -0.15 : 0.17) : 0));
  upright(s, y, warm, featured);
  if (featured) {
    s.box(0, 0.124, 2.368, 1.986, y + 0.003, y + 0.011, warm ? "#926c55" : "#555967");
    s.box(0, 0.124, 2.241, 1.859, y + 0.009, y + 0.014, warm ? "#b08d6e" : "#6a7181");
  }
  s.at(axes);
  light(s, -d * 0.44, y);
  if (featured) {
    light(s, -d * 0.754, y);
    for (const side of [-1, 1]) {
      const panelX = side * (w / 2 - 0.14);
      for (const panelZ of [-d * 0.47, -d * 0.72]) {
        s.box(panelX, panelZ, 0.105, 1.395, y + 1.245, y + 2.621, warm ? "#73654d" : "#535c61");
        if (panelZ < -d * 0.5) continue;
        s.box(
          panelX - side * 0.054,
          panelZ,
          0.018,
          1.323,
          y + 1.292,
          y + 2.574,
          warm ? "#a18a65" : "#737e82",
        );
      }
    }
  } else {
    s.box(
      -w / 2 + 0.128,
      -d * 0.67,
      0.091,
      1.191,
      y + 1.343,
      y + 2.49,
      warm ? "#a18a65" : "#737e82",
    );
  }
  s.at(previous);
}

// Cross sections of the rim from the key bed to the asymmetric curved tail.
const rim = [
  [-0.224, -0.747, 0.747],
  [-0.45, -0.747, 0.747],
  [-0.595, -0.747, 0.713],
  [-0.756, -0.746, 0.625],
  [-0.939, -0.744, 0.491],
  [-1.137, -0.743, 0.334],
  [-1.322, -0.739, 0.263],
  [-1.514, -0.727, 0.246],
  [-1.714, -0.691, 0.268],
  [-1.887, -0.619, 0.244],
  [-2.025, -0.519, 0.153],
  [-2.113, -0.42, 0.02],
  [-2.157, -0.296, -0.186],
] as const;

function rimAt(z: number) {
  for (let i = 1; i < rim.length; i++) {
    const [end, left, right] = rim[i]!;
    if (z >= end) {
      const [start, prevLeft, prevRight] = rim[i - 1]!;
      const ratio = (z - end) / (start - end);
      return [left + (prevLeft - left) * ratio, right + (prevRight - right) * ratio] as const;
    }
  }
  return [rim.at(-1)![1], rim.at(-1)![2]] as const;
}

// Use a single cuboid between two points. Its long axis follows the edge.
function edge(
  s: Site,
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  height: number,
  depth: number,
  color: string,
) {
  const [x0, y0, z0] = from;
  const [x1, y1, z1] = to;
  const dx = x1 - x0,
    dy = y1 - y0,
    dz = z1 - z0;
  s.c.box(
    (x0 + x1) / 2,
    (y0 + y1) / 2,
    (z0 + z1) / 2,
    Math.hypot(dx, dy, dz) + 0.006,
    height,
    depth,
    color,
    Math.atan2(-dz, dx),
    Math.atan2(dy, Math.hypot(dx, dz)),
  );
}

function casework(s: Site, y: number) {
  for (let i = 1; i < rim.length; i++) {
    const [z, left, right] = rim[i]!;
    const [prevZ, prevLeft, prevRight] = rim[i - 1]!;
    edge(s, [prevLeft, y + 0.904, prevZ], [left, y + 0.904, z], 0.212, 0.049, ebony);
    edge(s, [prevRight, y + 0.904, prevZ], [right, y + 0.904, z], 0.212, 0.049, ebony);
    const l = Math.max(left, prevLeft),
      r = Math.min(right, prevRight);
    s.box((l + r) / 2, (z + prevZ) / 2, r - l + 0.019, prevZ - z, y + 0.804, y + 0.878, "#a87842");
  }
  s.box(-0.241, -2.157, 0.132, 0.026, y + 0.798, y + 1.01, ebony);
  s.box(0, -0.125, 1.55, 0.25, y + 0.645, y + 0.736, ebony);
  s.box(0, -0.004, 1.523, 0.016, y + 0.683, y + 0.696, "#504243");
  s.box(0, -0.255, 1.521, 0.055, y + 0.724, y + 1.012, ebony);
  s.box(0, -0.224, 0.166, 0.011, y + 0.88, y + 0.89, brass);
  s.box(0, -0.201, 1.215, 0.021, y + 0.745, y + 0.768, "#733b42");
  for (const side of [-1, 1]) {
    s.box(side * 0.693, -0.109, 0.165, 0.208, y + 0.733, y + 0.79, "#322c30");
  }
}

function openLid(s: Site, y: number) {
  const tilt = 0.712;
  const leftHinge = -0.747;
  const fromHinge = (x: number, z: number) =>
    [
      leftHinge + (x - leftHinge) * Math.cos(tilt),
      y + 1.033 + (x - leftHinge) * Math.sin(tilt),
      z,
    ] as const;
  const strips = 27;
  const depth = (2.157 - 0.224) / strips;
  for (let i = 0; i < strips; i++) {
    const z = -0.224 - (i + 0.5) * depth;
    const [l, r] = rimAt(z);
    const [x, h] = fromHinge((l + r) / 2, z);
    s.c.box(x, h, z, r - l, 0.032, depth, "#2c2527", 0, tilt);
  }
  for (let i = 1; i < rim.length; i++) {
    const [z, , right] = rim[i]!;
    const [prevZ, , prevRight] = rim[i - 1]!;
    edge(s, fromHinge(prevRight, prevZ), fromHinge(right, z), 0.034, 0.027, "#433438");
  }
  edge(s, fromHinge(-0.747, -0.224), fromHinge(0.747, -0.224), 0.041, 0.028, ebony);
  edge(s, [0.513, y + 0.963, -0.764], fromHinge(0.53, -0.764), 0.03, 0.026, "#60433a");
  for (const z of [-0.45, -0.88, -1.35]) {
    s.box(leftHinge + 0.023, z, 0.062, 0.054, y + 1.011, y + 1.03, brass);
  }
}

function soundboard(s: Site, y: number) {
  for (let i = 0; i < 17; i++) {
    const fraction = i / 16;
    edge(
      s,
      [-0.578 + 1.142 * fraction, y + 0.914, -0.295],
      [-0.458 + 0.665 * fraction, y + 0.923, -1.936 + 0.62 * fraction],
      0.0047,
      0.006,
      i < 5 ? "#be8051" : "#dac281",
    );
  }
  edge(s, [-0.634, y + 0.945, -0.821], [0.486, y + 0.945, -0.683], 0.033, 0.069, "#bd955c");
  edge(s, [-0.597, y + 0.945, -1.475], [0.228, y + 0.945, -1.334], 0.028, 0.051, "#bd955c");
}

function undercarriage(s: Site, y: number) {
  for (const [x, z, top] of [
    [-0.656, -0.218, 0.671],
    [0.656, -0.218, 0.671],
    [-0.289, -1.974, 0.807],
  ] as const) {
    s.box(x, z, 0.115, 0.106, y + 0.054, y + top, ebony);
    s.box(x, z, 0.171, 0.148, y + top - 0.127, y + top, "#342d30");
    s.column(x, z, 0.046, y + 0.01, y + 0.061, brass, false);
  }
  for (const side of [-1, 1]) {
    s.box(side * 0.126, -0.376, 0.047, 0.074, y + 0.085, y + 0.684, ebony);
  }
  s.box(0, -0.359, 0.311, 0.117, y + 0.065, y + 0.142, ebony);
  for (const x of [-0.084, 0, 0.084]) {
    s.box(x, -0.302, 0.039, 0.151, y + 0.069, y + 0.097, brass);
  }
}

// (x, z) is the center of the keyboard's front edge. The pianist faces -Z
// after the supplied yaw; the tail is 2.17 m back and the bench is .71 m forward.
export function grand(s: Site, x: number, z: number, y: number, yaw: number) {
  const previous = s.axes;
  s.at(frame(previous, x, z, yaw));
  s.block(0, -0.295, 1.55, 0.59, y, y + 1.056);
  s.block(-0.05, -0.765, 1.408, 0.35, y, y + 1.012);
  s.block(-0.231, -1.552, 1.024, 1.225, y, y + 1.012);
  casework(s, y);
  keyboard(s, y, 1.226, "grand");
  openLid(s, y);
  soundboard(s, y);
  undercarriage(s, y);
  s.c.box(0, y + 1.12, -0.374, 0.546, 0.311, 0.028, ebony, 0, 0, -0.17);
  score(s, y + 1.124, -0.342, true);
  bench(s, y, ebony, "#42393c");
  s.at(previous);
}
