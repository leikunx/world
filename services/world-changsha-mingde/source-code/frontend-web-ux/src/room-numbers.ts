import type { School } from "./school-plan";
import { laterBend } from "./edition";

// 考26 identifies the wing and floor for Lecheng and only the floor at
// Chengde. The west-to-east order and split between C wings are estimates.
// The south ground floor has four playable rooms for five posted numbers.
// Do not assign a fifth classroom to the open passage or guess which is absent.
export function roomNumber(wing: School, level: number, index: number) {
  if (
    !laterBend ||
    !Number.isInteger(index) ||
    index < 0 ||
    !Number.isInteger(level) ||
    level < 1 ||
    level > wing.n
  )
    return;
  switch (wing.name) {
    case "乐诚堂中翼":
      if (index < (level === 4 ? 3 : 4) && level < 5) return "E" + level + "0" + (6 + index);
      break;
    case "乐诚堂南翼":
      if (level > 1 && index < 5) return "E" + level + (10 + index);
      break;
    case "成德楼北翼":
      if (index < 4 && level <= 5) return "C" + level + "0" + (index + 1);
      break;
    case "成德楼南翼":
      if (index < 2 && level <= 5) return "C" + level + "0" + (index + 5);
      break;
  }
}
