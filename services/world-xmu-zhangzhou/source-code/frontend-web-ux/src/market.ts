// 035. Reopened Blender parts in the local frame of north-store-1.
// The roof and its fascia use the same curved plan but different slopes.
// Actor contact, the orthographic view and the walk all use this section.
import shop from "../../../data/survey/north-market.json";
import { Finish as F } from "./finish-kind";
import type { Pieces, Part } from "./kit";
import type { Wing } from "./survey";

export const marketShapes = shop.outlines;
export const marketFall = shop.fall;
const colors: Record<string, [number, F]> = {
  oxide: [0xb95939, F.Brick],
  aggregate: [0xaca193, F.Ashlar],
  garden: [0xd8c7aa, F.Ochre],
  darkpane: [0x2c3636, F.Glazing],
  glass: [0x344456, F.Glazing],
  marketarch: [0x294158, F.Glazing],
  mould: [0xf5ecd9, F.Paint],
  stucco: [0xf0ece1, F.Masonry],
  fascia: [0xe7dfce, F.Paint],
  sailtop: [0xc65631, F.Tile],
  steel: [0x484845, F.Steel],
  shadow: [0x2c2927, F.Paint],
  trim: [0xe1e4df, F.Paint],
  canopy: [0xe1ded1, F.Steel],
  soffit: [0xf7edd9, F.Paint],
  iron: [0x2a2b2c, F.Steel],
  aqua: [0x699fb5, F.Glazing],
  plaque: [0x1c4267, F.Paint],
  brick: [0x742d20, F.Brick],
};

export function market(b: Pieces, w: Wing) {
  for (const [key, parts] of Object.entries(shop.parts)) {
    const slot = key.slice(0, -1);
    b.frame(w, key.endsWith("1") ? 1 : 0);
    const [color, finish] = colors[slot]!;
    const shape = slot in marketShapes ? (slot as Part) : "block";
    for (const v of parts) {
      b.put(shape, v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, v[5]!, color, finish, v[6]!, 0, v[7]!, false);
    }
  }
  b.frame();
}

export function shopRoof(u: number, v: number) {
  if (Math.abs(v) <= 0.935) return 16.18;
  const row = shop.parts.sailtop0[v > 0 ? 1 : 0]!;
  const rise = Math.abs(v) - 0.42;
  if (rise <= row[5]! * (1 - 0.944 * (u / (row[3]! / 2)) ** 2))
    return row[1]! + row[4]! / 2 + marketFall * (0.5 - rise / row[5]!);
  // The upper storey sits inside the curved eave. Leave the
  // unroofed corners as terrace, clear of the condenser stacks.
  if (u < 21.76 && v >= -7.205 && v <= 6.705) return 13.32;
  if (v > 9.33 && v < 10.06 && Math.abs(u - 15.66) < 2.14) return 11.73;
  if (v > 9.33 && v < 10.06 && Math.abs(u - 10.62) < 0.68) return 11.73;
  return 10.84;
}
