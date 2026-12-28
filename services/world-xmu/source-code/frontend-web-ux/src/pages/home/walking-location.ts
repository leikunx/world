import { distanceToSegment, map } from "./geography";
import { nanguangTrailArea } from "./nanguang-trail";
import { type Game, stops } from "./game";
import { atSanjiaPlaza, sanjiaPlazaName } from "./sanjia-plaza-location";
import { gateRadius } from "./siming-transfer";
import { simingWalkingArea, type walkingArea } from "./walking-area";

// The campus footpath joins the roads serving the residences at its east end.
const dezhenFootpath = map.roads.find(([id]) => id === 155906982)?.[3] ?? [];
const baichengJunctionX = dezhenFootpath.at(-1)?.[0] ?? -Infinity;

export function walkingLocation(
  game: Pick<Game, "subject" | "landmarkDistance">,
  current: ReturnType<typeof walkingArea>,
  outdoor = true,
) {
  if (outdoor) {
    const { x, z } = game.subject;
    const grove = nanguangTrailArea(x, z);
    if (grove) return grove.name === current.name ? current : grove;
    if (
      current.name === "白城住宅区" &&
      x < baichengJunctionX &&
      dezhenFootpath.some(
        (end, i) => i > 0 && distanceToSegment(x, z, dezhenFootpath[i - 1]!, end) < 5,
      )
    )
      return simingWalkingArea;
  }
  if (current.name === sanjiaPlazaName) {
    const { x, z } = game.subject;
    return atSanjiaPlaza(x, z) ? current : simingWalkingArea;
  }
  if (!outdoor) return current;
  // Only the objects from stops are nearest-pin fallbacks; modeled areas retain their names.
  const id = stops.findIndex((stop) => stop === current);
  return id >= 0 && game.landmarkDistance(id) > gateRadius ? simingWalkingArea : current;
}
