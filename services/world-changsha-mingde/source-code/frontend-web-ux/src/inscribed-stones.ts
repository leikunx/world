import { forecourtStones, offset, type ForecourtStone } from "./fixtures";
import { shrub } from "./grove";
import type { Builder } from "./kit";
import { grain, label } from "./materials";
import { seeded } from "./site";

// The brushwork is a transcription. Do not generate seals or signatures.
// A pale texture multiplies the same stone tint used by the Sculta export.
function surface(stone: ForecourtStone, compact: boolean) {
  const tall = stone.id === "history-stone",
    pale = stone.id === "motto-stone";
  const w = compact ? 384 : 768,
    h = Math.round((w * stone.height) / stone.width);
  const random = seeded(Math.round(stone.width * 1467));
  const minerals = tall
    ? ["#60453d6b", "#fff7e8bc", "#a65a434b"]
    : ["#5e585730", "#fbfcfbb1", "#ac786830"];
  const mat = label(w, h, (ctx) => {
    ctx.fillStyle = "#f6f2ed";
    ctx.fillRect(0, 0, w, h);
    // Broad warm and cool mineral inclusions, then short weathering marks.
    for (let i = 0; i < 116; i++) {
      const x = w * random(),
        y = h * random(),
        r = w * (0.012 + random() * 0.123);
      const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
      stain.addColorStop(0, minerals[i % minerals.length]!);
      stain.addColorStop(1, "#fff0");
      ctx.fillStyle = stain;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < w * 3; i++) {
      const x = w * random(),
        y = h * random();
      ctx.strokeStyle = i % 3 ? "#55493925" : "#ffffffaa";
      ctx.lineWidth = 1 + random();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + random() * 3, y - random() * (pale ? 6 : 3));
      ctx.stroke();
    }
    grain(ctx, w, h, random, pale ? 49 : 34);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const ink = pale ? "#c72d2b" : tall ? "#bc3449" : "#393634";
    function glyph(ch: string, x: number, y: number, size: number) {
      const px = w * size;
      ctx.font = "600 " + px + "px STKaiti, Kaiti SC, KaiTi, STSong, serif";
      ctx.fillStyle = "#fffbebc7";
      ctx.fillText(ch, w * x, h * y + px * 0.023);
      ctx.fillStyle = "#521e1c";
      ctx.fillText(ch, w * x, h * y - px * 0.017);
      ctx.fillStyle = ink;
      ctx.fillText(ch, w * x, h * y);
    }
    if (tall) {
      [..."時務雖倒"].forEach((c, i) => glyph(c, 0.68, 0.245 + i * 0.152, 0.117));
      [..."而明德方興"].forEach((c, i) => glyph(c, 0.488, 0.252 + i * 0.119, 0.106));
    } else {
      [...(pale ? "堅苦真誠" : "止於至善")].forEach((c, i) =>
        glyph(
          c,
          (pale ? 0.759 : 0.743) - i * (pale ? 0.188 : 0.162),
          pale ? 0.499 : 0.587,
          pale ? 0.153 : 0.136,
        ),
      );
    }
  });
  mat.name = "stone";
  return mat;
}
function plants(b: Builder, stone: ForecourtStone) {
  const { frame, width, depth, bottom, id } = stone;
  const history = id === "history-stone";
  const front = depth / 2 + 0.31;
  const n = id === "motto-stone" ? 8 : 10;
  // 窗24 (7b6820c017ae) shows low green leaves in front of the two columns.
  const groundcover = history ? [0x789449, 0x637d37, 0x587437] : [0x6b402c, 0x773735, 0x773735];
  if (id !== "motto-stone") {
    const [x, z, yaw] = frame;
    b.add("coping", 0xc1b096, x, 0.025, z, width + 1.13, 0.13, 2.69, yaw, "stone");
    b.box(0x716044, x, 0.152, z, width + 0.94, 0.039, 2.49, yaw);
  }
  for (let i = 0; i <= n; i++) {
    const u = (i / n - 0.5) * (width + 0.7),
      [x, z] = offset(frame, u, front + 0.073 * Math.sin(i * 4));
    shrub(
      b,
      x,
      Math.max(bottom, 0.172),
      z,
      0.39,
      i % 2 ? 0.24 : 0.273,
      groundcover[i % groundcover.length]!,
    );
  }
  if (id === "motto-stone") return;
  for (const side of [-1, 1]) {
    const [x, z] = offset(frame, side * (width / 2 + 0.345), -0.18);
    shrub(b, x, bottom, z, 0.59, 0.67, history ? 0x496638 : 0x70883d);
    if (!history) continue;
    const [cx, cz] = offset(frame, side * (width / 2 - 0.01), 0.71);
    // Short rosettes at the base, visible either side of the two columns.
    for (let i = 0; i < (b.low ? 11 : 19); i++) {
      const a = i * 2.39,
        r = 0.15 + (i % 6) * 0.074;
      b.beam(
        "branch",
        i % 2 ? 0x365940 : 0x486946,
        [cx, bottom + 0.16, cz],
        [cx + Math.cos(a) * r, bottom + 0.98 - r, cz + Math.sin(a) * r],
        0.102,
        0.062,
      );
    }
  }
  if (!history) return;
  // The taller, dark foliage is behind the rock; the footpath and inscribed face stay clear.
  for (const [u, height] of [
    [-0.91, 1.74],
    [0, 2.16],
    [0.86, 1.94],
  ] as const) {
    const [x, z] = offset(frame, u, -1.02);
    shrub(b, x, 0.19, z, 0.55, height, 0x385631);
  }
}
export function inscribedStones(b: Builder) {
  for (const stone of forecourtStones) {
    const {
      frame: [x, z, yaw],
      bottom,
      width,
      height,
      depth,
      shape,
      tint,
    } = stone;
    const finish = typeof document === "undefined" ? "stone" : surface(stone, b.low);
    b.add(shape, tint, x, bottom, z, width, height, depth, yaw, finish);
    plants(b, stone);
  }
}
