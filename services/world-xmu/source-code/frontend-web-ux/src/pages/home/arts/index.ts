import { artsBox } from "./finish";
import { academy, exhibition } from "./academy";
import { studioRoom } from "./studio";
import { practice } from "./pianos";
import { hansen } from "./cafe";
import { performances } from "./concert";
import type { Campus } from "../campus";
import { Site, west } from "./frame";
import { openCourt } from "./court";
import { school, type Furnish } from "./school";
import { campusLinks } from "./links";
import { southern } from "./performance";

// One set of opening planes for the editable, metre-scale Blender project,
// the two map modes and the playable scene. No imported photos or test data.
export function artsBuildings(c: Campus, observe?: Furnish) {
  const { lot, base, finishKey, rooftop, seed, ox, oz, axis, block } = c;
  const s = new Site(c);
  if (!c.scene.userData.artSection) c.block = artsBox;
  const furnish: Furnish = (room) => {
    const saved = s.axes;
    if (room.id === "F303") s.at(room.axes, "421 F303");
    observe?.(room);
    c.scene.userData.artDetail?.(true);
    if (room.use === "seminar" || room.use === "meeting") academy(s, room);
    else if (room.use === "piano") practice(s, room);
    else studioRoom(s, room);
    c.scene.userData.artDetail?.(false);
    s.at(saved, room.id === "F303" ? "420 F楼" : undefined);
  };
  openCourt(s);
  school(s, furnish);
  campusLinks(s, furnish);
  southern(s, furnish);
  c.scene.userData.artDetail?.(true);
  s.at(west, "414 广场");
  exhibition(s);
  performances(s);
  hansen(s);
  c.scene.userData.artDetail?.(false);
  Object.assign(c, { lot, base, finishKey, rooftop, seed, ox, oz, axis, block });
}
