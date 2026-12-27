import { nanguangTrailArea } from "./nanguang-trail";
import { type Game, stops } from "./game";
import { atSanjiaPlaza, sanjiaPlazaName } from "./sanjia-plaza-location";
import { gateRadius } from "./siming-transfer";
import { simingWalkingArea, type walkingArea } from "./walking-area";

export function walkingLocation(
  game: Pick<Game, "subject" | "landmarkDistance">,
  current: ReturnType<typeof walkingArea>,
  outdoor = true,
) {
  if (outdoor) {
    const grove = nanguangTrailArea(game.subject.x, game.subject.z);
    if (grove) return grove.name === current.name ? current : grove;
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
