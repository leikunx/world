import type { Facade } from "./kit";
import { label } from "./materials";

// The forecourt inscription uses a different hand from the east gate and the
// four panels inside the vault. The 2021 front photo and the graduation film
// (c62f5cedad05, 7fd6bae1f8bd) show the main brushwork inside the pale mitres.
const brush = {
  樂: [
    [3.5, "M49 25 Q54 16 54 20 L50 28"],
    [3.8, "M45 31 Q42 38 44 51 M46 32 Q54 28 60 30 Q62 38 57 49 L45 51 M46 41 L57 38"],
    [4.1, "M30 29 Q21 36 18 45 Q24 46 31 40 Q24 50 17 54 Q24 54 35 48"],
    [3.4, "M29 48 Q36 44 37 53"],
    [4.1, "M75 26 Q67 34 66 40 Q71 43 79 36 Q75 46 67 52 Q73 54 84 46"],
    [3.4, "M77 47 Q83 45 85 52"],
    [4.4, "M11 66 Q35 64 50 63 Q72 61 88 63"],
    [4.5, "M53 55 Q50 64 51 75 L52 85"],
    [3.7, "M48 66 Q35 76 21 82 M55 66 Q71 76 84 79"],
  ],
  誠: [
    [3.7, "M27 21 Q32 22 34 26 M12 35 Q25 33 38 30"],
    [3.1, "M17 43 Q25 41 32 42 M17 52 Q25 49 33 50"],
    [3.9, "M18 62 Q15 72 20 78 Q25 73 32 74 L35 62 Q28 59 19 63"],
    [4.5, "M46 37 Q64 34 80 31"],
    [4.8, "M51 35 Q46 63 39 77 Q37 82 33 84"],
    [3.5, "M49 55 Q55 51 62 49 Q63 59 58 68 Q54 69 52 65"],
    [4.4, "M66 18 Q64 33 66 48 Q70 67 85 81 L89 72"],
    [3.7, "M80 46 Q76 61 64 72"],
    [3.4, "M77 20 Q81 21 84 24"],
  ],
  堂: [
    [4.4, "M48 16 Q50 22 49 32"],
    [3.9, "M31 25 Q36 26 39 30 M66 23 Q63 27 56 31"],
    [4.1, "M20 39 Q16 44 11 52 M22 40 Q51 31 80 36 Q85 37 78 45"],
    [4.6, "M31 47 Q31 53 38 58 Q45 54 56 54 L62 47 Q53 42 34 47"],
    [4.3, "M32 69 Q49 65 65 66 M48 58 Q49 67 47 78"],
    [4.8, "M18 83 Q46 77 76 78"],
  ],
} as const;

function titlePlaque(glyph: keyof typeof brush) {
  return label(256, 256, (p, w, h) => {
    p.fillStyle = "#bdbfbb";
    p.fillRect(0, 0, w, h);
    p.scale(w / 100, h / 100);
    for (const [tone, face] of [
      ["#d7d9d4", "M0 0 H100 L85 13 H15Z"],
      ["#bcc3c2", "M0 0 L15 13 V87 L0 100Z"],
      ["#aeb4b2", "M100 0 V100 L85 87 V13Z"],
      ["#969d9a", "M0 100 L15 87 H85 L100 100Z"],
    ] as const) {
      p.fillStyle = tone;
      p.fill(new Path2D(face));
    }
    p.fillStyle = "#4c3732";
    p.fillRect(15, 13, 70, 74);
    p.translate(15, 13);
    p.scale(0.7, 0.74);
    p.strokeStyle = "#f4dca3";
    p.lineCap = p.lineJoin = "round";
    for (const [weight, stroke] of brush[glyph]) {
      p.lineWidth = weight;
      p.stroke(new Path2D(stroke));
    }
  });
}

function lowerWindow(f: Facade) {
  const y = 10.45;
  const w = 5.69;
  const h = 2.13;
  const frame = 0xb2b5b0;
  f("block", 0xb8c6c7, 0, y, 4.665, w, h, 0.15, "glass");
  f("block", frame, 0, y - 0.047, 4.74, w + 0.09, 0.068, 0.258);
  f("block", 0x625f57, 0, y + h - 0.012, 4.75, w + 0.055, 0.081, 0.245);
  for (let i = -3; i <= 3; i++) f("block", frame, (i * (w - 0.05)) / 6, y, 4.764, 0.05, h, 0.066);
  f("block", frame, 0, y + h * 0.5 - 0.035, 4.769, w, 0.07, 0.075);
}

function recessBand(f: Facade) {
  const w = 8.51;
  const y = 8.67;
  const h = 0.89;
  const z = 4.69;
  const d = 0.77;
  const spacing = 1.17;
  const opening = 0.59;
  const lip = 0.23;
  const cut = 0.15;
  const front = z + (d - cut) / 2;
  const edge = w / 2 - 3 * spacing - opening / 2;
  const stone = 0xe4e1d7;

  f("block", 0xbbbcb5, 0, y, z - cut / 2, w, h, d - cut, "stone");
  for (const base of [y, y + h - lip]) f("block", stone, 0, base, front, w, lip, cut, "stone");
  for (let i = -3; i < 3; i++)
    f(
      "block",
      stone,
      (i + 0.5) * spacing,
      y + lip,
      front,
      spacing - opening,
      h - 2 * lip,
      cut,
      "stone",
    );
  for (const side of [-1, 1])
    f("block", stone, (side * (w - edge)) / 2, y + lip, front, edge, h - 2 * lip, cut, "stone");
}

export function towerFront(f: Facade) {
  lowerWindow(f);
  recessBand(f);
  for (const [i, glyph] of (["樂", "誠", "堂"] as const).entries()) {
    const x = (i - 1) * 2.1;
    f("block", 0xc2c3be, x, 13.58, 4.86, 1.47, 1.34, 0.55, "stone");
    f("block", 0xffffff, x, 13.58, 5.142, 1.47, 1.34, 0.018, titlePlaque(glyph));
  }
}
