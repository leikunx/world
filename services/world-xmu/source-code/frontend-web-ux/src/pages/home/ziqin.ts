import { studentForecourt } from "./ziqin-paving";
import type { Campus } from "./campus";
import { entranceArea } from "./campus-approaches";
import { studentCentre } from "./hall-shell";
import { assembleHall } from "./hall-walk";
import { plaza } from "./ziqin-frame";

// The glazed drum faces the corner. The long elevation with the detached
// support is the street wing, not a second view of the main doorway.
export function ziqin(c: Campus) {
  const { base, lot, ox, oz, axis } = c;
  const recording = !!c.scene.userData.recordLot;
  if (!recording) c.lot = "";
  c.base = recording ? (base ?? 0) : studentCentre.frame[3]!;
  c.place(plaza.x, plaza.z, plaza.yaw);
  if (!recording) entranceArea(c, "自钦楼", "Ziqin Hall", 0, 2, 27, 14);
  assembleHall(c, studentCentre, c.base);
  if (!recording) studentForecourt(c);
  c.base = base;
  c.lot = lot;
  c.place(ox, oz, axis);
}
