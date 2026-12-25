import * as T from "three";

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
    sign: side === "L" ? 1 : -1,
  }));
  const saved = [pelvis, chest, ...legs.flatMap((l) => [l.thigh, l.shin, l.boot, l.arm])].map(
    (node) => ({ node, p: new T.Vector3(), q: new T.Quaternion() }),
  );
  let changed = false;
  function restore() {
    if (!changed) return;
    for (const { node, p, q } of saved) {
      node.position.copy(p);
      node.quaternion.copy(q);
    }
    changed = false;
  }
  function apply(compression: number) {
    if (!compression) return;
    for (const { node, p, q } of saved) {
      p.copy(node.position);
      q.copy(node.quaternion);
    }
    changed = true;
    // As weight reaches the legs both knees flex
    // forward, the torso counters and the sole stays level. Use the actual
    // lengths on the loaded skeleton, including unequal upper and lower legs.
    const flex = 0.61 * compression;
    const upper = legs[0]!.shin.position.length(),
      lower = legs[0]!.boot.position.length();
    const shin = Math.asin((upper * Math.sin(flex)) / lower);
    pelvis.position.y -= upper * (1 - Math.cos(flex)) + lower * (1 - Math.cos(shin));
    chest.rotateX(0.24 * compression);
    for (const l of legs) {
      l.thigh.rotateX(-flex);
      l.shin.rotateX(flex + shin);
      l.boot.rotateX(-shin);
      l.arm.rotateZ(l.sign * 0.3 * compression);
    }
  }
  return { restore, apply };
}
