import { arbor, bridge, offset } from "./fixtures";
import { chengSouth, chengdeEntry, eastLink } from "./school-plan";
import { findPlace, type Place } from "./site";

// A visitor starts at the east end of Taibai Bridge. Both ways into Chengde
// share the pavilion openings, then split on the apron below the railings.
export const departure = findPlace("lake")!;
export function lakesideWalk(ramp: boolean): Place {
  const { foot, landing, west, east, divider } = chengdeEntry;
  const x = (divider + (ramp ? east : west)) / 2;
  const lane = chengSouth.face + 1.25;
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
    trail: [
      [arbor[0], bridge.z],
      arbor,
      offset([...arbor, (3 * Math.PI) / 4], 0, 4.5),
      [110.2, foot + 0.68],
      [x, foot + 0.68],
      [x, landing],
      [x, lane],
    ],
  };
}
