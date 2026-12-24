import { fieldCoords } from "./field-plan";
import { gym } from "./gym-plan";
import { artsEntry } from "./fixtures";

// The first floor-aware save format predates the recessed track and the
// rebuilt halls. Restrict relocation to their changed edges, galleries and
// roofs. Old poses inside the former solid buildings were never valid.
export function displaced(x: number, z: number, h: number) {
  if (x < -49 && x > -175 && z > -158 && z < 27) {
    if (x >= gym.x - gym.half - gym.cheek - 0.31 && z >= gym.start - 0.31) return false;
    const [u, v] = fieldCoords(x, z);
    if (h < 6.83 && Math.abs(u + 53.6) < 6.81 && Math.abs(v) < 75.81) return false;
    if (h < 18.67 && Math.abs(x + 49.25) < 37.585 && Math.abs(z - 36) < 16.3) return false;
    return true;
  }
  if (
    h < 3.46 &&
    ((Math.abs(x - 107) < 29 && Math.abs(z + 94.35) < 0.65) ||
      (Math.abs(x - 110) < 33 && Math.abs(z - 19.25) < 0.65))
  )
    return true;
  if (h >= 16.54 && Math.abs(x - 40) < 18.02 && Math.abs(z - 110) < 23.12) return true;
  if (x > 48 && x < 161 && z > 60 && z < 152) {
    if (h >= 20.05 && x < 91 && z > 139) return true;
    if (x >= 126.52 && x < 145 && Math.abs(z - 84.9) < 11.3) return true;
    // New door and column locations in the original covered galleries.
    return (
      h < 3.14 &&
      (
        [
          [92, 84.9, 34.05, 10.1],
          [92, 120, 34.05, 4.05],
          [69.5, 145.3, 20.1, 5],
        ] as const
      ).some(
        ([cx, cz, w, d]) => Math.abs(x - cx) < w + 0.68 && Math.abs(Math.abs(z - cz) - d) < 1.84,
      )
    );
  }
  if (x > -1 && x < 52 && z > 35 && z < 78) {
    if (h >= 14.35) return true;
    const [cx, cz, a] = artsEntry,
      c = Math.cos(a),
      s = Math.sin(a);
    const u = (x - cx) * c - (z - cz) * s,
      v = (x - cx) * s + (z - cz) * c;
    return (
      !(Math.abs(x - 15) < 15.23 && Math.abs(z - 45) < 8.355) &&
      !(Math.abs(x - 36.6) < 8.23 && Math.abs(z - 64.6) < 11.855) &&
      !(h < 11.79 && Math.abs(u) < 11.03 && Math.abs(v + 5.45) < 5.785)
    );
  }
  return false;
}
