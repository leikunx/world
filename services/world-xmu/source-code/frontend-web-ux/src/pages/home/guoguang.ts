import { BoxGeometry, ExtrudeGeometry, Shape } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { distantShapes } from "./detail-shapes";
import { guoguangFronts } from "./hillside-lots";
import type { Elevation, WallPen } from "./wall-geometry";

// A single extruded spandrel across the head of each opening. Keep the
// underside and the reveals visible when looking along the courtyard.
function spandrel() {
  const p = new Shape();
  p.moveTo(-0.5, 0);
  p.lineTo(-0.445, 0);
  for (let i = 0; i <= 16; i++) {
    const a = (Math.PI * i) / 16;
    p.lineTo(-0.445 * Math.cos(a), Math.sin(a) * 0.83);
  }
  p.lineTo(0.5, 0);
  p.lineTo(0.5, 1);
  p.lineTo(-0.5, 1);
  p.closePath();
  const head = new ExtrudeGeometry(p, { depth: 0.28, bevelEnabled: false });
  distantShapes.set(head, new BoxGeometry(1, 0.36, 0.28).translate(0, 0.82, 0.14));
  return head;
}
export const arch = spandrel();
export const balusters = mergeGeometries(
  Array.from({ length: 12 }, (_, i) =>
    new BoxGeometry(0.042, 0.54, 0.12).translate((i - 5.5) / 12, 0, 0),
  ),
);
distantShapes.set(balusters, new BoxGeometry(1, 0.48, 0.1));
const brick = "#914433",
  coping = "#d8c8ab",
  shadow = "#644239";

// The courtyard walls abut the brick arcade, not the backing wall with
// the windows. Keep these shallow bays on the building layer when the
// orbit viewer toggles the separate perimeter layer.
export function guoguangArcades(c: WallPen, elevation: Elevation) {
  for (const { id, center, front, dx, dz, bays } of guoguangFronts) {
    const bay = Math.hypot(dx, dz) / bays;
    const portico = id === 459839525;
    const edge = id === 459839526 ? 1.16 : 1.56;
    c.place(front[0], front[1], Math.atan2(-dz, dx));
    c.base = elevation(center[0], center[1]);
    c.rooftop = false;
    // Use one footprint per continuous run. The three bays over the
    // entrance of No. 3 have no plinth, leaving the steps accessible.
    const firstOpen = portico ? bays / 2 - 1 : bays;
    const afterOpen = firstOpen + 3;
    function plinth(start: number, end: number) {
      const x = ((start + end - bays) * bay) / 2;
      c.solid(x, edge / 2, (end - start) * bay, edge, 7, true);
    }
    plinth(0, firstOpen);
    if (portico) plinth(afterOpen, bays);
    for (let i = 0; i < bays; i++) {
      const x = (i + 0.5 - bays / 2) * bay;
      // Leave the full porch and both stair cheeks on No. 3 clear.
      const door = i >= firstOpen && i < afterOpen;
      if (!door) {
        c.support(x, 0.04, edge / 2, bay, 0.66, edge, "#998975");
        c.box(x, 0.39, edge / 2, bay, 0.07, edge + 0.14, coping);
      }
      for (let j = door ? 1 : 0; j <= 1; j++) {
        const y = 3.5 * j;
        c.add(arch, x, y + 2.18, edge - 0.27, bay, 1.24, 1, brick);
        c.box(x, y + 3.43, edge / 2, bay, 0.16, edge, shadow);
        c.box(x, y + 3.49, edge, bay, 0.085, 0.094, coping);
        c.box(x, y + 3.238, edge + 0.022, 0.126, 0.206, 0.066, coping);
        if (j) {
          c.box(x, y + 0.22, edge / 2, bay, 0.36, edge, brick);
          c.add(balusters, x, y + 0.67, edge - 0.1, bay - 0.42, 1, 1, "#597567");
          c.box(x, y + 0.958, edge - 0.11, bay, 0.115, 0.265, "#466051");
        }
        for (const side of [-1, 1]) {
          const u = x + side * (bay / 2 - 0.105);
          c.box(u, y + 1.242, edge - 0.128, 0.21, 1.9, 0.32, brick);
          c.box(u, y + 2.135, edge - 0.119, 0.21, 0.07, 0.38, coping);
        }
      }
    }
  }
}
