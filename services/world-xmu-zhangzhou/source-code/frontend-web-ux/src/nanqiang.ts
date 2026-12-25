import { Finish as F, type Pieces } from "./kit";
import { blocks } from "./sport-model";
import { treeWells, poleLights, entrance, entranceBlocks } from "./north-quarter";

export function nanqiang(b: Pieces) {
  blocks(b, entrance, entranceBlocks);
  b.frame();
  // The paving bands are flush with the rest of the court. Only
  // raised kerbs and planted soil have a separate surface.
  for (const { x, z, r } of treeWells) {
    b.put("drum", x, 0.162, z, 2 * r - 0.054, 0.324, 2 * r - 0.054, 0x978d7e, F.Stone);
    b.put("drum", x, 0.294, z, 2 * r, 0.08, 2 * r, 0xe1d8c4, F.Stone);
    b.put("drum", x, 0.32, z, 2 * r - 0.412, 0.084, 2 * r - 0.412, 0x54643c, F.Paint);
  }
  for (const { x, z, h } of poleLights) {
    b.post(x, h / 2, z, 0.162, h, 0xe3e0d4);
    b.post(x, 0.47, z, 0.255, 0.94, 0xaeaba2);
    b.post(x, h - 0.54, z, 0.214, 0.277, 0x8b8982);
    for (let i = 0; i < 3; i++) {
      const t = (i * Math.PI * 2) / 3,
        c = Math.cos(t),
        s = -Math.sin(t);
      b.box(
        x + 0.764 * c,
        h - 0.15,
        z + 0.764 * s,
        1.79,
        0.086,
        0.082,
        0xe3e0d4,
        F.Steel,
        t,
        0,
        0.394,
      );
      b.box(x + 1.593 * c, h + 0.205, z + 1.593 * s, 0.614, 0.102, 0.371, 0x888984, F.Steel, t);
      b.box(x + 1.593 * c, h + 0.142, z + 1.593 * s, 0.58, 0.066, 0.351, 0xfff4e0, F.Lamp, t);
    }
  }
}
