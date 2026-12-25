import study from "../../../data/survey/south-refectory.json";
import { wings } from "./survey";

export const refectory = wings.find((w) => w.id === "south-dining-1")!;
export const refectoryBlocks = study.parts;
export function diningLevel(x: number, z: number) {
  x -= refectory.x;
  z -= refectory.z;
  if (x < study.left || x > study.right || z > study.front || z < 14.8) return;
  const n = Math.floor((study.front - z) / study.run) + 1;
  return Math.min(study.steps, n) * study.rise;
}

type Add = (
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  low?: number,
  yaw?: number,
) => void;
export function diningWalls(add: Add) {
  const put: Add = (x, z, w, d, h, low, yaw) =>
    add(refectory.x + x, refectory.z + z, w, d, h, low, yaw);
  // Close the core up to the actual window plane. The new doors,
  // planted risers and upper bridges have individual bounds.
  for (const [key, pieces] of Object.entries(study.walls)) {
    const members = study.parts[key as keyof typeof study.parts];
    for (const i of pieces) {
      const [x, y, z, w, h, d, yaw] = members[i]!;
      put(x!, z!, w!, d!, y! + h! / 2, y! - h! / 2, yaw);
    }
  }
  function cylinder(x: number, z: number, r: number, top: number, low = 0) {
    for (let k = 0; k < 12; k++) {
      const yaw = (k * Math.PI) / 6;
      put(
        x + Math.sin(yaw) * r * 0.5,
        z + Math.cos(yaw) * r * 0.5,
        2 * r * Math.tan(Math.PI / 12),
        r,
        top,
        low,
        yaw,
      );
    }
  }
  cylinder(0, 0, 18.89, 16.91);
  cylinder(0, 0, 20.92, 15.69, 15.32);
  cylinder(study.tower[0]!, study.tower[1]!, study.tower[2]! + 0.062, 15.13);
}
