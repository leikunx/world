import { drawPlan } from "./plan";
import { type Builder, facade } from "./kit";
import { decal, paint } from "./materials";
import type { School } from "./school-plan";

// A game directory on the wall opposite the vault. The photograph does
// not establish what is mounted here. The map and arrows use our walk.
export function directory(b: Builder, p: School) {
  const section = p.sections.at(-1)!;
  const z = (p.front + p.back) / 2;
  const f = facade(b, section.a + 0.106, z, Math.PI / 2);
  const panel = decal(
    paint(1250, 512, (ctx, w, h) => {
      const ink = "#285449",
        cream = "#fffaeb";
      ctx.fillStyle = cream;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = ink;
      ctx.fillRect(0, 0, w, 102);
      ctx.fillStyle = "#d7b476";
      ctx.fillRect(0, 99, w, 7);
      ctx.fillStyle = cream;
      ctx.textBaseline = "middle";
      ctx.font = "bold 56px STSong, Songti SC, serif";
      ctx.fillText("长沙市明德中学", 42, 53);
      ctx.font = "34px PingFang SC, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("乐诚堂　/　校园漫游示意", w - 37, 52);
      const offset = (w - 384) / 2;
      ctx.save();
      ctx.translate(offset, 116);
      drawPlan(ctx, 0.96);
      ctx.beginPath();
      ctx.arc(260 * 0.96, 166 * 0.96, 11, 0, Math.PI * 2);
      ctx.fillStyle = "#c84235";
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
      for (const sign of [-1, 1]) {
        const left = sign < 0;
        ctx.textAlign = left ? "left" : "right";
        const x = left ? 44 : w - 44;
        ctx.fillStyle = ink;
        ctx.font = "bold 48px PingFang SC, sans-serif";
        ctx.fillText(left ? "←　南院" : "北院　→", x, 186);
        ctx.fillStyle = "#a78145";
        ctx.fillRect(left ? 43 : w - 393, 246, 350, 3);
        ctx.fillStyle = "#58483e";
        ctx.font = "40px PingFang SC, sans-serif";
        (left ? ["弼时艺术馆", "四箴堂", "膳食堂"] : ["教学内院", "图书馆", "风雨长廊"]).forEach(
          (name, i) => ctx.fillText(name, x, 303 + 73 * i),
        );
      }
    }),
  );
  f("block", 0x604734, 0, 0.691, 0.073, 4.78, 2.04, 0.153, "lacquer");
  f("block", 0xd2b277, 0, 0.749, 0.16, 4.65, 1.921, 0.027);
  f("block", 0xffffff, 0, 0.774, 0.19, 4.586, 1.877, 0.043, panel);
  f("block", 0xd0e1de, 0, 0.788, 0.229, 4.55, 1.85, 0.007, "clear");
  f("block", 0x845439, 0, 2.693, 0.147, 4.866, 0.091, 0.291);
  for (const sign of [-1, 1]) {
    f("block", 0x776455, sign * 1.49, 2.741, 0.195, 0.118, 0.071, 0.251);
    f("block", 0xf9eac6, sign * 1.49, 2.705, 0.32, 0.371, 0.082, 0.077, "lantern");
  }
}
