import type { Campus } from "./campus";

// West low wing, in the same local frame as the recessed glazing.
// Both reference views show a dark vertical panel and a recessed fascia.
export function softwareArcadeDetails(c: Pick<Campus, "box">) {
  // The frame spans the lip of the retained upper wall bands.
  c.box(-11.26, 7.36, 34.5, 0.64, 5.38, 3.15, "#343033");
  c.box(-11.59, 7.36, 34.5, 0.075, 5.18, 2.95, "#64333d");
  c.box(0.9, 3.27, 39.66, 16.2, 0.3, 0.12, "#333939");
}
