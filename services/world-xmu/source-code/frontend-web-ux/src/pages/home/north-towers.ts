import { northFloors, northHousing, secondPhase, staffPlan } from "./east-plan";
import type { Elevation, WallPen } from "./wall-geometry";

const pitch = 3.1;
const balconyGlass = ["#8c9d9f", "#abb8b6", "#6c8284", "#bec6c1"];

// Photo 02 shows alternating open and enclosed balcony fronts. The
// pane divisions and closure schedule are estimates within the stock bays.
function balcony324(
  c: WallPen,
  u: number,
  face: number,
  width: number,
  floor: number,
  bay: number,
) {
  const y = pitch * floor;
  const pattern = (floor * 5 + bay * 3 + floor * bay) % 11;
  const frame = floor < 5 ? "#b5a394" : "#d4c9b7";
  const parapet = floor < 5 ? "#967d6e" : "#b0a28f";
  const panes = pattern < 4 ? 0 : pattern < 8 ? 2 : 4;
  // The existing balcony slab projects 2.035 m from the block face.
  c.box(u, y + 0.62, face, width, 0.94, 0.055, parapet);
  c.box(u, y + 1.13, face, width, 0.08, 0.08, frame);
  if (!panes) return;
  const span = width / 4;
  const offset = panes === 2 ? ((floor + bay) % 2) * 2 : 0;
  const left = u - width / 2 + span * offset;
  c.box(left + (panes * span) / 2, y + 1.965, face - 0.028, panes * span, 1.59, 0.034, frame);
  for (let j = 0; j < panes; j++) {
    const tint = balconyGlass[(floor * 3 + bay + j) % balconyGlass.length]!;
    c.box(left + (j + 0.5) * span, y + 1.965, face - 0.006, span - 0.075, 1.46, 0.014, tint);
  }
}

// East-7 and west-62…66. Brown lower storeys, the light belt at the
// change of render, ochre upper bays and smoked balcony screens. The
// street-facing rows across the road are paler than the hillside group.
// Colours and the floor schedule are estimates. Ground in the old
// sandbox is flat here. The walking surface climbs under the plinths.
export function northTowers(c: WallPen, heightAt: Elevation) {
  const { base, lot, rooftop, ox, oz, axis } = c;
  c.lot = "";
  const cream = "#f1e1c7",
    glass = "#405260",
    dark = "#4c443e";
  northHousing.forEach(([x, z, yaw, width, depth], i) => {
    const added = i >= staffPlan.length;
    const far = secondPhase(i);
    const upper = far ? "#d8cec0" : "#e5c285";
    const stone = far ? "#958476" : "#8b6658";
    const count = northFloors(i);
    const top = pitch * count;
    const edge = width / 2,
      end = depth / 2;
    const cut = pitch * (far ? 4 : 5);
    c.place(x, z, yaw);
    c.base = heightAt(x, z);
    c.rooftop = false;
    if (added) {
      // The row at the bend rests on a cross slope. Sample both ends of
      // the base. Keep the body inside the footprint and above the terrain.
      let low = 0;
      for (const u of [-edge, 0, edge])
        for (const v of [-end, 0, end]) {
          const p = c.project(u, v);
          low = Math.min(low, heightAt(p.x, p.z) - c.base);
        }
      low -= 0.35;
      c.solid(0, 0, width, depth, top + 0.24, true);
      c.box(0, (cut + low) / 2, 0, width, cut - low, depth, stone);
      c.box(0, (top + cut) / 2, 0, width, top - cut, depth, upper);
      c.rooftop = true;
      c.box(0, top + 0.12, 0, width + 0.64, 0.24, depth + 0.6, cream);
      const towers = Math.max(1, Math.round(width / 18));
      for (let j = 0; j < towers; j++) {
        const u = width * ((j + 0.5) / towers - 0.5);
        c.box(u, top + 1.44, -1.2, 5.7, 2.4, 5.25, upper);
        c.box(u, top + 2.75, -1.2, 6.06, 0.22, 5.62, cream);
      }
      c.rooftop = false;
    } else {
      // The existing Blender windows protrude 15 cm and the doors project
      // beyond them. Use a thin coat that leaves those openings exposed.
      c.box(0, cut / 2, 0, width + 0.064, cut, depth + 0.064, stone);
      c.box(0, (cut + top) / 2, 0, width + 0.064, top - cut, depth + 0.064, upper);
    }
    c.box(0, cut, 0, width + 0.45, 0.34, depth + 0.46, cream);
    // End elevations have slender stacked windows next to the taller
    // ochre stair riser. The return at the roof casts a continuous shadow.
    for (const s of [-1, 1]) {
      c.box(s * (edge + 0.1), (top + cut) / 2, -end + 1.04, 0.26, top - cut, 1.57, upper);
      c.box(s * (edge + 0.1), cut / 2, -end + 1.04, 0.26, cut, 1.57, stone);
      c.box(s * (edge + 0.15), top - 0.76, 0, 0.48, 0.21, depth + 0.43, cream);
      for (let k = 0; k < count; k++) {
        const y = k * pitch;
        if (added) {
          c.box(s * (edge + 0.026), y + 1.64, -end * 0.47, 0.14, 1.72, 1.5, glass);
          c.box(s * (edge + 0.086), y + 1.58, end * 0.61, 0.31, 1.6, 2.35, glass);
        }
        if (k >= cut / pitch)
          c.box(s * (edge + 0.046), y + 0.11, 0, 0.21, 0.138, depth + 0.2, cream);
      }
      const bays = added ? Math.max(3, 2 * Math.round(width / 12) + 1) : 7;
      const bay = added ? (width - 1.1) / bays : width * 0.137;
      for (let b = 0; b < bays; b++) {
        const u = (b - (bays - 1) / 2) * bay;
        const porch = Math.abs(b - (bays - 1) / 2) % 2 === 1;
        if (added) {
          const lip = s * (end - 0.06);
          c.box(u - bay * 0.466, top / 2, lip, 0.28, top, 0.73, cream);
          for (let k = 0; k < count; k++) {
            const y = k * pitch;
            c.box(u, y + 1.64, s * end, bay * 0.78, 1.78, 0.21, glass);
            if (porch && k > 0) {
              c.box(u, y, s * (end + 0.41), bay * 0.9, 0.21, 1.23, cream);
              c.box(u, y + 0.56, s * (end + 0.94), bay * 0.866, 0.884, 0.115, dark);
            } else c.box(u, y + 0.66, s * (end + 0.04), bay * 0.81, 0.14, 0.38, cream);
          }
        } else if (porch) {
          const face = s * (end + 1.987);
          const frontage = width * 0.123;
          for (let k = 1; k < count; k++) {
            if (i === 2 && s === 1) balcony324(c, u, face, frontage, k, b);
            else c.box(u, pitch * k + 0.59, face, frontage, 0.91, 0.055, dark);
          }
        }
      }
    }
  });
  c.place(ox, oz, axis);
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}
