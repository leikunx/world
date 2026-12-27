import { studentForecourt } from "./ziqin-paving";
import type { Campus } from "./campus";
import { entranceArea } from "./campus-approaches";
import { studentCentre } from "./hall-shell";
import { assembleHall } from "./hall-walk";
import { plaza } from "./ziqin-frame";

// The walking shell carries the entrance palette while the joinery loads.
const colors = studentCentre.colors;
const glazed = colors.indexOf("364251");
const stone = colors.indexOf("ada59c");
const entranceShell = {
  ...studentCentre,
  colors: [...colors, "44576a", "4c627d", "89969d"],
  parts: studentCentre.parts.map((part) => {
    const [mode, tint, x, inward] = part;
    if (tint === glazed && mode === "wall") return [mode, colors.length, ...part.slice(2)];
    if (tint === glazed && mode === "") return [mode, colors.length + 1, ...part.slice(2)];
    if (tint === stone && mode === "wall" && x === 15.46 && inward === -2.79)
      return [mode, colors.length + 2, ...part.slice(2)];
    return part;
  }),
};

// The glazed drum faces the corner. The long elevation with the detached
// support is the street wing, not a second view of the main doorway.
export function ziqin(c: Campus) {
  const { base, lot, ox, oz, axis } = c;
  const recording = !!c.scene.userData.recordLot;
  if (!recording) c.lot = "";
  c.base = recording ? (base ?? 0) : studentCentre.frame[3]!;
  c.place(plaza.x, plaza.z, plaza.yaw);
  if (!recording) entranceArea(c, "自钦楼", "Ziqin Hall", 0, 2, 27, 14);
  assembleHall(c, recording ? studentCentre : entranceShell, c.base);
  if (!recording) studentForecourt(c);
  c.base = base;
  c.lot = lot;
  c.place(ox, oz, axis);
}
