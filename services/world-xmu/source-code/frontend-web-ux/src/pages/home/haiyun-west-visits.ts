import lots from "../../../../../data/survey/haiyun-neighbors/footprints.json" with { type: "json" };
import type { WalkTarget } from "./game";
import { haiyunPhaseStops } from "./haiyun-phase-stops";
import { haiyunWestDescription } from "./haiyun-west-descriptions";
import { haiyunWestStops } from "./haiyun-west-stops";

// Keep the original survey pins separate from the reachable outdoor stops.
export const haiyunWestVisits = [...haiyunPhaseStops, ...haiyunWestStops].map((stop) => {
  const { x, z } = lots.buildings.find((lot) => lot.id === stop.id)!;
  const look = "look" in stop ? stop.look : stop.door;
  const { key, walk, pitch } = stop;
  const description = haiyunWestDescription(key)!;
  return {
    key,
    x,
    z,
    description,
    walk,
    look,
    pitch,
    approach: {
      walk: [walk.x, walk.z] as [number, number],
      look: [look.x, look.z] as [number, number],
      pitch,
    },
  };
});

const visits = new Map<string, (typeof haiyunWestVisits)[number]>(
  haiyunWestVisits.map((v) => [v.key, v]),
);

export function haiyunWestApproach(key: string) {
  return visits.get(key)?.approach;
}

export function haiyunWestTarget(key: string): WalkTarget | undefined {
  const visit = visits.get(key);
  if (!visit) return;
  const { description, walk, look, pitch } = visit;
  return {
    ...walk,
    key,
    name: description.displayName,
    lookAt: look,
    pitch,
    surface: "ground",
    reference: { label: description.displayName, hint: description.access.hint },
  };
}
