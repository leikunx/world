import type { Campus } from "./campus";
import { hallFrame, hallLinkEnd, hallPoint, hallStairs } from "./chemistry-plan";
import { terrainHeight } from "./relief";
import { rail } from "./stairwell";
import { walks } from "./walk-surfaces";

const stone = "#b9b3a7";
const post = "#c4c1b6";
const roof = "#777971";
const railBase = "#a6a298";
const deckThickness = 0.32;
const soffit = 2.66;
const floor = 2;

// The hall's +u doorway joins the second-floor deck. Ground beneath it
// continues to use the ordinary terrain surface and has its own clearance.
export function chemistryLink(c: Campus) {
  const { width, top } = hallFrame;
  const start = width / 2;
  const end = hallLinkEnd;
  const span = end - start;
  const middle = (start + end) / 2;
  const depth = hallStairs.landingFront;
  const center = depth / 2;
  const ceiling = top + soffit;
  const deck = walks(c);

  c.box(middle, top - deckThickness / 2, center, span, deckThickness, depth, stone);
  deck.landing(c, middle, center, span, depth, top, floor);
  const { rooftop } = c;
  c.rooftop = true;
  c.box(middle, ceiling + 0.095, center, span, 0.19, depth + 0.34, roof);
  c.box(middle, ceiling - 0.013, center, span, 0.026, depth + 0.39, "#a8a59c");
  c.rooftop = rooftop;
  deck.wall(c, middle, center, span, depth + 0.34, ceiling, ceiling + 0.19);

  for (const v of [0.18, depth - 0.18]) {
    rail(c, top, middle, v, span, true);
    c.box(middle, top + 0.112, v, span, 0.224, 0.159, railBase);

    for (const u of [start + 0.22, 17.4, 22.5, 27.6, 32.7, 37.8, 42.9, end - 0.24]) {
      c.box(u, (top + ceiling) / 2, v, 0.18, soffit, 0.18, post);
      deck.wall(c, u, v, 0.18, 0.18, top, ceiling);
    }
    // Span the road crossing at u≈24 between the piers at 19.6 and 28.8.
    for (const u of [14.1, 19.6, 28.8, 35.2, 41.2, 47.3]) {
      const { x, z } = hallPoint(u, v);
      const bottom = terrainHeight(x, z) - 0.18;
      const underside = top - deckThickness;
      c.support(u, (bottom + underside) / 2, v, 0.34, underside - bottom, 0.34, post);
      deck.wall(c, u, v, 0.34, 0.34, bottom, underside);
    }
  }

  // Give the outside end a finished guard at the neighboring facade.
  rail(c, top, end - 0.07, center, depth - 0.24);
}
