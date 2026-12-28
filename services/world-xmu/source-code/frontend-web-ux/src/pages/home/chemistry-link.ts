import type { Campus } from "./campus";
import { linkEntranceU, linkGuardU, linkTurnU } from "./chemistry-link-plan";
import {
  chemistryLinkSigns,
  linkEntrySign,
  linkReturnSign,
  linkSignDepth,
  linkSignGreen,
} from "./chemistry-link-signs";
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
  const { top } = hallFrame;
  const start = linkEntranceU;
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

  // The modelled end stays closed. Mark a level turning area and finish
  // the existing cross guard without narrowing the old walkable surface.
  const turningLength = linkGuardU - linkTurnU;
  c.box(linkTurnU + turningLength / 2, top, center, turningLength, 0.012, depth - 0.42, "#c6bbab");
  c.box(linkTurnU, top + 0.009, center, 0.085, 0.008, depth - 0.42, "#ac9166");
  rail(c, top, linkGuardU, center, depth - 0.24);
  c.box(linkGuardU, top + 0.086, center, 0.08, 0.172, depth - 0.24, railBase);

  c.box(linkEntrySign.u, top + 2.55, center, linkSignDepth, 0.31, 1.52, post);
  c.box(linkReturnSign.u, top + 2.545, center, linkSignDepth, 0.19, 1.1, post);
  for (const sign of [linkEntrySign, linkReturnSign]) {
    const { u, width, height } = sign;
    const y = top + sign.y;
    c.box(u, y, center, linkSignDepth, height, width, linkSignGreen);
    deck.wall(c, u, center, linkSignDepth, width, y - height / 2, y + height / 2);
  }
  chemistryLinkSigns(c);
}
