import type { Campus } from "./campus";
import { policeFront, policeKey, policeName } from "./police-approach";
import { terrainHeight } from "./relief";

export function policeSigns(c: Campus) {
  const { ox, oz, axis, base } = c;
  const { x, z, yaw, face } = policeFront;
  c.place(x, z, yaw);
  c.base = terrainHeight(x, z);
  c.sign(policeName, 0, 1.46, face, 3.24, 0.36, "#37443e", "#f7ead1", 0, policeKey);
  c.sign(
    "校图位置 · 仅外观",
    0,
    1.165,
    face,
    3.24,
    0.23,
    "#37443e",
    "#f7ead1",
    0,
    `${policeKey}-access`,
  );
  c.place(ox, oz, axis);
  c.base = base;
}
