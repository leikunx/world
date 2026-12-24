import type { Pose } from "./places";
import type { Venue } from "./interior";

// The two library entrances and the arena forecourt use campus coordinates.
// A visit uses local coordinates and must never replace a saved outdoor pose.
export function venueAt(p: Pose): Venue | undefined {
  if (p.mode !== "walk") return;
  if (Math.abs(p.x + 67) < 16 && p.z > 119 && p.z < 174) return "library";
  if (Math.abs(p.x + 78) < 15 && p.z > -4 && p.z < 24) return "library";
  if (Math.abs(p.x + 142) < 13 && p.z > -534 && p.z < -482) return "arena";
}
