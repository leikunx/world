import type { Pieces, Detail } from "./kit";
import { Finish as F } from "./kit";
import type { Pose } from "./survey";

// Instance transforms exported from the re-opened Blender collections.
// Keep the structural white blocks and colour assignment independent.
const surfaces: Record<string, [number, F]> = {
  bankCore: [0x504e49, F.Stone],
  granite: [0xaba597, F.Stone],
  warmStone: [0xb6a993, F.Stone],
  blueStone: [0x929799, F.Stone],
  bankCap: [0x978e80, F.Stone],
  railTube: [0xc9c7bf, F.Steel],
  shutter: [0xa66b49, F.Steel],
  shutterFold: [0x724934, F.Steel],
  cinder: [0x949392, F.Ashlar],
  cyanBand: [0x508d9e, F.Paint],
  bluecap: [0x7fc9eb, F.Paint],
  rounddark: [0x30444c, F.Glazing],
  roundblueglass: [0x183351, F.Glazing],
  roundtrim: [0xacb6b6, F.Steel],
  hedge: [0x6a2c2b, F.Paint],
  aqua: [0x8fbbb7, F.Glazing],
  oxide: [0x9e4034, F.Brick],
  sandbrick: [0xd4af79, F.Ochre],
  darkpane: [0x2d393f, F.Glazing],
  iron: [0x221f1f, F.Steel],
  roundgreen: [0x5fb834, F.Paint],
  roundyellow: [0xf2d048, F.Paint],
  roundpink: [0xdf315a, F.Paint],
  roundblue: [0x255da0, F.Paint],
  roundwhite: [0xf7f2e9, F.Paint],
  rounddeck: [0xc3956a, F.Timber],
  rose: [0xf28298, F.Paint],
  fan: [0x334656, F.Glazing],
  ochrefront: [0xad523d, F.Brick],
  garden: [0xebdfce, F.Masonry],
  pearl: [0xf1e9d5, F.Masonry],
  clay: [0xd27b4c, F.Tile],
  ochre: [0xe3b768, F.Ochre],
  pilaster: [0xf2cf93, F.Pilaster],
  ashlar: [0x829a9e, F.Ashlar],
  pine: [0x395c52, F.Steel],
  paver: [0xd8cebf, F.Stone],
  couplet: [0xa70e13, F.Paint],
  soffit: [0xffedcf, F.Paint],
  hexbase: [0xdbcbaa, F.Stone],
  roundgranite: [0xc9c8c0, F.Stone],
  aggregate: [0xaca697, F.Ashlar],
  border: [0x777773, F.Stone],
  cedar: [0xa28159, F.Timber],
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
  const hall = "roundblueglass0" in data;
  for (const [key, parts] of Object.entries(data)) {
    const shape = key.slice(0, -1);
    const [color, finish] = surfaces[shape]!;
    b.frame(p, Number(key.at(-1)) as Detail);
    for (const a of parts)
      b.put(
        shape === "fan" || shape === "ochrefront" || shape === "garden" || shape === "pearl"
          ? shape
          : key.startsWith("round")
            ? hall && a[3]! > 3
              ? "drum"
              : "post"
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
        shape !== "bluecap",
      );
  }
  b.frame();
}
