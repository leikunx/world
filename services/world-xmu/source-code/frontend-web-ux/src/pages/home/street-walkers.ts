import { Walker, type Crowd } from "./crowd";
import { walk } from "./walking-routes";
import type { Point } from "./game";

// Small return loops measured between tree pits and counters. Preserve existing
// walkers' ids, clothes and spacing. No new peers appear on the online list.
export const shoppingWalks = [
  walk("campus", 1196.522, -331.001, 3.409873, 36, 0.38, 6),
  walk("campus", 1182.693, -277.028, 3.372683, 48, 0.39, 5),
  walk("campus", 1172.451, -220.882, 3.372683, 23, 0.75, 4),
];
export const villageWalks = [
  walk("campus", -1355.891, -561.546, -0.090034, 26, 0.64, 4),
  walk("campus", -1357.514, -605.332, 0.025856, 28, 0.51, 3),
  walk("campus", -1199.084, -551.855, -1.567013, 38, 0.45, 4),
  walk("campus", -1298.237, -548.228, 4.650341, 76, 0.46, 4),
];

const population = (routes: typeof shoppingWalks) =>
  routes.reduce((total, r) => total + r.count, 0);
const shoppers = population(shoppingWalks);
export const streetCapacity = shoppers + population(villageWalks);

export function streetWalkers(crowd: Crowd) {
  // The route a player visits first must not change anyone's clothes or gait.
  const first = crowd.people.length;
  let market = false,
    village = false;
  return ({ x, z }: Point) => {
    const east = !market && x > 1012 && x < 1380 && z > -505 && z < -35;
    const west = !village && x < -1040 && x > -1560 && z > -809 && z < -300;
    if (!east && !west) return;
    if (east) market = true;
    else village = true;
    let next = first + (east ? 0 : shoppers);
    for (const lane of east ? shoppingWalks : villageWalks)
      for (let i = 0; i < lane.count; i++) crowd.people.push(new Walker(lane, next++, i));
  };
}
