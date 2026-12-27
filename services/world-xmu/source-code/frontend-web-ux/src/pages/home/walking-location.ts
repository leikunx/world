import { type Game, stops } from "./game";
import { gateRadius } from "./siming-transfer";
import { simingWalkingArea, type walkingArea } from "./walking-area";

export function walkingLocation(
  game: Pick<Game, "landmarkDistance">,
  current: ReturnType<typeof walkingArea>,
) {
  // Only the objects from stops are nearest-pin fallbacks; modeled areas retain their names.
  const id = stops.findIndex((stop) => stop === current);
  return id >= 0 && game.landmarkDistance(id) > gateRadius ? simingWalkingArea : current;
}
