// Local, single-channel ground contact. Darken sheltered soil and stone
// independently of direct sunlight. The field stays fixed in world space,
// including when the camera orbits or the sun's shadow map is refocused.
export interface Shade<Lot> {
  spot(x: number, z: number, r: number, strength: number, depth?: number, angle?: number): void;
  house(h: Lot, strength: number): void;
}
const span = 100,
  px = 4,
  width = span * px;
type Position = { x: number; z: number };
type Footprint = Position & { width: number; depth: number; angle: number };

export function contactField<Pose extends Position, Lot extends Footprint>(
  T: Pick<typeof import("three"), "DataTexture" | "Vector2" | "LinearFilter" | "RedFormat">,
  draw: (p: Pose, shade: Shade<Lot>) => void,
  includeExtra?: (p: Pose) => boolean,
) {
  const bytes = new Uint8Array(width * width);
  const texture = new T.DataTexture(bytes, width, width, T.RedFormat);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  const origin = new T.Vector2(1e4, 1e4);
  function spot(x: number, z: number, r: number, strength: number, depth = r, angle = 0) {
    const a = (x - origin.x) * px,
      b = (z - origin.y) * px;
    const max = Math.max(r, depth) * 1.416 * px;
    if (a + max < 0 || b + max < 0 || a - max >= width || b - max >= width) return;
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    const r1 = 1 / (px * r),
      r2 = 1 / (px * depth);
    for (let j = Math.max(0, Math.floor(b - max)); j < Math.min(width, b + max); j++) {
      for (let i = Math.max(0, Math.floor(a - max)); i < Math.min(width, a + max); i++) {
        const u = i + 0.5 - a,
          v = j + 0.5 - b;
        const t = ((u * ca + v * sa) * r1) ** 2 + ((-u * sa + v * ca) * r2) ** 2;
        if (t >= 1) continue;
        const slot = j * width + i;
        bytes[slot] = Math.round(bytes[slot]! * (1 - strength * (1 - t) ** 2));
      }
    }
  }
  function house(h: Lot, strength: number) {
    spot(h.x, h.z, h.width * 0.84 + 1, strength, h.depth * 0.93 + 1, h.angle);
  }
  // Keep any wrappers installed by the optional painter local to its brush.
  const base = { spot, house };
  const extra = { spot, house };
  function update(p: Pose, paint?: (s: Shade<Lot>) => void, force = false) {
    if (
      !force &&
      Math.abs(origin.x + span / 2 - p.x) < 11 &&
      Math.abs(origin.y + span / 2 - p.z) < 11
    )
      return;
    origin.set(Math.floor(p.x) - span / 2, Math.floor(p.z) - span / 2);
    bytes.fill(255);
    draw(p, base);
    if (!includeExtra || includeExtra(p)) paint?.(extra);
    texture.needsUpdate = true;
  }
  return { texture, origin, update };
}
