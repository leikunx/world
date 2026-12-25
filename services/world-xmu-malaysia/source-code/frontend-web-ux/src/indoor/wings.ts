import type { Layout } from "./layout";
// Registration in a shared local frame, in estimated metres. No site survey
// is implied. Each entrance keeps its existing local camera and save frame.
export type Wing = { layout: Layout; x: number; z: number; yaw: number };

export function append(base: Wing, other: Wing) {
  const r = base.layout;
  const dx = other.x - base.x,
    dz = other.z - base.z;
  const c = Math.cos(base.yaw),
    s = Math.sin(base.yaw);
  const turn = other.yaw - base.yaw;
  r.at(c * dx - s * dz, s * dx + c * dz, turn, () => {
    for (const p of other.layout.pieces) {
      const piece = r.piece(p.form, p.finish, p.x, p.y, p.z, p.w, p.h, p.d, p.yaw, p.pitch, p.roll);
      if (p.text) piece.text = p.text;
    }
    for (const obstacle of other.layout.stops) {
      const { x, z, w, d, yaw, round, top, bottom } = obstacle;
      r.barrier(x, z, w, d, yaw, round, top, bottom);
    }
    for (const surface of other.layout.levels)
      r.levels.push({ ...surface, ...r.point(surface.x, surface.z), yaw: surface.yaw + turn });
  });
}
