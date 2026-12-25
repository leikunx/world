// Repeating dwelling types, without inferring individual building numbers.
// J23-03/07/14/20/28, F43 and J23-10 show different ends, galleries and roofs.
import bank from "../../../data/survey/nanguang-bank.json";
import brickBay from "../../../data/survey/qinye-bay.json";
import plates from "../../../data/survey/fengting-plates.json";
import shapes from "../../../data/survey/residence-profiles.json";
import { Pieces, Finish as F, white, glass, stone, trim } from "./kit";
import { local, type Wing } from "./survey";
import { blocks } from "./sport-model";
import { serviceBays, broad, dwellings, terrace, bankFace } from "./residential-sites";

const sides = [-1, 1] as const;
const ivory = 0xe6ddc8,
  gold = 0xd27b4c,
  clay = 0xad523d,
  blush = 0xdb9185,
  band = 0xc67560;
type Head = keyof typeof broad;
function wall(b: Pieces, p: Wing, s: number, code: Head | null) {
  const { w, h, levels } = p,
    lift = h / levels;
  const pink = code === "024",
    rust = code === "023",
    row = !code;

  const cap = code ? broad[code] : 0;
  const at = { ...local(p, 0, (s * p.d) / 2), yaw: p.yaw + (s < 0 ? Math.PI : 0) };
  const balcony = rust ? 0xdcb6a4 : pink ? 0xe3a398 : ivory;
  // Set the wall behind the balcony slab. Use a continuous back wall
  // instead of full solid volumes behind every floor and every bay.
  b.frame(at, 0, terrace(p));
  b.backing(0, h / 2, -1.06, w - 0.08, h, 0.325, 0x786659);
  const bays = Math.round(w / (row ? 3.24 : 3.58));
  const span = w / bays;
  const { gables } = dwellings.get(p)!;
  if (p.id.startsWith("qinye-")) {
    // VA1-0497: two brick bays per side flank the pale staircase.
    // Fit the bays to each roof length. End walls and returns use the
    // same widths as the other residences but no extra doorway.
    const width = (w - cap) / 4;
    const scale = width / brickBay.oxide0[0]![3]!;
    const module = Object.fromEntries(
      Object.entries(brickBay).map(([key, parts]) => [
        key,
        parts.map(([x, y, z, dx, dy, dz, yaw, slope]) => [
          x! * scale,
          y!,
          z!,
          dx! * scale,
          dy!,
          dz!,
          yaw!,
          slope!,
        ]),
      ]),
    );
    for (const side of sides) {
      for (const col of [0.5, 1.5]) {
        const pos = { ...local(at, side * (cap / 2 + width * col), 0), yaw: at.yaw };
        for (let i = 0; i < levels; i++) blocks(b, pos, module, i * lift);
      }
    }
    b.frame(at, 0, terrace(p));
  } else {
    for (let f = 0; f < levels; f++) {
      const y = f * lift;
      b.box(0, y + 0.084, -0.17, w, 0.168, 1.893, white);
      b.box(0, y + 0.46, 0.438, w, 0.713, 0.206, row || (!rust && !pink) ? band : balcony);
      b.box(0, y + 0.871, 0.486, w, 0.115, 0.24, white);
      b.box(0, y + lift - 0.158, -0.23, w, 0.342, 1.04, pink ? blush : ivory);
      for (let i = 0; i < bays; i++) {
        const x = (i + 0.5 - bays / 2) * span;
        if (gables.some((u) => Math.abs(x - u) < cap / 2 - 0.92)) continue;
        const dark = (i + f * 5) % 7;
        const light = f === levels - 1 && !rust;
        const frame = row ? ivory : pink ? blush : 0xdabbac;
        b.box(
          x,
          y + lift * 0.536,
          -0.862,
          span * 0.805,
          lift * 0.729,
          0.237,
          dark < 3 ? glass : dark === 6 ? 0x556776 : 0x465366,
          F.Glazing,
        );
        b.tier(2);
        b.box(x, y + lift * 0.535, -0.714, 0.054, lift * 0.696, 0.05, white, F.Steel);
        b.box(x, y + lift * 0.713, -0.724, span * 0.82, 0.058, 0.074, white, F.Steel);
        b.tier(0);
        if (row || pink || i % 3 !== 0) {
          b.box(
            x,
            y + 0.562,
            0.571,
            span - 0.187,
            0.714,
            0.103,
            light || row || !pink ? ivory : frame,
          );
          b.tier(2);
          b.box(x, y + 0.984, 0.558, span - 0.157, 0.075, 0.171, trim, F.Steel);
          b.tier(0);
        }
      }
    }
    for (let i = 0; i <= bays; i++) {
      const x = (i - bays / 2) * span;
      if (gables.some((u) => Math.abs(x - u) < cap / 2 - 0.15)) continue;
      b.box(
        x,
        h / 2,
        -0.22,
        i % 3 === 0 ? 0.455 : 0.221,
        h,
        1.566,
        row ? 0xe5dcca : pink ? blush : rust ? 0xd9b7a7 : ivory,
      );
    }
  }
  b.box(0, h - 0.087, -0.192, w + 0.26, 0.231, 1.91, white);
  if (!code) return;
  // Recessed stair landings between paired returns. A half-round vent
  // sits within the outline, framed by a separate raised surround.
  for (const x of gables) {
    const head = { ...local(at, x, 1.018), yaw: at.yaw };
    const centre = rust ? 2.93 : pink ? 3.45 : 2.78;
    const wing = (cap - centre) / 2;
    b.frame(head, 0, terrace(p));
    for (const sign of sides) {
      const dx = (sign * (centre + wing)) / 2;
      b.box(
        dx,
        h * 0.5,
        -0.537,
        wing,
        h,
        1.495,
        rust ? clay : pink ? blush : ivory,
        rust ? F.Brick : F.Masonry,
      );
      b.box(sign * (centre / 2 + 0.067), h * 0.5, -0.108, 0.149, h, 0.895, rust ? clay : ivory);
      for (let f = 0; f < levels; f++) {
        const y = (f + 0.57) * lift;
        b.box(dx, y, 0.234, wing * 0.74, rust ? 0.822 : 1.44, 0.101, white);
        b.box(dx, y, 0.282, wing * 0.695, rust ? 0.723 : 1.325, 0.092, glass, F.Glazing);
        b.tier(2);
        for (let j = -1; j <= 1; j++)
          b.box(dx + wing * j * 0.164, y, 0.341, 0.05, rust ? 0.706 : 1.33, 0.064, stone, F.Steel);
        b.tier(0);
      }
    }
    // The shaded ground storey is recessed under the first balcony.
    // No projecting parapet across the base of the stairwell.
    b.box(0, h * 0.51, -0.727, centre, h * 0.98, 0.38, 0x5f453a);
    b.box(0, lift * 0.5, -0.345, centre, lift, 0.44, rust ? clay : ivory);
    b.box(0, lift * 0.5, -0.041, centre * 0.74, lift * 0.75, 0.204, glass, F.Glazing);
    b.box(0, lift * 0.5, 0.087, 0.075, lift * 0.78, 0.15, trim, F.Steel);
    b.box(0, lift * 0.126, 0.1, centre * 0.8, 0.143, 0.176, white);
    for (let f = 1; f < levels; f++) {
      const y = f * lift;
      b.box(0, y + lift * 0.503, -0.521, centre * 0.84, lift * 0.827, 0.16, glass, F.Glazing);
      b.box(0, y + 0.082, -0.027, centre + 0.11, 0.17, 1.71, ivory);
      b.box(0, y + 0.561, 0.799, centre + 0.07, 0.879, 0.174, pink ? 0xeaa6a0 : ivory);
      b.box(0, y + 1.035, 0.789, centre + 0.123, 0.084, 0.237, white);
      for (const k of sides)
        b.box(k * (centre * 0.5 - 0.036), y + 0.568, 0.427, 0.116, 0.894, 0.706, ivory);
    }
    b.box(0, h - 0.063, -0.361, cap + 0.007, 0.203, 1.36, rust ? clay : ivory);
    b.put("roof", 0, h + 1.18, -p.d * 0.25, cap * 0.862, 2.27, p.d * 0.512, gold, F.Tile);
    blocks(b, head, shapes[code].parts, terrace(p) + h - 0.042);
  }
}

