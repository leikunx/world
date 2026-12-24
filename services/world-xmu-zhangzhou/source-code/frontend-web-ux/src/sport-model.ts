import type { Pieces, Detail } from "./kit";
import { Finish as F } from "./kit";
import type { Pose } from "./survey";

// Instance transforms exported from the re-opened Blender collections.
// Keep the structural white blocks and colour assignment independent.
const surfaces: Record<string, [number, F]> = {
  hexbase: [0xdbcbaa, F.Stone],
  roundstone: [0xa88b6d, F.Stone],
  hexroof: [0x92302c, F.Tile],
  deck: [0x49bdd6, F.Paint],
  mat: [0x195437, F.Paint],
  screen: [0x276d60, F.Paint],
  trim: [0xc1cac9, F.Paint],
  bulb: [0xfffce4, F.Lamp],
  tray: [0xf2ba36, F.Paint],
  frame: [0xab3d26, F.Timber],
  roundwood: [0x5c3429, F.Timber],
  timber: [0x562e20, F.Timber],
  plaque: [0x132f55, F.Paint],
  brick: [0x9a4433, F.Brick],
  glass: [0x294965, F.Glazing],
  steel: [0x485257, F.Steel],
  roof: [0x676c70, F.Steel],
  tiles: [0xa8442a, F.Tile],
  stucco: [0xf1ecde, F.Masonry],
  stone: [0xbbb8ae, F.Stone],
  shadow: [0x353734, F.Steel],
  canopy: [0xebe9db, F.Steel],
  bench: [0xb76c49, F.Paint],
};
export function blocks(b: Pieces, p: Pose, data: Record<string, number[][]>, level = 0) {
  for (const [key, parts] of Object.entries(data)) {
    const [color, finish] = surfaces[key.slice(0, -1)]!;
    b.frame(p, Number(key.at(-1)) as Detail);
    for (const a of parts)
      b.put(
        key.startsWith("round")
          ? "post"
          : key.startsWith("hexroof")
            ? "hexroof"
            : key.startsWith("hexbase")
              ? "hexbase"
              : "block",
        a[0]!,
        level + a[1]!,
        a[2]!,
        a[3]!,
        a[4]!,
        a[5]!,
        color,
        finish,
        a[6]!,
        0,
        a[7]!,
      );
  }
  b.frame();
}
