import type { Facade, Material } from "./kit";
import { decal, paint } from "./materials";
import { porchPlan, type facadePlan } from "./gallery-plan";
import { seeded } from "./site";

// Public-domain excerpts, set afresh in vertical columns. See not-code/hall-access.md.
// Stand in the doorway looking south. Read each tablet from right to left.
export const tablets = [
  {
    name: "校训",
    heading: "胡元倓与明德校训",
    lines: ["堅苦真誠", "堅苦　堅忍刻苦", "真誠　真實誠懇"],
    text: "胡元倓提出“坚苦真诚”。坚苦，意为坚忍刻苦。真诚，意为真实诚恳。",
    note: "明德学堂创办于 1903 年。四箴堂的名字取自校训里的这四个字。",
  },
  {
    name: "题跋",
    heading: "蔡元培题跋节选",
    lines: [
      "惟堅苦故對事忠",
      "惟真誠故待人恕",
      "忠恕違道不遠︙",
      "明德學校以",
      "堅苦真誠為校訓",
      "誠哉其知所本矣",
      "民國十七年",
      "三月十五日",
      "蔡元培",
    ],
    text: "惟坚苦故对事忠，惟真诚故待人恕，忠恕违道不远。……明德学校以坚苦真诚为校训，诚哉其知所本矣！",
    note: "1928 年，蔡元培为明德校训作跋。他用“忠”和“恕”解释校训。做事尽心，待人能设身处地。",
  },
  {
    name: "四箴",
    heading: "龙璋《坚苦真诚四箴》节选",
    lines: ["永堅貞而不更", "應因苦而回甜", "本真實以傳薪", "道一貫而無二"],
    text: "坚，永坚贞而不更。苦，应因苦而回甜。真，本真实以传薪。诚，道一贯而无二。",
    note: "四句分别对应“坚、苦、真、诚”。从右向左读，每一列都在解释一个字。",
  },
] as const;
type Tablet = (typeof tablets)[number];

function carved(t: Tablet, low: boolean): Material {
  const wide = t === tablets[1];
  const scale = low ? 0.75 : 1;
  const rnd = seeded(wide ? 1928 : 1903);
  return decal(
    paint((wide ? 1152 : 384) * scale, 480 * scale, (ctx, w, h) => {
      const step = w / t.lines.length;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      t.lines.forEach((_, i) => {
        const x = w - (i + 1) * step;
        ctx.fillStyle = ["#793e31", "#824536", "#733a2b", "#834633"][i % 4]!;
        ctx.fillRect(Math.floor(x), 0, Math.ceil(step) + 1, h);
        for (let j = 0; j < step; j++) {
          const a = x + rnd() * step;
          ctx.beginPath();
          ctx.moveTo(a, 0);
          ctx.bezierCurveTo(a + 4, h * 0.46, a - 4, h * 0.75, a + rnd() * 3, h);
          ctx.strokeStyle = rnd() > 0.5 ? "#2e120e23" : "#e6ac7419";
          ctx.stroke();
        }
        ctx.fillStyle = "#411e16";
        ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = "#f6be8244";
        ctx.fillRect(x + 2, 0, 1, h);
      });
      t.lines.forEach((line, i) => {
        const sign = wide && i >= t.lines.length - 3;
        const title = t === tablets[0] && i === 0;
        const start = h * (title ? 0.15 : sign && i === t.lines.length - 1 ? 0.46 : 0.125);
        const pitch = h * (title ? 0.224 : 0.124);
        const size = pitch * (sign ? 0.75 : 0.89);
        const x = w - (i + 0.5) * step;
        ctx.font = "600 " + size + "px STKaiti, 'Kaiti SC', KaiTi, STSong, serif";
        for (const [k, glyph] of [...line].entries()) {
          const y = start + k * pitch;
          ctx.fillStyle = "#421c14";
          ctx.fillText(glyph, x, y - 1.8 * scale);
          ctx.fillStyle = "#ebc986";
          ctx.fillText(glyph, x, y, step * 0.86);
        }
      });
      if (wide) {
        const v = step * 0.31;
        ctx.lineWidth = 3 * scale;
        ctx.strokeStyle = "#eb9976";
        ctx.strokeRect((step - v) / 2, 0.813 * h, v, v);
        ctx.font = "bold " + v * 0.86 + "px STSong, serif";
        ctx.fillStyle = "#eb9976";
        ctx.fillText("跋", step / 2, 0.813 * h + v / 2);
      }
    }),
  );
}

export function installTablets(
  f: Facade,
  hall: ReturnType<typeof facadePlan>,
  low: boolean,
  finish = carved,
) {
  // The rear lining starts 0.73 m from the back edge. The outermost lip is
  // inside the existing 1.02 m collision band, including on old saved walks.
  const wall = -hall.depth + 0.73;
  const y = porchPlan.floor + 0.96;
  // Fine joints in the pale stone lining continue behind the three plaques.
  for (const level of [0.72, 1.5, 2.28, 3.06])
    f("block", 0xcfc1ac, 0, porchPlan.floor + level, wall + 0.005, 7.46, 0.012, 0.011);
  f("block", 0x765346, 0, porchPlan.floor, wall + 0.026, 7.46, 0.16, 0.052);
  for (const [i, t] of tablets.entries()) {
    const u = (i - 1) * 2.82;
    const w = i === 1 ? 3.96 : 1.32;
    const h = 1.65;
    f("block", 0x573326, u, y - 0.034, wall + 0.037, w + 0.062, h + 0.068, 0.074);
    f("block", 0xffffff, u, y, wall + 0.079, w, h, 0.013, finish(t, low));
    for (const sign of [-1, 1]) {
      f(
        "block",
        0x824733,
        u,
        y + h / 2 + sign * (h / 2 + 0.017) - 0.014,
        wall + 0.085,
        w + 0.064,
        0.028,
        0.029,
      );
    }
  }
  return (x: number, z: number) =>
    Math.abs(x - hall.x) <= 5.1 &&
    z >= hall.z - hall.depth / 2 + porchPlan.recess + 0.5 &&
    z <= hall.z + hall.depth / 2 - 1;
}

export { furnishShuren } from "./shuren-interior";
