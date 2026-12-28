import type { Campus } from "./campus";
import { haiyunEastStop } from "./haiyun-east-stops";

const frame = "#77817f";
const kickPlate = "#596362";
const pull = "#b3b5ab";
const threshold = "#9d9587";

// neighborSteps supplies the door-local frame and the height of its landing.
// The existing siming.glb sash supplies the glass, transom and outer frame.
// Fit the leaf hardware to the stock glass at local Z = 0.056 m.
export function haiyunEastDoor(c: Campus, id: string, width: number, landing: number) {
  if (!haiyunEastStop("seaside-" + id)) return;
  const alley = id >= "E16" && id <= "E30";
  const leafWidth = alley ? width / 3 : Math.max(0.78, width / 4);
  const leafHeight = 2.12;
  const jamb = leafWidth + 0.018;
  const sideRailWidth = width * 0.46 - jamb;

  // The tiled row has a continuous sill across both fixed side panes.
  const sillWidth = id >= "E35" ? width : 2 * jamb + 0.08;
  c.box(0, landing + 0.004, 0.156, sillWidth, 0.018, 0.146, threshold);
  c.box(0, landing + leafHeight, 0.095, 2 * jamb + 0.058, 0.064, 0.092, frame);
  for (const side of [-1, 1]) {
    c.box(side * jamb, landing + leafHeight / 2, 0.095, 0.058, leafHeight, 0.092, frame);
    // The paired meeting stiles leave the darker original mullion in the joint.
    c.box(side * 0.042, landing + leafHeight / 2, 0.095, 0.044, leafHeight, 0.092, frame);
    c.box(
      (side * (leafWidth + 0.04)) / 2,
      landing + 0.113,
      0.08,
      leafWidth - 0.04,
      0.199,
      0.062,
      kickPlate,
    );
    c.box(
      side * (jamb + sideRailWidth / 2),
      landing + 0.33,
      0.082,
      sideRailWidth,
      0.054,
      0.065,
      frame,
    );

    const gripX = side * 0.143;
    c.box(gripX, landing + 1.071, 0.183, 0.043, 0.336, 0.042, pull);
    c.box(gripX, landing + 0.943, 0.118, 0.038, 0.035, 0.128, pull);
    c.box(gripX, landing + 1.199, 0.118, 0.038, 0.035, 0.128, pull);
  }
}
