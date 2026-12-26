import { label } from "./materials";
import { courtFace, shutterDepth } from "./gym-court-plan";
import { laterBend } from "./edition";
import { northGymConcrete } from "./gym-north-wing";
import { gym as g, gymDoors, gymShell, gymTreads, summit, threshold, upperStart } from "./gym-plan";
import { facade, type Builder, type Material } from "./kit";

// The path meets the low granite cheek walls before the upper flight splits
// into three approaches. Every coping follows the pitch of its own flight.
function stair(b: Builder) {
  const finish = laterBend ? "plain" : "stone";
  const coping = laterBend ? northGymConcrete : 0xd0c5ae;
  const cheek = laterBend ? northGymConcrete : 0xada799;
  const divider = laterBend ? northGymConcrete : 0xaba69a;
  const cap = (x: number, width: number, z: number, end: number, a: number, h: number) =>
    b.beam("block", coping, [x, a, z], [x, h, end], width, 0.18, finish);
  const mid = g.base + g.rise * g.perFlight;
  const lowerEnd = upperStart - g.landing;
  // A vertical backing block meets the sloped coping at its midpoint.
  const approach = (z: number) =>
    g.base + g.rise + (mid - g.base - g.rise) * Math.min(1, (z - g.start) / (lowerEnd - g.start));
  const upper = (z: number) =>
    mid + (threshold - mid) * Math.min(1, (z - upperStart) / (summit - upperStart));
  for (const sign of [-1, 1]) {
    const x = g.x + sign * (g.half + g.cheek / 2),
      bed = g.x + sign * g.bed;
    cap(x, g.cheek + 0.06, g.start, lowerEnd, approach(g.start) + 0.43, mid + 0.43);
    cap(x, g.cheek + 0.06, lowerEnd, upperStart, mid + 0.43, mid + 0.43);
    cap(x, g.cheek + 0.06, upperStart, summit, mid + 0.43, threshold + 0.43);
    cap(x, g.cheek + 0.06, summit, g.door, threshold + 0.43, threshold + 0.43);
    for (const t of gymTreads) {
      const z = (t.from + t.to) / 2;
      const y = z < upperStart ? approach(z) : upper(z);
      b.box(cheek, x, 0, z, g.cheek, y + 0.43, t.to - t.from, 0, finish);
      if (t.from < upperStart || t.from >= summit) continue;
      b.box(divider, bed, t.top, z, g.bedWidth, y + 0.47 - t.top, t.to - t.from, 0, finish);
    }
    if (laterBend) {
      // A single coping covers the divider without overlapping visible faces.
      cap(bed, g.bedWidth + 0.032, upperStart, summit, mid + 0.47, threshold + 0.47);
      continue;
    }
    for (const edge of [-1, 1])
      cap(
        bed + edge * (g.bedWidth / 2 - 0.074),
        0.18,
        upperStart,
        summit,
        mid + 0.47,
        threshold + 0.47,
      );
    const n = b.low ? 4 : 7;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        z = upperStart + t * (summit - upperStart);
      const y = upper(z) + 0.27;
      for (let j = -1; j <= 1; j++) {
        b.add(
          "curl",
          [0x668332, 0x758f35, 0x7f983c][(i + j + 1) % 3]!,
          bed + j * 0.64,
          y,
          z + j * 0.04,
          1.04,
          0.55 + Math.sin(i * 1.7 + j) * 0.024,
          5.8 / n,
          (i + j) * 0.047,
        );
      }
    }
  }
  // Rely on the tread edges for the current approach to avoid extra horizontal bands.
  if (laterBend) return;
  for (const t of gymTreads) {
    b.box(0xc3b89f, g.x, t.top - 0.048, t.from - 0.012, 2 * g.half, 0.04, 0.024);
    if (!b.low) b.box(0x8e8476, g.x, t.top - 0.068, t.from - 0.005, 2 * g.half, 0.014, 0.01);
  }
}

function originalSurround(b: Builder) {
  const red = 0xe96950;
  const pitch = g.span / 28;
  // Recessed joints between the three horizontal courses and the two returns.
  for (let i = 0; i < 28; i++) {
    const x = g.x - g.span / 2 + (i + 0.5) * pitch;
    const d = (g.height - g.lintel) / 3;
    for (let j = 0; j < 3; j++)
      b.box(
        (i + j) % 4 === 0 ? 0xe7644b : red,
        x,
        g.lintel + j * d + 0.012,
        g.frame - 0.036,
        pitch - 0.021,
        d - 0.024,
        0.072,
      );
  }
  for (const dir of [-1, 1]) {
    const w = (g.span - g.glass) / 2;
    const x = g.x + (dir * (g.glass + w)) / 2;
    for (let i = 0; i < 12; i++) {
      const h = g.lintel / 12;
      for (const j of [-1, 1])
        b.box(
          0xd4523d,
          x + (j * w) / 4,
          i * h + 0.012,
          g.frame - 0.034,
          w / 2 - 0.021,
          h - 0.024,
          0.068,
        );
    }
  }
  b.box(
    0x75899a,
    g.x,
    g.height,
    g.back - (g.back - g.frame - 0.3) / 2,
    g.span - 0.22,
    0.12,
    g.back - g.frame - 0.3,
    0,
    "roof",
  );
}

