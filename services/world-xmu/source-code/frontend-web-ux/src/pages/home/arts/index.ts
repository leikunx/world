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
  // Offline model export and the walk audit consume the identical schedule.
  for (const _ of artsSections(c, observe)) {
    /* synchronous */
  }
}

// Each yield lets the district assembler check its existing time budget.
// Nothing becomes visible or collidable in the running game until commit.
export function* artsSections(c: Campus, observe?: Furnish) {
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
  try {
    yield* openCourt(s);
    yield* school(s, furnish);
    campusLinks(s, furnish);
    yield;
    southern(s, furnish);
    yield;
    c.scene.userData.artDetail?.(true);
    s.at(west, "414 广场");
    exhibition(s);
    yield;
    performances(s);
    yield;
    hansen(s);
  } finally {
    c.scene.userData.artDetail?.(false);
    Object.assign(c, { lot, base, finishKey, rooftop, seed, ox, oz, axis, block });
  }
}
