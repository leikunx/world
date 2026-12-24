import type { GuidedScene } from "./scene-guide";
import { terrainHeight } from "./relief";

// Supplement the three historical album views. Keep all survey camera
// coordinates independent of any subsequent changes to the road centreline.
function lens(
  x: number,
  z: number,
  y: number,
  tx: number,
  tz: number,
  ty: number,
  fov: number,
  light = 0,
) {
  return [x, terrainHeight(x, z) + y, z, tx, terrainHeight(tx, tz) + ty, tz, fov, light] as const;
}

export const lingyunTour: GuidedScene = {
  id: "lingyun-tunnel",
  name: "凌云隧道 · 从海滨到思源谷",
  area: "凌云路",
  building: "凌云隧道",
  note: "从海滨一侧上坡，穿过南口转弯，沿白砖步道走向思源谷。最后回望南口，看看夜间的拱壁灯。",
  fitPortrait: true,
  views: [
    lens(193.94, -46.94, 1.73, 198.18, -58, 2.18, 48),
    lens(198.02, -63.14, 1.78, 184.96, -143.4, 1.96, 47),
    lens(195.98, -92.2, 1.66, 181, -160, 1.82, 52),
    lens(186.36, -138, 1.72, 176.4, -176.2, 2.22, 48),
    lens(178.55, -169.81, 1.75, 169.9, -190.5, 2.06, 50),
    lens(178.82, -170.6, 1.62, 187.9, -130, 2.28, 55),
    lens(192.9, -119.7, 1.84, 199.41, -71, 2.55, 46),
    lens(201.16, -76.36, 1.84, 197.24, -56, 1.81, 47),
    lens(199.85, -69.12, 1.65, 194.9, -49, 2.27, 52),
    lens(191.26, -117.13, 1.62, 181.3, -159.32, 1.81, 48, 2),
  ],
};
