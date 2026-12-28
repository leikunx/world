import { northHousing, staffPlan } from "./east-plan";
import { frameAt } from "./lot-kit";

// The passport indices follow the game model. Each point faces the centre
// of the modeled porch on the positive-Z side of the building's own frame.
const meetings = northHousing.map(([x, z, yaw, , depth], index) => {
  const at = frameAt(x, z, yaw);
  const front = depth / 2;
  const original = index < staffPlan.length;
  const [lookX, lookZ] = at(0, front + (original ? 1.146 : 0.63));
  // Keep the existing housing tour's exterior stop for the same building.
  const stand = index === 2 ? 17.6 : front + (original ? 7.2 : 3.4);
  const [walkX, walkZ] = at(0, stand);
  return { x: walkX, z: walkZ, lookX, lookZ };
});

export function northMeeting(index: number) {
  return meetings[index];
}
