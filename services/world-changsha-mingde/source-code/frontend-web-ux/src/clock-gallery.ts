import { type Builder, facade, pi } from "./kit";
import { label } from "./materials";
import { clockExhibit } from "./clock-exhibit";
import { polishedPaving } from "./clock-paving";
import {
  clockGallery as g,
  eastLip,
  westLip,
  galleryLevel as deck,
  gallerySteps,
} from "./clock-gallery-plan";

// Loose stroke studies of the jade lettering in d9663d0c2043 and
// b38cb0528a05. Do not transcribe the obscured characters or small text.
// Each cell is drawn at the same visual scale on the brown panel.
const westStrokes = [
  "M34 9L17 27 M34 28L12 58 M27 43L25 86 M54 5L38 34 M51 16L82 9 M50 34L52 54 72 48 78 23 48 32 M55 43L67 40 M62 51L39 72 M59 58L76 54 63 74 41 82 M49 63Q60 77 91 84",
  "M15 42Q39 35 83 24 M56 8Q45 61 45 86 M51 36Q37 58 11 71 M56 37Q65 55 86 65 M32 66L62 61",
  "M14 20L38 12 36 32 M24 21L25 31 M10 43L15 34 40 30 42 36 M17 45L15 84 M19 45L36 39 34 79 28 76 M19 56L30 51 M17 66L29 61 M61 9L57 31 M73 5L70 30 M47 18L83 12 80 32 48 37 46 20 M46 44L86 36 M53 51L77 45 75 58 56 65 52 52 M52 70L57 76 M72 65L64 78 M47 85L88 74",
  "M12 27L16 68 37 57 40 16 15 25 M19 45L32 38 M56 19L84 8Q87 46 73 88L59 79 M56 21Q54 62 34 81 M57 37L72 27 M54 54L70 44",
];
const eastStrokes = [
  "M15 36L79 21 M51 6Q48 58 45 87L34 77 M17 43L26 53 M12 69L39 46 M56 33Q63 57 88 67 M76 36L60 48 M62 11L72 15",
  "M44 5L51 12 M24 24L79 13 M26 24Q21 68 9 79 M39 28L30 41 M37 35L36 58 M61 22L46 39 M53 32L49 56 M55 30L81 23 M54 39L75 34 M55 47L78 42 M52 57L80 50 M64 31L61 51 M34 64L25 80 M45 63Q49 83 80 77 M55 62L61 68 M75 61L84 67",
  "M21 27Q18 62 14 77 M19 30L68 8Q85 20 74 85L66 76 M28 43L62 28 M26 59L62 49 M46 24Q42 57 44 82",
  "M32 12L21 21 27 41 M25 29L35 25 M42 12L55 24 M56 8L39 33 M42 26L52 34 M64 11L78 7 74 33 M68 22L75 17 M13 55L16 43 81 31 86 41 M32 54L66 44 48 64 M47 57Q61 83 43 88L37 81 M14 73Q45 63 82 59",
];
function tablet(side: number) {
  return label(128, 1024, (p, w, h) => {
    const bg = p.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, "#201817");
    bg.addColorStop(0.3, "#402322");
    bg.addColorStop(1, "#1d1515");
    p.fillStyle = bg;
    p.fillRect(0, 0, w, h);
    p.strokeStyle = "#60baa2";
    p.lineWidth = 5;
    p.lineJoin = "round";
    p.lineCap = "round";
    (side > 0 ? westStrokes : eastStrokes).forEach((ink, i) => {
      p.save();
      p.translate(16, 80 + i * 247);
      p.transform(1, -0.08, -0.055, 1.14, 0, 0);
      p.stroke(new Path2D(ink));
      p.restore();
    });
  });
}
function floor(b: Builder) {
  b.box(
    0x61342b,
    (eastLip + westLip) / 2,
    0,
    g.axis,
    eastLip - westLip,
    deck,
    g.width,
    0,
    polishedPaving(),
  );
  for (const { sign, edge, top } of gallerySteps) {
    b.box(
      0x593028,
      edge - (sign * g.run) / 2,
      0.012,
      g.axis,
      g.run,
      top - 0.012,
      g.width,
      0,
      "lacquer",
    );
    b.box(0x986a58, edge - (sign * g.run) / 2, top - 0.018, g.axis, g.run, 0.019, g.width);
    b.box(0xd6b991, edge - sign * 0.011, top - 0.015, g.axis, 0.034, 0.022, g.width);
  }
  b.box(0xd3b590, g.front + 0.01, g.bottom + 0.001, g.axis, 0.034, 0.008, g.width);
}
export function clockGalleryInterior(b: Builder) {
  floor(b);
  const ivory = 0xe2ded2,
    chrome = 0x999a94;
  // Transition from the vault to the plaster soffit above the exhibit.
  // Front/return distances and the storey height are approximate.
  const width = eastLip - westLip;
  b.box(0xeeeae1, (eastLip + westLip) / 2, g.ceiling, g.axis, width + 0.09, 5.045, 9.6);
  for (const x of [71.44, 73.64, 76.03]) {
    b.box(0xe2ded5, x, g.ceiling - 0.16, g.axis, 0.3, 0.18, 7.23);
    for (const sign of [-1, 1]) {
      const z = g.axis + sign * 3.41;
      b.box(ivory, x, deck - 0.03, z, 0.388, g.ceiling - deck + 0.19, 0.431, 0, "stone");
      b.box(0xbfb7a2, x, deck, z, 0.417, 0.164, 0.464);
    }
  }
  for (const x of [72.45, 74.89])
    for (const u of [-1, 0, 1]) {
      b.add("column", 0x8a8275, x, g.ceiling - 0.065, g.axis + u * 2.08, 0.192, 0.07, 0.192);
      b.add(
        "column",
        0xfff8dc,
        x,
        g.ceiling - 0.069,
        g.axis + u * 2.08,
        0.159,
        0.011,
        0.159,
        0,
        "lantern",
      );
    }
  const mid = 73.62,
    railZ = g.axis + 3.54,
    windowZ = g.axis - 3.54;
  b.box(0xc19272, mid, deck, railZ, 4.5, 0.75, 0.15, 0, "brick");
  b.box(0xbcb5ab, mid, deck + 0.72, railZ, 4.55, 0.06, 0.18);
  b.box(chrome, mid, deck + 1.028, railZ, 4.55, 0.05, 0.052);
  b.box(0x84827f, mid, deck + 0.88, railZ, 4.55, 0.023, 0.025);
  for (let i = -5; i <= 5; i++)
    b.box(chrome, mid + i * 0.41, deck + 0.757, railZ, 0.033, 0.286, 0.036);
  b.box(ivory, mid, deck, windowZ, 4.58, 0.879, 0.19);
  b.box(0x797d79, mid, deck + 0.867, windowZ, 4.63, 0.06, 0.24);
  b.box(0xa4c1bf, mid, deck + 0.935, windowZ, 4.54, 2.31, 0.04, 0, "glass");
  for (let i = -3; i <= 3; i++)
    b.box(0x333638, mid + i * 0.755, deck + 0.91, windowZ, 0.042, 2.37, 0.102);
  for (const h of [0.928, 1.962, 3.236])
    b.box(0x343537, mid, deck + h, windowZ, 4.58, 0.055, 0.094);
  // The openings extend from the clock passage out to the lower aisles.
  for (const sign of [-1, 1]) {
    const z = g.axis + sign * 4.75;
    b.box(ivory, mid, 0.04, z, 4.92, deck - 0.04, 2.56, 0, "stone");
    b.box(ivory, mid, g.ceiling, z, 4.98, 1.07, 2.56);
  }
  const boards = facade(b, 77.43, g.axis, pi / 2);
  for (const side of [-1, 1]) {
    const u = side * 3.406;
    boards("block", 0xd9d5c9, u, g.bottom, 0, 0.43, 6.96, 0.43, "stone");
    boards("block", 0x302623, u, 1.49, 0.249, 0.381, 2.88, 0.068);
    if (typeof document !== "undefined")
      boards("block", 0xffffff, u, 1.521, 0.287, 0.357, 2.817, 0.016, tablet(side));
    boards("block", 0x3b2920, u, 4.38, 0.251, 0.052, 0.126, 0.052);
    boards("bead", 0x93704d, u, 4.463, 0.281, 0.101, 0.116, 0.104);
  }
  clockExhibit(b);
}