function stripRoof(b: Pieces, p: Wing) {
  const { count, pitch } = serviceBays(p);
  const roof = shapes["137"];
  b.frame(p, 0, terrace(p));
  b.box(0, p.h + 0.141, 0, p.w, 0.282, 11.92, stone, F.Stone);
  // The saved roof module includes the tile skirts and white kerbs.
  // Extend those members to the full length. Spread the service rooms out.
  for (const [slot, parts] of Object.entries(roof)) {
    for (const a of parts) {
      const [x, y, z, w, h, d, yaw, slope] = a as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      if (slot === "stone0" && w === 4.93) continue;
      const color =
        slot === "clay0" ? gold : slot === "steel1" ? 0x4f5655 : slot === "stone0" ? trim : white;
      const finish = slot === "clay0" ? F.Tile : slot === "steel1" ? F.Steel : F.Masonry;
      if (w === 4.93 || d === 4.93)
        b.box(
          x,
          p.h + y,
          z,
          w === 4.93 ? p.w : w,
          h,
          d === 4.93 ? p.w : d,
          color,
          finish,
          yaw,
          0,
          slope,
        );
      else {
        b.tier(slot === "steel1" ? 1 : 0);
        for (let i = 0; i < count; i++)
          b.box(
            (i + 0.5 - count / 2) * pitch + x,
            p.h + y,
            z,
            w,
            h,
            d,
            color,
            finish,
            yaw,
            0,
            slope,
          );
        b.tier(0);
      }
    }
  }
  for (const s of sides) b.box(s * (p.w / 2 - 0.067), p.h + 0.798, 0, 0.256, 1.524, 12.255, white);
}

