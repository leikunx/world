import { Quaternion, Vector3, type Object3D } from "three";
import { legIK as twoBoneIK } from "./hero-leg-ik";

export type DiningSeat = { y: number; seatY: number };

type Side = {
  sign: -1 | 1;
  ankle: Vector3;
  footForward: number;
  hand: Quaternion;
  flat: Quaternion;
  leg: ReturnType<typeof twoBoneIK>;
  arm: ReturnType<typeof twoBoneIK>;
};

function limb(
  hero: Object3D,
  side: "L" | "R",
  [first, second, last]: readonly [string, string, string],
) {
  const upper = hero.getObjectByName(first + side);
  const lower = hero.getObjectByName(second + side);
  const tip = hero.getObjectByName(last + side);
  if (upper && lower?.parent === upper && tip?.parent === lower) return { upper, lower, tip };
}

export function diningSitPose(hero: Object3D) {
  const pelvis = hero.getObjectByName("Pelvis");
  const torso = hero.getObjectByName("Torso") ?? hero.getObjectByName("Chest");
  const head = hero.getObjectByName("Head");
  if (!pelvis?.parent || !torso || !head) return;
  const pelvisParent = pelvis.parent;
  const worldRotation = new Quaternion();
  const parentRotation = new Quaternion();
  const targetRotation = new Quaternion();
  const bindBasis = hero.getWorldQuaternion(new Quaternion()).invert();
  const bindRotation = (bone: Object3D) =>
    bone.getWorldQuaternion(new Quaternion()).premultiply(bindBasis);
  const pelvisRest = bindRotation(pelvis);
  const torsoRest = torso.quaternion.clone();
  const headRest = head.quaternion.clone();
  const localX = new Vector3(1, 0, 0);
  const lean = new Quaternion().setFromAxisAngle(localX, 0.11);
  const look = new Quaternion().setFromAxisAngle(localX, -0.09);
  const lateral = new Vector3();
  const elbowPlane = new Vector3();
  const target = new Vector3();
  const sides: Side[] = [];
  const bones = [pelvis, torso, head];
  for (const [side, sign] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const leg = limb(hero, side, ["Thigh_", "Shin_", "Boot_"]);
    const arm = limb(hero, side, ["UpperArm_", "Forearm_", "Hand_"]);
    if (!leg || !arm) return;
    const ankle = hero.worldToLocal(leg.tip.getWorldPosition(new Vector3()));
    const shinOverThigh = leg.tip.position.length() - leg.lower.position.length();
    const handRest = bindRotation(arm.tip);
    const fingers = new Vector3(0, 1, 0).applyQuaternion(handRest);
    const hand = new Quaternion()
      .setFromUnitVectors(fingers, new Vector3(-sign * 0.12, -0.23, 1).normalize())
      .multiply(handRest);
    sides.push({
      sign,
      ankle,
      footForward: 0.39 + 0.72 * Math.max(0, shinOverThigh - 0.055),
      hand,
      flat: bindRotation(leg.tip),
      leg: twoBoneIK(leg.upper, leg.lower, leg.tip),
      arm: twoBoneIK(arm.upper, arm.lower, arm.tip),
    });
    bones.push(leg.upper, leg.lower, leg.tip, arm.upper, arm.lower, arm.tip);
  }
  const samples = bones.map((bone) => ({ bone, rotation: bone.quaternion.clone() }));
  const pelvisPosition = pelvis.position.clone();
  let posed = false;

  const reset = () => {
    if (!posed) return;
    pelvis.position.copy(pelvisPosition);
    for (const { bone, rotation } of samples) bone.quaternion.copy(rotation);
    posed = false;
  };

  const pose = (seat: DiningSeat) => {
    if (!posed) {
      pelvisPosition.copy(pelvis.position);
      for (const { bone, rotation } of samples) rotation.copy(bone.quaternion);
      posed = true;
    }
    hero.getWorldQuaternion(worldRotation);
    lateral.copy(localX).applyQuaternion(worldRotation);
    elbowPlane.copy(lateral).negate();
    // The seat is defined at the model's cushion top. Anchor the hips
    // independently of the small standing-camera offset and Idle sway.
    hero.localToWorld(target.set(0, 0, -0.03));
    target.y = seat.seatY + 0.1;
    pelvis.position.copy(pelvisParent.worldToLocal(target));
    pelvis.quaternion
      .copy(pelvisParent.getWorldQuaternion(parentRotation).invert())
      .multiply(worldRotation)
      .multiply(pelvisRest);
    torso.quaternion.copy(lean).multiply(torsoRest);
    head.quaternion.copy(look).multiply(headRest);
    for (const side of sides) {
      hero.localToWorld(target.set(side.ankle.x + 0.035 * side.sign, 0, side.footForward));
      target.y = seat.y + side.ankle.y + 0.008;
      side.leg.solve(
        target,
        targetRotation.copy(worldRotation).multiply(side.flat),
        lateral,
        0.08 * side.sign,
      );

      // The hands rest along the thighs, leaving the near edge of the
      // tabletop clear. The elbow bends back and out beside the torso.
      hero.localToWorld(target.set(0.175 * side.sign, 0, 0.115));
      target.y = seat.seatY + 0.205;
      side.arm.solve(
        target,
        targetRotation.copy(worldRotation).multiply(side.hand),
        elbowPlane,
        -0.38 * side.sign,
      );
    }
  };

  return { reset, pose };
}
