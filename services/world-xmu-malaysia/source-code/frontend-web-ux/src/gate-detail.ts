import * as T from "three";
import { gateWater } from "./gate-water";
import { gateLetters } from "./gate-letters";
import basin from "./gate-basin.json" with { type: "json" };
import type { Light } from "./light";

// Only the close walk near the stone needs the casts and dynamic pool.
// The reflection uses the very same English atlas and Chinese contours.
export function gateDetail(light: Light, small: boolean, paper: HTMLCanvasElement) {
  const atlas = document.createElement("canvas");
  atlas.width = 1024;
  atlas.height = 256;
  const mask = atlas.getContext("2d")!;
  const width = (5.58 * 1024) / basin.width;
  const scale = 256 / (basin.height - basin.water);
  mask.drawImage(
    paper,
    0,
    512,
    1024,
    256,
    512 - width / 2,
    (basin.height - 1.081 - 0.337 / 2) * scale,
    width,
    0.337 * scale,
  );
  const name = gateLetters(light, mask);
  const water = gateWater(light, small, new T.CanvasTexture(atlas));

  const group = new T.Group();
  group.add(name, water.group);
  return {
    group,
    update(eye: T.Vector3, map: boolean) {
      group.visible = !map && eye.distanceToSquared(name.position) < 65 * 65;
      if (group.visible) water.update(eye.distanceToSquared(water.group.position));
    },
  };
}
