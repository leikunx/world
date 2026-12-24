import { decal, paint } from "./materials";

const brush = '"Kaiti SC", STKaiti, KaiTi, STSong, "Songti SC", serif';

// Paint in reading order. Columns run from right to left, and characters
// from the top down. The complete canvas, including its margins, is opaque.
export function verticalPanel(columns: string[], bg: string, ink: string, wide = false) {
  const w = wide ? 448 : 96 * columns.length;
  const h = wide ? 384 : 96 * Math.max(...columns.map((c) => c.length)) + 64;
  return decal(
    paint(w, h, (ctx) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      const stride = wide ? Math.min(84, w / (columns.length + 1)) : 96;
      ctx.strokeStyle = wide ? "#816c4b9a" : "#c09e6b";
      ctx.lineWidth = wide ? 3 : 2;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      if (wide) {
        ctx.strokeRect(12, 12, w - 24, h - 24);
        ctx.fillStyle = "#963c30";
        ctx.fillRect(w * 0.21, h * 0.74, 26, 26);
        ctx.fillStyle = "#d2b378";
        ctx.font = "bold 19px " + brush;
        ctx.textAlign = "center";
        ctx.fillText("德", w * 0.21 + 13, h * 0.74 + 20);
      }
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "#281910bd";
      ctx.shadowBlur = 2.3;
      ctx.shadowOffsetY = 2;
      for (const [j, line] of columns.entries()) {
        const x = w / 2 + ((columns.length - 1) / 2 - j) * stride;
        const step = (h - (wide ? 60 : 64)) / line.length;
        ctx.font = "bold " + Math.floor(Math.min(step, stride) * 0.91) + "px " + brush;
        ctx.fillStyle = ink;
        for (const [i, letter] of [...line].entries())
          ctx.fillText(letter, x, (wide ? 30 : 32) + (i + 0.5) * step);
      }
    }),
  );
}