export function residence(b: Pieces, p: Wing) {
  const { w, d, h, levels } = p;
  const level = terrace(p);
  if (level > 0) {
    b.frame(p);
    b.box(0, level / 2, 0, w + 0.39, level, d + 1.49, 0x998f7e, F.Ashlar);
    // ZSH-5670: the mortared stones and three rails are visible on
    // the street side of the first terrace. Keep the two returns clear.
    if (p.id === "nanguang-b-1") {
      b.box(0, level / 2, 6.901, w, level, 1.03, 0x8a8478, F.Stone);
      const span = bank.bankCore0[0]![3]!;
      const count = Math.round(w / span);
      for (let i = 0; i < count; i++) {
        const at = local(p, (i + 0.5 - count / 2) * span, bankFace);
        blocks(b, { ...at, yaw: p.yaw }, bank);
      }
    }
  }
  const { code } = dwellings.get(p)!;
  b.frame(p, 0, terrace(p));
  b.box(0, 0.264, 0, w + 0.388, 0.525, d + 0.492, 0xa39786, F.Stone);
  for (const s of sides) {
    wall(b, p, s, code);
    const end = { ...local(p, (s * w) / 2, 0), yaw: p.yaw + (s * Math.PI) / 2 };
    b.frame(end, 0, terrace(p));
    b.box(0, h / 2, -0.503, d + 0.268, h, 1.22, code === "024" ? 0xe8b5ac : ivory, F.Ochre);
    b.box(0, 0.562, 0.063, d + 0.32, 1.17, 0.182, 0x9f9180, F.Stone);
    for (let f = 1; f < levels; f++)
      b.box(
        0,
        (h / levels) * f,
        0.127,
        d + 0.276,
        0.313,
        0.105,
        code === "024" ? ivory : band,
        F.Brick,
      );
    if (code === "023" && s > 0) {
      // The seven ends face Zijin Road in J23-06/07. Survey suffixes are
      // internal keys, not addresses. J23-28 resolves the near 7 and 5.
      const site = p.id === "fengting-12" ? "131" : p.id === "fengting-10" ? "130" : undefined;
      if (site) {
        // Keep the colour and proportions of the enamel clear of baked
        // map sampling. The sign sits between the third and fourth bands.
        for (const [slot, parts] of Object.entries(plates[site])) {
          b.tier(slot === "plaque0" ? 0 : 1);
          for (const [x, y, z, width, height, depth, , slope] of parts)
            b.put(
              "block",
              x!,
              y! + (h * 3.5) / levels - 0.401,
              z! + 0.115,
              width!,
              height!,
              depth!,
              slot === "plaque0" ? 0x0e3173 : 0xf4f8ff,
              F.Paint,
              0,
              0,
              slope!,
              false,
            );
        }
        b.tier(0);
      }
      if (/^fengting-(?:[6-9]|1[0-2])$/.test(p.id)) {
        b.put("block", 0, 1.49, 0.158, d + 0.35, 2.98, 0.097, 0x787774, F.Ashlar, 0, 0, 0, false);
        b.put("block", 0, 3.017, 0.16, d + 0.38, 0.173, 0.147, 0xe6e0ce, F.Stone, 0, 0, 0, false);
      }
    }
    if (code) {
      const face = code === "023" ? "133" : code;
      b.box(0, h - 0.042, 0, d + 0.283, 0.31, 0.529, white);
      b.put("gable", 0, h + 1.419, -0.24, d + 0.19, 2.98, 0.37, ivory);
      blocks(b, end, shapes[face].parts, terrace(p) + h - 0.051);
    }
  }
  b.frame(p, 0, terrace(p));
  if (code) {
    b.box(0, h + 0.024, 0, w + 0.486, 0.361, d + 1.256, stone);
    b.put(
      "roof",
      0,
      h + 0.176 + p.rise / 2,
      0,
      d + 1.033,
      p.rise,
      w + 0.144,
      gold,
      F.Tile,
      Math.PI / 2,
    );
    b.box(0, h + p.rise + 0.132, 0, w + 0.175, 0.185, 0.266, 0xd99769, F.Tile);
  } else stripRoof(b, p);
}
