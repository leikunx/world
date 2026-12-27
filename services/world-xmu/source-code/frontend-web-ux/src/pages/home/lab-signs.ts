import type { Campus } from "./campus";
import { labEntrances } from "./lab-approach";
import { terrainHeight } from "./relief";

const lingfeng = { key: "b389842", name: "凌峰楼", x: -693.6, z: -688.85, yaw: -0.3829670021 };

export function labSigns(c: Campus) {
  const { ox, oz, axis, base } = c;
  for (const { key, name, x, z, yaw } of [...labEntrances, lingfeng]) {
    c.place(x, z, yaw);
    // Match the terrain datum of frontage.ts and place the game guide's
    // plaque on the existing transom behind the canopy.
    function grade(v: number) {
      const p = c.project(0, v);
      return terrainHeight(p.x, p.z);
    }
    c.base = Math.max(grade(2.65), grade(1.1) - 0.11, grade(3.75) - 0.16);
    c.sign(name + " · 仅外观", 0, 2.91, 0.672, 3.05, 0.303, "#293b37", "#f4ead7", 0, key);
  }
  c.place(ox, oz, axis);
  c.base = base;
}
