import { arbor, bridge } from "./fixtures";
import { chengdeApproach, chengdeGalleryLane } from "./lake-approach";
import { chengSouth, eastLink } from "./school-plan";
import { findPlace, type Place } from "./site";

// A visitor starts at the east end of Taibai Bridge.
export const departure = findPlace("lake")!;
export function lakesideWalk(ramp: boolean): Place {
  const lane = chengdeGalleryLane;
  return {
    id: "chengde",
    name: "成德楼南翼",
    x: (eastLink.left + eastLink.right) / 2,
    z: lane,
    heading: -90,
    pitch: 0,
    zone: "north",
    pin: [chengSouth.right, 12, lane],
    note: "沿外廊向西走，经过教室和通往楼上的模拟楼梯。",
    trail: [[arbor[0], bridge.z], arbor, ...chengdeApproach(ramp)],
  };
}
