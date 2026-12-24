// Offline check on the actual assembled matrices. Sample opaque upright
// surfaces, excluding cut-out arches, vegetation and decorative strips.
// The guided journey and ray tests cover the open spaces and vaults.
import { Matrix4 } from "three";
import { airBase, allowed, initial, landOrFly, surface } from "../frontend-web-ux/src/navigation";
import { theta } from "../frontend-web-ux/src/site";
import type { Component } from "./assemblies";

export function auditClearance(parts: Component[]) {
  const local = new Matrix4().makeRotationY(theta);
  const solid = new Set(["block", "pillar", "column", "pier", "plinth", "jamb"]);
  let samples = 0;
  for (const part of parts) {
    if (!solid.has(part.shape)) continue;
    const m = new Matrix4().fromArray(part.matrix).premultiply(local).elements;
    const w = Math.hypot(m[0], m[1], m[2]),
      h = Math.hypot(m[4], m[5], m[6]),
      d = Math.hypot(m[8], m[9], m[10]);
    const top = m[13] + h / 2,
      low = m[13] - h / 2;
    if (Math.abs(m[5]) < 0.99 * h || w * h * d < 0.23) continue;
    function sample(u: number, v: number) {
      const x = m[12] + u * m[0] + v * m[8],
        z = m[14] + u * m[2] + v * m[10];
      const floor = surface(x, z);
      const walk = allowed(x, z);
      const occupied = walk && top > floor + 0.64 && low < floor + 1.76;
      const through =
        walk && low > floor + 1.76 && landOrFly({ ...initial(), x, z, altitude: 32, flying: true });
      // The flying player keeps one altitude datum across the lowered
      // field, the stairs and the upper court. Test an intersecting body.
      const altitude = Math.max(1, m[13] - airBase - 1);
      const flight = top > altitude + airBase && allowed(x, z, altitude);
      if (occupied || through || flight) {
        const action = occupied ? "walk" : through ? "land" : "fly";
        throw Error(
          "Can " +
            action +
            " through " +
            part.zone +
            " " +
            part.shape +
            " at " +
            x.toFixed(2) +
            ", " +
            z.toFixed(2) +
            " m, height " +
            low.toFixed(2) +
            "–" +
            top.toFixed(2) +
            " m",
        );
      }
      samples++;
    }
    sample(0, 0);
    if (w > 1.25) {
      sample(-0.37, 0);
      sample(0.37, 0);
    }
    if (d > 1.25) {
      sample(0, -0.37);
      sample(0, 0.37);
    }
  }
  return samples;
}
