import { type Game, stops } from "./game";
import { gateRadius } from "./siming-transfer";

export const simingWalkingArea = { name: "思明校区", en: "Siming Campus" };

export function walkingArea(
  game: Pick<Game, "subject" | "areaAt" | "nearest" | "landmarkDistance">,
) {
  const point = game.subject;
  const area = game.areaAt(point.x, point.z);
  if (area) return area;
  const id = game.nearest();
  const landmark = stops[id]!;
  // The gate's local scene is a generous upper bound for a location label.
  // Unmarked hillside farther away still belongs to the Siming map.
  return landmark.name.endsWith("校门") && game.landmarkDistance(id, point) > gateRadius
    ? simingWalkingArea
    : landmark;
}