function surround(b: Builder) {
  if (!laterBend) originalSurround(b);
  for (const dir of [-1, 1]) {
    // Low curb outside each end of the stair flight.
    const side = g.glass / 2 - g.half - g.cheek;
    b.box(
      laterBend ? northGymConcrete : 0xaba396,
      g.x + dir * (g.glass / 2 - side / 2),
      0,
      (g.frame + g.door) / 2,
      side,
      threshold,
      g.door - g.frame,
      0,
      laterBend ? "plain" : "stone",
    );
  }
  b.box(
    laterBend ? 0x727574 : 0x913528,
    g.x,
    g.lintel - 0.055,
    (g.frame + g.door) / 2,
    g.glass,
    0.055,
    g.door - g.frame,
  );
}

function lobby(b: Builder) {
  const dark = 0x374246,
    bronze = 0x6d3a31,
    glass = 0x94b4b6;
  const pitch = g.glass / 16,
    level = threshold + 2.68;
  const x = (i: number) => g.x + i * pitch;
  // Keep the axial bay open all the way through the glazing and mezzanine.
  b.box(0x927a68, g.x, g.shade + 0.12, (g.door + g.back) / 2, g.glass, 0.29, g.back - g.door);
  for (const i of [-6, -3, 0, 3, 6]) {
    const u = x(i);
    if (i !== 0) b.box(0x233338, u, threshold, g.back - 0.38, 3.15, 2.45, 0.12);
    b.box(0x363c43, x(i), g.shade + 0.41, g.back - 0.39, 3.24, 2.52, 0.14);
    if (i !== 0) b.box(0xc3beb0, u, threshold, g.door + 2.58, 0.38, g.lintel - threshold, 0.55);
    if (b.low) continue;
    if (i !== 0) b.box(0x716859, u, threshold, g.door + 2.58, 0.44, 0.26, 0.61);
    if (i !== 0) b.box(0x998774, u, threshold + 2.45, g.back - 0.437, 3.31, 0.135, 0.16);
    if (i !== 0)
      for (const side of [-1, 0, 1])
        b.box(0x97836c, u + side * 1.576, threshold, g.back - 0.458, 0.075, 2.45, 0.134);
    for (const side of [-1, 1]) {
      if (i !== 0)
        b.box(0xae9b7b, u + side * 0.125, threshold + 0.62, g.back - 0.52, 0.04, 1, 0.04);
      b.box(0x9b9287, u + side * 1.44, g.shade + 0.052, g.door + 3.8, 0.38, 0.068, 1.5);
      b.box(
        0xfff5d6,
        u + side * 1.44,
        g.shade + 0.031,
        g.door + 3.8,
        0.31,
        0.021,
        1.43,
        0,
        "lantern",
      );
    }
  }
  for (const [u, half] of gymDoors) {
    for (const sign of [-1, 1]) {
      const at = g.x + u + sign * (half - 0.045);
      b.box(bronze, at, threshold, g.door + 0.415, 0.115, 2.52, 0.91);
      b.box(glass, at, threshold + 0.16, g.door + 0.41, 0.126, 2.22, 0.75, 0, "clear");
      b.box(0xcbb48d, at - sign * 0.095, threshold + 0.69, g.door + 0.75, 0.058, 0.84, 0.058);
    }
  }
  for (let i = -8; i <= 8; i++) {
    const w = i % 4 === 0 ? 0.115 : 0.073;
    const base = i === 0 ? level : threshold;
    b.box(dark, x(i), base, g.door, w, g.lintel - base, 0.15);
    if (!b.low) b.box(0x929b99, x(i), base, g.door - 0.086, w * 0.68, g.lintel - base, 0.022);
    if (i === 8) continue;
    const u = x(i + 0.5),
      side = Math.abs(i + 0.5);
    const door = side < 2 || (side > 3 && side < 6);
    b.box(0x9dbbc0, u, level, g.door + 0.035, pitch - 0.05, g.shade - level, 0.057, 0, "clear");
    b.box(
      0x82979d,
      u,
      g.shade + 0.39,
      g.door + 0.032,
      pitch - 0.05,
      g.lintel - g.shade - 0.39,
      0.06,
      0,
      "glass",
    );
    if (!door) {
      b.box(
        glass,
        u,
        threshold,
        g.door + 0.033,
        pitch - 0.05,
        level - threshold,
        0.055,
        0,
        "clear",
      );
      continue;
    }
    b.box(bronze, u, level - 0.16, g.door - 0.04, pitch, 0.16, 0.19);
    if (side === 0.5 || side === 4.5) continue;
    b.box(bronze, u, threshold, g.door - 0.04, 0.09, 2.52, 0.174);
    for (const dir of [-1, 1]) {
      const v = u + (dir * pitch) / 4;
      b.box(bronze, u + dir * (pitch / 2 - 0.08), threshold, g.door - 0.046, 0.092, 2.52, 0.188);
      b.box(bronze, v, threshold, g.door - 0.04, pitch / 2 - 0.08, 0.19, 0.142);
      b.box(
        glass,
        v - dir * 0.04,
        threshold + 0.19,
        g.door - 0.012,
        pitch / 2 - 0.135,
        2.33,
        0.052,
        0,
        "clear",
      );
      if (!b.low) {
        const handle = u + dir * 0.134;
        b.add("column", 0xbca986, handle, threshold + 0.62, g.door - 0.181, 0.039, 1.05, 0.039);
        for (const dy of [0.78, 1.51])
          b.box(0xad9677, handle, threshold + dy, g.door - 0.102, 0.035, 0.033, 0.163);
      }
    }
  }
  for (const y of [level, g.shade + 0.3, g.lintel - 0.15])
    b.box(dark, g.x, y, g.door - 0.049, g.glass, 0.102, 0.099);
}

