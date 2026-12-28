import * as T from "three";
import { Builder, type Library, pi } from "./kit";
import { decal, inscription, paint } from "./materials";
import { southGate } from "./fixtures";
import { revisedGround } from "./edition";
import { lattice, link, motorWidth, ribs } from "./south-door";

const iron = 0x363939,
  steel = 0xc1c5c2,
  pale = 0xe5e1d4,
  trim = 0x777670;
const sides = [-1, 1] as const;

// Signs and raised tile runs observable in the southwest entrance photos.
// Use the permanent school slogan seen on the fascia between exam days.
function finish(b: Builder) {
  const message = decal(
    paint(768, 64, (g, w, h) => {
      g.fillStyle = "#200f16";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#fc5536";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = "bold 40px PingFang SC, sans-serif";
      for (const [i, letter] of [..."明德树人，五育融通"].entries())
        g.fillText(letter, w / 2 + (i - 4) * 48, h * 0.53);
      g.fillStyle = "#30081373";
      for (let j = 0; j < h; j += 4) g.fillRect(0, j, w, 1);
    }),
    false,
  );
  const signs = [..."明德中学"].map((letter) => inscription(letter, "#633529", "#ffedc1", 230));
  for (const side of sides) {
    const angle = side === 1 ? 0 : pi;
    b.box(0x382e2e, 0, 4.323, side * 0.915, 9.55, 0.742, 0.19);
    b.box(0xffffff, 0, 4.374, side * 1.018, 9.43, 0.634, 0.035, angle, message);
    for (const [i, mat] of signs.entries()) {
      const x = (i - 1.5) * 2.62;
      b.box(0xffffff, x * side, 7.655, side * 0.081, 0.96, 0.932, 0.037, angle, mat);
    }
  }
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 2.62;
    b.box(0x472e25, u, 7.622, 0, 1.03, 1, 0.134);
    for (const dir of sides) {
      b.box(iron, u + dir * 0.476, 6.87, 0, 0.053, 1.75, 0.058);
      b.beam("block", trim, [u + dir * 0.457, 6.91, -0.49], [u + dir * 0.457, 8.43, 0], 0.044);
    }
  }
  // Narrow, sloping front awning. Eight raised bands separate the tiled fields.
  b.box(0xd5c7b6, 0, 5.115, 1.314, 12.07, 0.28, 1.37);
  b.add("block", 0x55534f, 0, 5.82, 1.427, 12.1, 0.14, 1.688, 0, "plain", 0.72);
  for (let i = -4; i <= 4; i++)
    b.add("block", 0xd1c8b7, i * 1.498, 5.889, 1.48, 0.128, 0.16, 1.74, 0, "plain", 0.72);
  if (!b.low) {
    for (let j = -31; j <= 31; j++)
      b.add(
        "column",
        j % 2 === 0 ? 0x7d7a73 : 0x736e66,
        j * 0.19,
        5.95 - 1.72 / 2,
        1.48,
        0.125,
        1.72,
        0.125,
        0,
        "plain",
        pi / 2 + 0.72,
      );
  }
  const title = inscription("电动门", "#302e2e", "#fff1db", 200, "sans-serif"),
    on = inscription("开", "#218456", "#fff", 225, "sans-serif"),
    off = inscription("关", "#d74630", "#fff", 225, "sans-serif");
  for (const side of sides) {
    // Slightly projecting booth window and narrow service door to the left.
    b.box(iron, -9.55, 0.975, side * 0.897, 1.92, 2.68, 0.118);
    b.box(0x638087, -9.55, 1.09, side * 0.969, 1.72, 2.42, 0.093, 0, "glass");
    for (let i = -3; i <= 3; i++)
      b.box(steel, -9.55 + i * 0.221, 1.06, side * 1.034, 0.033, 2.54, 0.038);
    b.box(trim, -9.55, 1.93, side * 1.035, 1.88, 0.044, 0.035);
    b.box(0x735344, -7.135, 0.106, side * 0.896, 1.65, 3.11, 0.153);
    b.box(0x425b66, -7.135, 0.993, side * 0.996, 1.433, 2.05, 0.059, 0, "glass");
    b.box(steel, -6.558, 1.12, side * 1.039, 0.042, 0.641, 0.063);
    for (const dir of sides) {
      // Paired wall switches are usable from both the street and the campus.
      const x = dir * 5.37,
        angle = side === 1 ? 0 : pi;
      b.box(iron, x, 1.045, side * 0.916, 0.463, 0.71, 0.173);
      b.box(0xddd2b9, x, 1.076, side * 1.009, 0.403, 0.644, 0.044);
      b.box(iron, x, 1.59, side * 1.037, 0.336, 0.082, 0.035);
      b.box(0xffffff, x, 1.591, side * 1.057, 0.287, 0.081, 0.006, angle, title);
      for (const k of sides) {
        const y = 1.332 + k * 0.119;
        b.box(0xffffff, x, y - 0.051, side * 1.094, 0.102, 0.102, 0.005, angle, k > 0 ? on : off);
        b.add(
          "column",
          0x615b55,
          x,
          y - 0.021,
          side * 1.042,
          0.206,
          0.042,
          0.206,
          0,
          "plain",
          pi / 2,
        );
        b.add(
          "column",
          k > 0 ? 0x218456 : 0xd74630,
          x,
          y - 0.022,
          side * 1.069,
          0.159,
          0.044,
          0.159,
          0,
          "plain",
          pi / 2,
        );
      }
    }
  }
  for (const sign of sides) {
    b.box(0x686a66, 0, 0.092, sign * 0.186, 9.49, 0.015, 0.057);
    b.box(0x4d4f4f, sign * 4.69, 0.103, 0, 0.075, 1.82, 0.413);
  }
  // The short entrance row meets the road crossing at its gym-side end.
  for (let i = -3; i <= 3; i++)
    b.box(
      0xe4e2d6,
      i * 1.17,
      revisedGround ? 0.096 : 0.094,
      revisedGround ? 1.68 : 3.467,
      0.506,
      0.008,
      revisedGround ? 1.76 : 2.248,
    );
}

