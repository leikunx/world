import type { Facade } from "./kit";
import { label } from "./materials";

// East elevation, read from Shuxiang Road. Each outline is drawn in a
// 100-unit square using the corners of its own plaque in 53953549acdf.
// The gate-plaque-r close-up and d38cad31b2a7 video frame confirm the
// shape of the brush gaps where sunlight softens the edges in the front photo.
// 明 uses the detail in 53953549acdf, cross-checked in d1fe5bad93f7
// and the 41.5 s frame in 2d9b97dd19df.
export const schoolTablets = [
  {
    glyph: "明",
    x: -3.13,
    ink: [
      // The lower 日 turns inward, leaving a narrow split between the two tips.
      "M19 34 C22 34 24 36 23 40 C22 49 22 56 23 62 C23 65 23 71 24 73 Q21 75 18 73 C17 70 17 62 16 58 C15 53 14 46 14 41 C14 37 16 34 19 34Z",
      "M25 34 C28 30 28 27 31 29 C37 32 39 42 39 48 C39 55 37 62 36 66 Q35 69 34 68 Q33 66 32 65 L33 61 C33 55 34 51 34 45 C34 40 32 35 30 34 Q28 33 25 36Z",
      "M22 49 C24 48 25 46 27 46 C30 46 30 49 29 52 C28 56 26 59 28 61 C29 63 31 60 34 59 L34 64 Q31 66 30 66 C31 69 32 71 30 74 Q28 76 26 73 C26 71 25 63 24 60 C23 58 23 54 25 52 L22 53Z",
      "M40 42 C43 39 47 32 50 33 C56 34 57 42 56 48 C56 56 53 66 52 72 Q51 75 50 76 C50 67 52 57 52 51 C52 44 52 39 48 37 C46 37 44 40 40 42Z",
      // The outer 月 stroke turns back to the left at the foot of the plaque.
      // In 53953549acdf and bfbac7c8c3ef, the pointed return leaves a wedge of red-brown background.
      "M54 18 C59 14 72 11 75 14 C77 17 73 24 72 28 C69 40 69 51 74 62 C77 70 82 78 84 82 C85 86 85 89 82 90 C78 90 71 86 64 81 Q66 81 71 82 C74 83 77 83 79 83 Q77 81 76 79 C74 76 73 71 71 66 C68 57 67 52 66 44 C66 34 68 22 71 17 C66 17 62 19 57 20 Q54 20 54 18Z",
      "M57 36 C60 35 64 38 68 36 L69 40 C66 41 63 43 63 47 C63 50 64 53 67 54 L70 56 L71 61 C66 61 62 57 60 53 C59 49 60 44 60 41 Q57 40 57 36Z",
    ],
  },
  {
    glyph: "德",
    x: -1.47,
    ink: [
      "M22 26 C22 23 28 19 35 17 Q41 15 39 20 C35 24 27 29 23 28Z",
      "M29 39 C32 38 31 44 28 47 C24 53 18 59 12 62 C14 56 20 50 24 45 Q27 40 29 39Z",
      "M20 64 C22 63 23 67 23 71 C24 76 25 81 26 85 C22 85 20 80 19 75 Q17 68 20 64Z",
      "M40 31 C44 24 55 15 67 14 C76 12 80 15 76 19 Q74 20 71 17 C57 16 48 25 40 31Z",
      // The top tip ends just above the rising bar in the three plaque photos.
      "M56 15 Q60 10 61 14 C62 20 57 28 54 34 L48 35 Q54 24 56 15Z",
      "M39 58 C36 57 35 53 36 48 C38 41 46 34 54 30 C62 26 71 25 75 28 C80 33 75 42 69 47 C65 51 55 53 47 51 Q44 50 47 47 C52 45 60 47 64 46 C70 44 73 36 71 32 C67 28 55 32 46 39 C41 44 39 51 41 56 Q42 59 39 58Z",
      "M46 40 C47 37 51 36 54 37 Q58 35 62 35 Q68 35 64 39 C60 41 52 41 48 44 Q46 44 46 40Z",
      "M49 58 C53 55 61 54 67 54 Q72 54 68 57 C64 61 58 60 55 59 Q51 61 49 59Z",
      "M59 67 C62 65 66 66 69 64 Q72 64 70 69 C68 73 63 75 59 72 Q57 70 59 67Z",
      "M39 71 C41 71 41 77 42 80 C43 83 46 86 44 87 C41 85 38 80 38 76 Q37 72 39 71Z",
      "M55 75 C57 79 60 84 67 85 C75 87 80 84 81 79 Q83 77 83 81 C82 87 74 90 66 88 C60 87 54 83 53 78 Q53 76 55 75Z",
      "M78 57 Q81 57 85 60 C91 64 87 69 83 66 Q78 64 78 57Z",
    ],
  },
  {
    glyph: "中",
    x: 0.2,
    ink: [
      "M52 18 C54 14 59 14 60 18 C60 24 61 29 63 38 C65 50 60 65 60 76 C60 81 58 85 59 88 Q61 90 58 91 L54 90 C52 89 54 87 54 84 C56 78 54 71 55 64 C55 52 54 40 52 31 C52 25 49 22 52 18Z",
      "M25 46 C24 51 23 56 28 59 C33 64 40 58 47 54 C54 51 60 51 67 51 C71 50 73 48 72 45 C72 41 68 39 64 40 C54 41 45 45 39 50 L34 55 C35 49 41 44 48 40 C56 35 66 32 73 36 C80 41 80 51 75 55 C70 58 63 56 57 58 C49 60 44 62 39 64 C31 68 25 65 22 61 C21 56 20 49 25 46Z",
    ],
  },
  {
    glyph: "学",
    x: 1.87,
    ink: [
      "M30 19 Q32 16 34 21 C37 24 37 29 35 31 Q32 28 30 19Z",
      // The center and right dots sit lower above the cap in the reference views.
      "M42 12 Q45 10 49 14 Q53 18 50 21 Q46 20 42 12Z",
      "M64 8 C70 10 73 18 66 22 Q60 26 53 26 C54 23 60 22 63 18 Q66 13 64 8Z",
      "M33 30 C36 27 37 31 34 39 C31 47 24 52 23 56 C22 60 27 61 30 57 C34 53 38 50 41 48 Q45 46 42 51 C37 57 30 62 26 64 C23 65 19 61 18 58 C16 54 23 47 28 40 Q33 34 33 30Z",
      // The lower crest keeps the gap under the right dot and the downturned tip.
      "M41 43 C50 37 63 34 74 34 C82 33 86 36 84 42 C83 46 80 49 75 48 C77 44 82 40 77 38 C73 36 67 37 62 37 C53 39 48 41 41 43Z",
      "M35 65 C38 61 42 59 47 55 C52 50 59 46 62 47 C67 49 63 55 60 61 C57 66 59 69 64 70 C70 72 76 71 77 74 Q79 77 75 79 C71 79 65 78 61 79 C65 87 62 92 52 93 C43 93 39 89 40 82 C40 77 46 73 54 72 C53 67 53 63 55 57 Q57 54 54 56 C47 61 40 67 35 66Z M49 78 C44 79 43 85 45 87 Q49 90 54 86 Q57 83 56 79 Q53 77 49 78Z",
    ],
  },
] as const;