function awning(b: Builder, letter: (text: string) => Material) {
  const pitch = g.overhang / 20;
  const top = g.shade + g.fascia;
  const z = (g.canopy + g.door) / 2;
  b.box(0x6a6b6a, g.x, g.shade - 0.055, z, g.overhang, 0.055, g.door - g.canopy);
  if (!b.low)
    for (const row of [-1, 0, 1])
      b.box(0x313637, g.x, g.shade - 0.07, z + row * 0.905, g.overhang, 0.015, 0.016);
  for (let i = 0; i < 20; i++) {
    const x = g.x + (i - 9.5) * pitch;
    if (!laterBend) b.box(0xd2c7b7, x, g.shade, g.canopy - 0.031, pitch - 0.018, g.fascia, 0.062);
    if (!b.low && i > 0)
      b.box(0x313637, x - pitch / 2, g.shade - 0.069, z, 0.016, 0.014, g.door - g.canopy);
    if (i % 2 === 0) continue;
    for (const row of [-1, 1]) {
      b.add("column", 0x383c39, x, g.shade - 0.086, z + row * 0.55, 0.215, 0.031, 0.215);
      b.add(
        "column",
        0xf1e8cc,
        x,
        g.shade - 0.103,
        z + row * 0.55,
        0.145,
        0.022,
        0.145,
        0,
        "lantern",
      );
    }
  }
  if (laterBend) return;
  for (const dir of [-1, 1])
    for (const i of [1, 3, 5])
      b.beam(
        "column",
        0xacb2b2,
        [g.x + dir * i * 1.8, top, g.canopy + 0.38],
        [g.x + dir * i * 1.8, g.lintel - 1.06, g.door],
        0.072,
      );
  const f = facade(b, g.x, g.canopy, Math.PI);
  for (const [i, t] of [..."怀求体育馆"].entries()) {
    const x = (i - 2) * 3.6;
    f("block", 0x705549, x, top, -0.26, 1.28, 1.4, 0.16);
    f("block", 0xffffff, x, top + 0.045, -0.148, 1.2, 1.31, 0.064, letter(t));
  }
}

function valueWall(b: Builder, face: number) {
  // 晚26 shows the individual raised dark characters between the end bays.
  // The hidden part of the familiar three rows is inferred, not traced.
  if (typeof document === "undefined") return;
  const letters = label(b.low ? 512 : 1024, b.low ? 144 : 288, (p, w, h) => {
    p.font = "bold " + h * 0.214 + "px PingFang SC,SimHei,sans-serif";
    p.textBaseline = "middle";
    p.textAlign = "center";
    for (const [j, line] of [
      "富强民主文明和谐",
      "自由平等公正法治",
      "爱国敬业诚信友善",
    ].entries()) {
      [...line].forEach((c, i) => {
        const x = w * (0.045 + Math.floor(i / 2) * 0.26 + (i % 2) * 0.099),
          y = (h * (j + 0.5)) / 3;
        p.fillStyle = "#452d2a";
        p.fillText(c, x + 0.002 * w, y + h * 0.016);
        p.fillStyle = "#532f36";
        p.fillText(c, x, y);
      });
    }
  });
  letters.alphaTest = 0.42;
  b.box(0xffffff, g.x, 5.69, face - 0.046, 15.2, 5.36, 0.055, Math.PI, letters);
}

export function gymEntry(b: Builder, letter: (text: string) => Material) {
  gymShell(b);
  if (laterBend) valueWall(b, courtFace - shutterDepth / 2);
  stair(b);
  surround(b);
  lobby(b);
  awning(b, letter);
}