type Fitting = {
  dir: number;
  at: number;
  along: number;
  cross: number;
  rest: T.Matrix4;
};

export function grille(lib: Library, low: boolean) {
  const b = new Builder(lib, low);
  const fittings: Record<"block" | "column", Fitting[]> = { block: [], column: [] };
  const signals: number[] = [];
  for (const dir of sides) {
    // Each fitting keeps a fixed offset from the motor or from its upright.
    const add = (
      shape: "block" | "column",
      color: number,
      u: number,
      y: number,
      v: number,
      w: number,
      h: number,
      d: number,
      along = 0,
      cross = 0,
    ) => {
      b.add(
        shape,
        color,
        dir * u,
        y - h / 2,
        v,
        w,
        h,
        d,
        0,
        "plain",
        shape === "column" ? pi / 2 : 0,
      );
      fittings[shape].push({ dir, at: u, along, cross, rest: new T.Matrix4() });
    };
    const head = motorWidth * 0.5;
    add("block", iron, head, 1.103, 0, motorWidth, 1.739, 0.503);
    add("block", steel, head, 0.334, 0, motorWidth + 0.007, 0.181, 0.56);
    add("block", iron, head, 1.995, 0, motorWidth, 0.079, 0.546);
    for (const side of sides) {
      add("block", pale, head, 1.064, side * 0.257, 0.306, 1.014, 0.027);
      add("block", 0xc3904f, head, 1.583, side * 0.26, 0.306, 0.086, 0.034);
      for (const edge of sides)
        add("block", steel, head + 0.18 * edge, 1.127, 0.263 * side, 0.042, 1.623, 0.036);
      signals.push(fittings.block.length);
      add("block", 0x59be80, head, 1.811, 0.271 * side, 0.291, 0.045, 0.035);
      if (!low)
        for (let i = 0; i < 3; i++)
          add("block", iron, head, 0.685 + i * 0.055, 0.277 * side, 0.175, 0.013, 0.019);
      const axle = head + side * 0.123;
      add("column", 0x242526, axle, 0.186, 0, 0.178, 0.47, 0.178);
      for (const face of sides)
        add("column", steel, axle, 0.186, face * 0.244, 0.085, 0.023, 0.085);
    }
    for (let i = 0; i <= ribs; i++) {
      const at = i / ribs;
      for (const face of sides) {
        add("block", steel, motorWidth, 1.075, face * 0.186, 0.045, 1.606, 0.052, at);
        if (!low) add("block", 0x797c7a, motorWidth, 1.072, face * 0.217, 0.021, 1.545, 0.013, at);
      }
      add("block", pale, motorWidth, 1.89, 0, 0.067, 0.067, 0.434, at);
      add("block", trim, motorWidth, 0.295, 0, 0.067, 0.071, 0.443, at);
      if (i % 2 === 0) {
        add("column", iron, motorWidth, 0.195, 0, 0.186, 0.388, 0.186, at);
        if (!low)
          for (const face of sides)
            add("column", steel, motorWidth, 0.195, face * 0.203, 0.071, 0.029, 0.071, at);
      }
      if (i === ribs) break;
      const mid = (i + 0.5) / ribs;
      for (const height of [0.76, 1.374]) {
        for (const k of sides)
          add(
            "block",
            k < 0 ? 0xa7a6a2 : 0xe0dfdb,
            motorWidth,
            height,
            k * 0.041,
            0.056,
            link,
            0.047,
            mid,
            k,
          );
        add("column", 0x595950, motorWidth, height, 0, 0.079, 0.141, 0.079, mid);
      }
    }
  }
  const root = b.build("南门 · 双向伸缩铁帘");
  const batches = root.children.map((child) => {
    const mesh = child as T.InstancedMesh;
    const parts = fittings[mesh.geometry === lib.geometry.get("block") ? "block" : "column"];
    for (let i = 0; i < parts.length; i++) mesh.getMatrixAt(i, parts[i]!.rest);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 5.2);
    return { mesh, parts };
  });
  const m = new T.Matrix4(),
    signal = new T.Color();
  let last = -1;
  function pose(open: number) {
    if (open === last) return;
    const { gap, pitch, angle } = lattice(open);
    signal.setHex(open === 1 ? 0x67eb9b : open === 0 ? 0xef5341 : 0xffb545);
    for (const { mesh, parts } of batches) {
      for (let i = 0; i < parts.length; i++) {
        const { rest, along, dir, at, cross } = parts[i]!;
        m.copy(rest);
        if (cross) {
          const a = dir * cross * angle;
          m.elements[0] = Math.cos(a) * 0.056;
          m.elements[1] = Math.sin(a) * 0.056;
          m.elements[4] = -Math.sin(a) * link;
          m.elements[5] = Math.cos(a) * link;
        }
        m.elements[12] = dir * (gap + at + along * ribs * pitch);
        mesh.setMatrixAt(i, m);
      }
      if (parts === fittings.block) {
        for (const i of signals) mesh.setColorAt(i, signal);
        mesh.instanceColor!.needsUpdate = true;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    last = open;
  }
  pose(1);
  return { root, pose };
}

export function southAssembly(lib: Library, low: boolean) {
  const b = new Builder(lib, low);
  finish(b);
  const root = b.build("南门 · 灰瓦檐与四字校牌");
  const { root: leaves, pose } = grille(lib, low);
  root.add(leaves);
  root.position.set(southGate[0], 0, southGate[1]);
  root.rotation.y = southGate[2];
  return { root, pose };
}