const gilt = "#ffdf91";
// The rectified 53953549acdf view shows the first pale strip slightly
// narrower than the following two.
const tabletWidth = 0.88;
export function eastName(f: Facade) {
  const halfWidth = tabletWidth / 2;
  for (const { x, ink } of schoolTablets) {
    f("block", 0x42272a, x, 6.421, 2.529, tabletWidth, 0.947, 0.099);
    f(
      "block",
      0xffffff,
      x,
      6.431,
      2.633,
      tabletWidth - 0.016,
      0.927,
      0.026,
      label(256, 256, (ctx) => {
        ctx.fillStyle = "#4b2c32";
        ctx.fillRect(0, 0, 256, 256);
        ctx.scale(2.56, 2.56);
        ctx.shadowColor = "#1b0c0ad9";
        ctx.shadowOffsetY = 3;
        ctx.shadowBlur = 3;
        ctx.fillStyle = gilt;
        for (const stroke of ink) ctx.fill(new Path2D(stroke), "evenodd");
      }),
    );
    for (const s of [-1, 1]) {
      f("block", 0x39242b, x + s * (halfWidth - 0.0035), 6.42, 2.605, 0.018, 0.948, 0.086);
      f("block", 0x473137, x, 6.883 + s * 0.466, 2.606, tabletWidth - 0.006, 0.018, 0.086);
      for (const y of [6.58, 6.89, 7.2])
        f("block", 0x4a3431, x + s * (halfWidth + 0.0125), y, 2.565, 0.046, 0.041, 0.066);
    }
  }
  // School charter, article 59, confirms 沈鹏. The d1fe front photo and
  // 光26 at 41.5 s show a pale square below the signature.
  f(
    "block",
    0xffffff,
    3.23,
    6.431,
    2.582,
    0.46,
    0.927,
    0.122,
    label(128, 256, (ctx, w, h) => {
      ctx.fillStyle = "#492932";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = gilt;
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.font = "66px STKaiti, Kaiti SC, KaiTi, serif";
      ctx.fillText("沈", w / 2, 60);
      ctx.fillText("鹏", w / 2, 136);
      ctx.fillStyle = "#eadfd8";
      ctx.fillRect(45, 192, 38, 38);
    }),
  );
}

