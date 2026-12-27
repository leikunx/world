import { post, type Campus } from "./campus";
import { canopy } from "./plants";
import { terrainHeight } from "./relief";

// Local SIM-1 anchors inside the OSM gardens in data/osm/raw/siming.osm.
// Photos 171–174 show broad crowns over a lower planted layer along the
// pond and temple flanks. The mapped parcels establish planting limits.
const trees = [
  // 1520559246, between the bus-side footpath and the open approach.
  [-816, -558.1, 0.83, 4.1],
  [-801, -578, 1.01, 4.9],
  // 1520559246, east of the pond and in front of the lower hillside.
  [-801, -642, 1.23, 5.5],
  [-802, -673, 1.42, 6.9],
  [-815, -688, 1.27, 6.2],
  // 1520559247, garden enclosed by the west walk.
  [-917, -647, 1.07, 4.8],
  // 1520559245, above the west walk and behind the west tower.
  [-923, -681, 1.14, 5.6],
  [-914, -683, 1.23, 6.3],
  [-899, -706, 1.4, 7.1],
  [-886, -714, 1.31, 6.6],
  [-902, -728, 1.46, 7.4],
] as const;

const shrubs = [
  // 1520559246, the approach-side planting and east garden understorey.
  [-817, -556.8, 1.7, 0.83],
  [-813.5, -555.9, 1.45, 0.68],
  [-800, -566, 1.5, 0.77],
  [-803, -569, 1.66, 0.82],
  [-795, -582, 1.74, 0.92],
  [-794, -589, 1.97, 0.95],
  [-790, -597, 1.63, 0.78],
  [-793, -639, 2.27, 1.04],
  [-804, -641, 2.02, 0.96],
  [-803, -645, 2.24, 1.11],
  [-791, -663, 1.84, 0.79],
  [-814, -673, 2.03, 1.04],
  [-797, -676, 2.38, 1.17],
  // 1520559245 and 1520559247, the west slope and path garden.
  [-927, -680, 2.01, 1.02],
  [-912, -676, 1.94, 0.84],
  [-907, -682, 2.17, 1.14],
  [-909, -700, 1.77, 0.91],
  [-895, -707, 1.97, 1.02],
  [-879, -708, 1.7, 0.88],
  [-893, -719, 2.21, 1.15],
  [-922, -647, 2.1, 0.95],
  [-914, -646, 1.7, 0.99],
  [-911, -643, 1.46, 0.72],
  // 1520559248, the narrow flowerbed on the south bank. Leave the opening
  // between the two runs where the approach turns toward the railing.
  [-883, -642.9, 1.76, 0.57],
  [-880, -642, 2.07, 0.64],
  [-877, -641, 1.79, 0.48],
  [-868, -636.8, 2.12, 0.67],
  [-865, -635.7, 2.47, 0.69],
  [-862, -634.4, 2.36, 0.6],
  [-859, -633.4, 1.92, 0.52],
  [-853, -631.6, 1.72, 0.57],
  [-847, -628.9, 1.47, 0.48],
  [-844, -627.6, 2.18, 0.66],
  [-841, -626.4, 2.25, 0.7],
  [-838, -625.2, 2.39, 0.62],
  [-835, -624.4, 1.83, 0.53],
] as const;

export function templeLandscape(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { lot, base, ox, oz, axis } = c;
  c.place();
  c.lot = "";
  for (const [x, z, spread, height] of trees) {
    if (c.game.solid(x, z, 0.45)) continue;
    c.base = terrainHeight(x, z);
    c.add(post, x, height / 2 - 0.035, z, height * 0.036, height + 0.07, height * 0.036, "#655042");
    c.crown(x, z, spread, height);
  }
  c.base = undefined;
  const leafy = ["#67834a", "#758e48", "#5d793f", "#839753"];
  for (const [x, z, width, height] of shrubs) {
    if (c.game.solid(x, z, width * 0.45)) continue;
    for (let side = 0; side < 3; side++)
      c.add(
        canopy,
        x,
        height * 0.38,
        z,
        width,
        height * 1.36,
        1,
        leafy[Math.abs(Math.round(x + z) + side) % leafy.length]!,
        x * 0.124 + side * (Math.PI / 3),
        side * 0.09 - 0.1,
        (side - 1) * 0.24,
      );
  }
  c.base = base;
  c.lot = lot;
  c.place(ox, oz, axis);
}
