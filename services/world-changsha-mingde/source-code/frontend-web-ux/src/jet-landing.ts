import * as T from "three";
import type { AirPose } from "./flight-transition";

// Work in the rig's own frame. Save the mixer output each frame, then restore
// it before the next sample so no offsets accumulate during a stalled frame.
export function jetLanding(root: T.Group) {
  const bone = (id: string) => root.getObjectByName(id)!;
  const pelvis = bone("Pelvis");
  const chest = bone("Chest");
  const legs = ["L", "R"].map((side) => ({
    thigh: bone("Thigh_" + side),
    shin: bone("Shin_" + side),
    boot: bone("Boot_" + side),
    arm: bone("UpperArm_" + side),
    wing: bone("Wing_" + side),
    vane: bone("Vane_" + side),
    jet: bone("Jet_" + side),
    sign: side === "L" ? 1 : -1,
  }));
  const saved = [
    pelvis,
    chest,
    ...legs.flatMap((l) => [l.thigh, l.shin, l.boot, l.arm, l.wing, l.vane, l.jet]),
  ].map((node) => ({ node, p: new T.Vector3(), q: new T.Quaternion() }));
  let changed = false;
  function restore() {
    if (!changed) return;
    for (const { node, p, q } of saved) {
      node.position.copy(p);
      node.quaternion.copy(q);
    }
    changed = false;
  }
  function apply(input?: AirPose) {
    if (!input) return;
    for (const { node, p, q } of saved) {
      p.copy(node.position);
      q.copy(node.quaternion);
    }
    changed = true;
    const { compression, flare, thrust } = input;
    // Brake with splayed vanes. As weight reaches the legs both knees flex
    // forward, the torso counters and the sole stays level. Use the actual
    // lengths on the loaded skeleton, including unequal upper and lower legs.
    const flex = 0.61 * compression + 0.18 * flare;
    const upper = legs[0]!.shin.position.length(),
      lower = legs[0]!.boot.position.length();
    const shin = Math.asin((upper * Math.sin(flex)) / lower);
    pelvis.position.y -= upper * (1 - Math.cos(flex)) + lower * (1 - Math.cos(shin));
    chest.rotateX(0.24 * compression - 0.09 * flare);
    for (const l of legs) {
      l.thigh.rotateX(-flex);
      l.shin.rotateX(flex + shin);
      l.boot.rotateX(-shin);
      l.arm.rotateZ(l.sign * (0.3 * compression + 0.12 * flare));
      l.wing.rotateY(l.sign * 0.29 * flare);
      l.vane.rotateY(-l.sign * 0.29 * flare);
      l.jet.rotateZ(l.sign * 0.15 * thrust);
    }
  }
  return { restore, apply };
}