export function streetDisplay(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.font = "bold 40px sans-serif";
  for (const [i, ch] of [..."社会主义核心价值观："].entries())
    ctx.fillText(ch, w / 2 + (i - 4.5) * 65, h * 0.266);
  for (const [i, word] of ["富强", "民主", "文明", "和谐"].entries())
    for (const [j, ch] of [...word].entries())
      ctx.fillText(ch, w / 2 + (i - 1.5) * 246 + (j - 0.5) * 64, h * 0.755);
}

// 光26 identifies both pairs facing the street. 廊23 53953549acdf confirms
// the opening characters of the darker rear plaques above the folded gates.
// The lower text falls behind the gate leaves or outside the frame.
export function gateCouplets(f: Facade) {
  for (const sign of [-1, 1]) {
    const [outer, inner] =
      sign < 0
        ? ["弦歌续文脉衡岳春回报好音", "江聲北去學府長"]
        : ["骏业凭赤诚湖湘韵朗开", "紫氣東來賢才"];
    for (const front of [true, false]) {
      const width = front ? 0.89 : 0.64;
      const text = front ? outer : inner;
      f(
        "block",
        0xffffff,
        sign * 4.93,
        front ? 0.81 : 1.12,
        (front ? 1.85 : -1.85) + 0.498,
        width,
        front ? 4.74 : 4.17,
        0.05,
        label(160, 1024, (ctx, w, h) => {
          ctx.fillStyle = front ? "#972438" : "#30211e";
          ctx.fillRect(0, 0, w, h);
          ctx.fillStyle = front ? "#ffe2a3" : "#d2b27f";
          ctx.font = `${front ? "bold 72px" : "68px"} STKaiti, Kaiti SC, KaiTi, STSong, serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          for (const [j, ch] of [...text].entries())
            ctx.fillText(ch, w / 2, 93 + 73 * j + (front && j >= 5 ? 31 : 0));
          ctx.strokeStyle = front ? "#ce7861" : "#60412d";
          ctx.lineWidth = 2;
          ctx.strokeRect(7, 8, w - 14, h - 16);
          if (front)
            for (let i = -4; i <= 4; i++) {
              ctx.beginPath();
              ctx.moveTo(w / 2 + 3 * i, 0);
              ctx.lineTo(w / 2 + 15 * i, 42 - Math.abs(i) * 3);
              ctx.stroke();
            }
        }),
      );
    }
  }
}
