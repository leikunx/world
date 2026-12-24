import {
  courtCeiling,
  gym,
  threshold,
  playingFloor,
  doorClearance,
  courtReturns,
} from "./gym-plan";
import type { Builder } from "./kit";

// The straight walk through the north portal ends on a single playing floor.
// The exposed roof trusses and pale wall finish are visible at graduation.
// Seating, hoops, the marked court and stage load on entering the building.
export function gymRoom(b: Builder) {
  const { left, right, end } = playingFloor;
  const x = (left + right) / 2,
    z = (gym.back + end) / 2;
  const w = right - left,
    d = end - gym.back,
    y = threshold;
  const ivory = 0xeee9df,
    steel = 0x5f6265,
    oak = 0xdba566;
  b.box(0xbca482, x, 0, z, w, y - 0.04, d, 0, "stone");
  b.box(oak, x, y - 0.04, z, w, 0.04, d);
  for (const [a, c] of courtReturns())
    b.box(0xdcd6c9, (a + c) / 2, 0, gym.back + 0.16, c - a, 15, 0.32, 0, "stone");
  b.box(
    ivory,
    gym.x,
    y + doorClearance,
    gym.back + 0.16,
    playingFloor.clear * 2,
    15 - y - doorClearance,
    0.32,
  );
  b.box(ivory, x, 0, end, w, 15, 0.54);
  for (const side of [left, right]) b.box(ivory, side, 0, z, 0.44, 15, d);
  for (const side of [-1, 1]) {
    const v = z + side * (d / 2 - 0.34);
    // Recess the pier in the thinner south wall behind the top window.
    const pierZ = side < 0 ? v : end - 0.25;
    for (let i = -7; i <= 7; i++) {
      b.box(0x81949f, x + i * 4.6, 10.58, v, 4.27, 2.33, 0.14, 0, "glass");
      b.box(0xc3beb2, x + i * 4.6 + 2.27, y + 3.6, pierZ, 0.22, 7.1, 0.37);
    }
  }
  // Keep the lowest lamp above the roof collision plane. A visitor
  // flying at the 11 m starting height can pass safely under the truss.
  const underside = courtCeiling + 0.15;
  for (let k = -5; k <= 5; k++) {
    const u = x + k * 6.26;
    b.add("truss", steel, u, underside + 0.25, z, d - 0.57, 1.24, 0.41, Math.PI / 2);
    for (const side of [-1, 1]) {
      b.box(0x606870, u, underside + 0.03, z + side * 6.85, 0.71, 0.23, 1.49);
      b.box(0xfff5db, u, underside, z + side * 6.85, 0.62, 0.04, 1.34, 0, "lantern");
    }
  }
}
