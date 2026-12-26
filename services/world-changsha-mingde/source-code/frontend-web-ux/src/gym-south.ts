import { southShell } from "./gym-south-shell";
import type { Builder, Material } from "./kit";
import {
  southCanopyBraces,
  southCanopyBraceWidth,
  southCanopySign,
  southCanopySigns,
  southGym as g,
  southTreads,
} from "./gym-south-plan";

const bronze = 0x533e36;
const x = g.x;
const lf = g.front;
const level = g.threshold;
const door = g.door;

export function gymSouth(b: Builder, letter: (text: string) => Material) {
  southShell(b);
  const w = g.width / 2 - g.outer;
  const h = g.height;
  for (const s of [-1, 1]) {
    const u = x + s * (g.outer + w / 2);
    for (const y of [1.08, 5.24, 9.04]) {
      for (let i = -4; i <= 4; i++)
        b.box(0x897b70, u + (i * (w - 2.93)) / 8, y, lf + 0.134, 0.084, 2.21, 0.092);
    }
  }
  const columns = 24;
  const rows = 3;
  const width = (2 * g.outer) / columns;
  const dy = (h - g.lintel) / rows;
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++)
      b.box(
        (i + j) % 4 ? 0xe56449 : 0xe1684a,
        x - g.outer + (i + 0.5) * width,
        g.lintel + j * dy + 0.009,
        lf + 0.068,
        width - 0.016,
        dy - 0.018,
        0.136,
      );
  for (const t of southTreads) {
    b.box(0x9c8c72, x, t.top - 0.034, t.high + 0.003, 2 * g.half, 0.019, 0.018);
  }
  const pitch = g.clear / 8;
  for (let j = -8; j <= 8; j++) {
    b.box(0x757572, x + j * pitch, level, door + 0.165, 0.117, g.lintel - level, 0.133);
    if (j === 8) continue;
    const u = x + (j + 0.5) * pitch;
    if (Math.abs(u - x) > g.half) continue;
    for (const side of [-1, 1]) {
      const z = door + 0.215,
        leaf = u + side * pitch * 0.25;
      b.box(bronze, leaf, level, z, pitch * 0.5, 0.15, 0.094);
      b.box(bronze, leaf, level + 2.56, z, pitch * 0.5, 0.14, 0.094);
      b.box(bronze, u + side * 0.042, level + 0.15, z, 0.084, 2.41, 0.094);
      if (!b.low) b.box(0xb29870, u + side * 0.147, level + 0.79, z + 0.085, 0.053, 0.76, 0.057);
    }
  }
  for (const y of [level + 2.7, g.shade + 0.5, g.lintel - 0.11])
    b.box(0x726d63, x, y, door + 0.17, 2 * g.clear, 0.114, 0.133);
  for (let i = -9; i <= 9; i++) {
    const u = x + i * 1.15;
    b.box(0x847863, u, g.shade, g.canopy + 0.007, 0.018, g.fascia, 0.018);
    if (!b.low && i % 2 === 0)
      b.add(
        "column",
        0xfff3dc,
        u,
        g.shade - 0.034,
        g.canopy - 1.24,
        0.132,
        0.034,
        0.132,
        0,
        "lantern",
      );
  }
  for (const { from, to } of southCanopyBraces)
    b.beam("column", 0xadb1a6, from, to, southCanopyBraceWidth);
  for (const side of [-1, 1]) {
    const u = x + side * (g.half + 0.18);
    b.beam("block", 0xc8bda3, [u, 0.64, lf], [u, level + 0.38, g.landing], 0.36, 0.16, "stone");
  }
  const { plate, face } = southCanopySign;
  for (const { x, text } of southCanopySigns) {
    b.box(bronze, x, plate.bottom, plate.z, plate.width, plate.height, plate.depth);
    b.box(0xffffff, x, face.bottom, face.z, face.width, face.height, face.depth, 0, letter(text));
  }
}
