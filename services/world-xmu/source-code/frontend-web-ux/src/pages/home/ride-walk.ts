import { directions, waitingRadius } from "./ride-journey";
import type { Transit } from "./transit";
import { platforms, type PlatformId } from "./transit-stops";

// A passenger can choose a different service on arrival. Keep the same
// safe approach for a map walk and for a ticket refused in the bus lane.
export function waitingTarget(transit: Transit, id: PlatformId) {
  const legs = directions(transit.routes, id);
  for (const point of transit.waitingPlaces(id)) {
    const radius = waitingRadius(point, legs, transit.fleet.buses);
    if (radius > 0)
      return {
        ...point,
        name: platforms[id][0] + "候车区",
        key: id + "-wait",
        entrance: transit.stops.get(id),
        waitingRadius: radius,
      };
  }
}
