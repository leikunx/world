import { bridge } from "./fixtures";
import { type Builder, facade, pi } from "./kit";
import { parapetTop, waterfront } from "./lake-plan";
import { pond, seeded } from "./site";

// Short, plain stone panels line the school side. Their cap is lower than
// the carved bridge railing and a strip of daylight shows below each panel.
function shoreWall(b: Builder, preview: boolean) {
  for (const [i, { frame, length, panels }] of waterfront.entries()) {
    const f = facade(b, ...frame);
    if (preview) {
      f("block", 0xc8c6be, 0, 0, 0, length, 0.913, 0.25);
      continue;
    }
    const bay = length / panels;
    f("block", 0xafada6, 0, -0.053, 0, length + 0.04, 0.43, 0.285, "stone");
    f("coping", 0xd9d6cc, 0, 0.835, 0, length + 0.04, 0.078, 0.198, "stone");
    for (let j = i === 0 ? 0 : 1; j <= panels; j++) {
      const u = j * bay - length / 2;
      f("pillar", 0xc4c3bb, u, 0.288, 0, 0.191, 0.643, 0.191, "stone");
      f("column", 0xb9b6ad, u, 0.931, 0, 0.169, parapetTop - 0.931, 0.169);
      if (j === 0) continue;
      f("block", 0xc9c7c0, u - bay / 2, 0.461, 0, bay - 0.17, 0.378, 0.112);
      f("rail", 0xdbd8ce, u - bay / 2, 0.45, 0, bay - 0.178, 0.395, 0.165);
    }
  }
}

// The southern edge is visible down the east side of the library while the
// lake itself is still loading. Keep the same rocks in both views. Advance
// the seed even for hidden segments, including reeds omitted on phones.
export function bank(b: Builder, approachOnly = false) {
  shoreWall(b, approachOnly);
  const r = seeded(852);
  for (let i = 1; i < pond.length; i++) {
    const a = pond[i - 1]!,
      q = pond[i]!;
    const visible = !approachOnly || Math.max(a[1], q[1]) >= -92;
    if (visible) b.path(0x989781, a, q, 0.47, 0.176, 0.27, "stone");
    if (Math.abs(q[1] - bridge.z) < 3 || Math.abs(a[1] - bridge.z) < 3) continue;
    const alongWall = waterfront.some((section) => section.index === i);
    const count = Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 0.84);
    for (let k = 0; k < count; k++) {
      const t = k / count;
      const x = q[0] + (a[0] - q[0]) * t,
        z = q[1] + (a[1] - q[1]) * t;
      const color = r() > 0.5 ? 0xbab49e : 0x949788;
      const w = 0.65 + r() * 0.64,
        h = 0.46 + r() * 0.44,
        d = 0.65 + r() * 0.54,
        angle = r() * pi;
      // Keep the southern bank and the lotus seed sequence unchanged.
      const natural = visible && (!alongWall || z > bridge.z + 2.71);
      if (natural) b.add("plinth", color, x, -0.21, z, w, h, d, angle, "stone");
      for (let n = 0; n < 5; n++) {
        const dx = r() - 0.5,
          y = 0.39 + r() * 0.64,
          dz = r() - 0.5;
        if (natural && !b.low) b.beam("branch", 0x7b914b, [x, 0.12, z], [x + dx, y, z + dz], 0.045);
      }
    }
  }
  return r;
}
