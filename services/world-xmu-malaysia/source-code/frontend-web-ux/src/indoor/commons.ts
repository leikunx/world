import { Layout, quarterTurn as Q, halfTurn as H, range } from "./layout";
import { shelf, table, plant } from "./furniture";
import { bucket } from "./elements";
import { bookWall, lineStudy } from "./stacks";
import { galleries, floorTwoStation } from "./library-level";
import { court, readingRing } from "./court";
import { artCases, periodicals, publicRecess } from "./library-aisles";
import { libraryCounters } from "./library-counters";

export function commons(id: string) {
  const r = new Layout(id, 35.716, 34.731, 3.584, 1.419);
  court(r, false);
  readingRing(r, false);
  galleries(r);
  libraryCounters(r);
  for (const s of [-1, 1]) {
    artCases(r, s);
    publicRecess(r, s);
    // The long side galleries run between two projecting wooden reveals.
    for (const side of [-1, 1]) {
      const x = s * 14.922,
        z = side * 3.957;
      r.solid("veneer", x, 1.779, z, 5.791, 3.558, 0.21);
      if (s !== side) r.solid("veneer", s * 12.137, 1.779, side * 8.139, 0.398, 3.558, 8.231);
      if (side === 1) {
        r.at(x, z - 0.381, H, () =>
          s < 0 ? periodicals(r) : bookWall(r, 5.668, 2.722, 0.51, 6, true),
        );
        r.box("warm", x, 2.788, z - side * 0.566, 5.743, 0.086, 0.064);
        if (s !== side)
          r.at(s * 11.906, side * 9.114, -s * Q, () =>
            shelf(r, 0, 0.043, 4.63, 2.856, 5, 6, "oak", true),
          );
      } else {
        r.box(
          s === 1 ? "exhibit" : "tree",
          x,
          1.577,
          z + 0.143,
          5.106,
          s === 1 ? 0.729 : 2.964,
          0.06,
        );
        if (s < 0) lineStudy(r, x, 1.432, z + 0.181);
        range(s === 1 ? 4 : 6, s === 1 ? 1.331 : 0.681, (u) => {
          if (s === 1) {
            r.round("denim", x + u, 0.221, z - side * 0.762, 0.584, 0.437);
            r.barrier(x + u, z - side * 0.762, 0.584, 0.584, 0, true, 0.44);
          } else {
            r.box("warm", x + u, 2.955, z + 0.24, 0.648, 0.049, 0.084);
          }
        });
        if (s < 0) r.box("warm", x, 3.073, z - side * 0.242, 5.095, 0.072, 0.127);
        if (s !== side)
          r.at(s * 11.816, side * 8.344, -s * Q, () =>
            shelf(r, 0, 0, 4.433, 2.149, 5, 5, "birch", false),
          );
      }
    }
    r.box("walnut", s * 12.234, 3.322, 0, 0.481, 0.521, 8.561);
    r.box("brick", s * 11.964, 3.041, 0, 0.037, 0.466, 2.895);
    if (s === 1) r.solid("veneer", s * 3.782, 1.789, s * 14.66, 0.372, 3.578, 2.721);
    plant(r, s * 3.024, s * 13.741, 1.572);
    table(r, -15.523, 1.024 * s, 0.68, "ivory", 0.588);
    bucket(r, -15.851, 1.024 * s - 0.761, H, "brick");
    bucket(r, -15.33, 1.024 * s + 0.714, 0);
  }
  floorTwoStation(r);
  return r;
}
