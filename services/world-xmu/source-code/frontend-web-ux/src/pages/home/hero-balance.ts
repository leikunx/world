import { Euler, Quaternion, Vector3, type Object3D } from "three";
import type { HeroGait } from "./hero-gait";

function joint(bone: Object3D) {
  return { bone, rest: bone.quaternion.clone(), sampled: bone.quaternion.clone() };
}

type Joint = ReturnType<typeof joint>;

export function heroBalance(hero: Object3D) {
  const hips = hero.getObjectByName("Pelvis");
  const chest = hero.getObjectByName("Torso") ?? hero.getObjectByName("Chest");
  const head = hero.getObjectByName("Head");
  if (!hips || !chest || !head) return;
  const pelvis = joint(hips);
  const torso = joint(chest);
  const neck = joint(head);
  const arms: {
    sign: number;
    upper: Joint;
    lower: Joint;
    hand: Joint;
    upperAxis: Vector3;
    lowerAxis: Vector3;
  }[] = [];
  for (const [side, sign] of [
    ["L", 1],
    ["R", -1],
  ] as const) {
    const shoulder = hero.getObjectByName("UpperArm_" + side);
    const elbow = hero.getObjectByName("Forearm_" + side);
    const wrist = hero.getObjectByName("Hand_" + side);
    if (
      !shoulder ||
      !elbow ||
      !wrist ||
      shoulder.parent !== chest ||
      elbow.parent !== shoulder ||
      wrist.parent !== elbow
    )
      return;
    // Aim along the actual child offsets. The two pilots have different rest
    // roll and slightly different proportions even within each arm pair.
    arms.push({
      sign,
      upper: joint(shoulder),
      lower: joint(elbow),
      hand: joint(wrist),
      upperAxis: elbow.position.clone().normalize().applyQuaternion(shoulder.quaternion),
      lowerAxis: wrist.position.clone().normalize().applyQuaternion(elbow.quaternion),
    });
  }

  const joints = [
    pelvis,
    torso,
    neck,
    ...arms.flatMap(({ upper, lower, hand }) => [upper, lower, hand]),
  ];
  const rotation = new Euler(0, 0, 0, "YXZ");
  const target = new Quaternion();
  const upperTarget = new Quaternion();
  const inverse = new Quaternion();
  const direction = new Vector3();
  let posed = false;

  function orient({ bone, rest }: Joint, pitch: number, yaw: number, roll: number, amount: number) {
    rotation.set(pitch, yaw, roll);
    bone.quaternion.slerp(target.setFromEuler(rotation).multiply(rest), amount);
  }

  function reset() {
    if (!posed) return;
    for (const { bone, sampled } of joints) bone.quaternion.copy(sampled);
    posed = false;
  }

  function pose(gait: HeroGait) {
    const { phase, walk, jog, sprint, launch, brake, turn, impact, support } = gait;
    // Carry the braking pose through the final plant while the Run clip fades.
    const weight = Math.max(gait.weight, 0.83 * brake);
    if (weight <= 0) return;
    for (const { bone, sampled } of joints) sampled.copy(bone.quaternion);
    posed = true;

    const p = phase * 2 * Math.PI;
    const stride = Math.cos(p);
    const turnLoad = Math.abs(turn);
    // Model +Z faces forward and +X is its left. Increasing game yaw turns
    // toward the model's right. The hip precedes the opposite shoulder.
    const hipYaw = -(0.083 * walk + 0.106 * jog + 0.128 * sprint) * stride - 0.051 * turn;
    const chestYaw = (0.182 * walk + 0.239 * jog + 0.296 * sprint) * stride - 0.072 * turn;
    const bank = 0.112 * turn - 0.032 * support;
    const hipPitch = 0.025 * jog + 0.053 * sprint + 0.067 * launch - 0.038 * brake;
    const chestPitch =
      0.051 * walk +
      0.151 * jog +
      0.241 * sprint +
      0.172 * launch -
      0.134 * brake +
      0.084 * impact * (1 - 0.65 * brake) -
      0.6 * hipPitch;
    orient(pelvis, hipPitch, hipYaw, 0.028 * turn - 0.043 * support, weight);
    orient(torso, chestPitch, chestYaw, bank, weight);
    orient(
      neck,
      -0.68 * (chestPitch + hipPitch),
      -0.62 * (hipYaw + chestYaw),
      -0.53 * bank,
      weight,
    );

    const amplitude = (0.31 * walk + 0.49 * jog + 0.68 * sprint) * (1 - 0.63 * brake);
    const swing = Math.cos(p - 0.12);
    const nominalFlex = 0.25 * walk + 0.83 * jog + 1.13 * sprint;
    const spread = 0.16 + 0.042 * walk + 0.15 * brake + 0.09 * turnLoad + 0.083 * impact;
    for (const { sign, upper, lower, hand, upperAxis, lowerAxis } of arms) {
      const drive = -sign * swing;
      const upperAngle = amplitude * drive - 0.036 + 0.1 * brake;
      direction.set(sign * spread, -Math.cos(upperAngle), Math.sin(upperAngle)).normalize();
      upperTarget.setFromUnitVectors(upperAxis, direction).multiply(upper.rest);
      upper.bone.quaternion.slerp(upperTarget, weight);

      const flex = nominalFlex + (0.07 + 0.07 * sprint) * drive + 0.12 * brake;
      const lowerAngle = upperAngle + flex;
      direction
        .set(sign * (spread - 0.17 - 0.06 * drive), -Math.cos(lowerAngle), Math.sin(lowerAngle))
        .normalize()
        .applyQuaternion(inverse.copy(upperTarget).invert());
      target.setFromUnitVectors(lowerAxis, direction).multiply(lower.rest);
      lower.bone.quaternion.slerp(target, weight);
      // The hands have no finger bones. Let the wrists trail the changing
      // arm angle while retaining the sculpted palm and its bind roll.
      orient(hand, 0.067 * sign * Math.sin(p), 0.035 * sign * drive, -0.026 * sign, weight);
    }
  }
  return { reset, pose };
}
