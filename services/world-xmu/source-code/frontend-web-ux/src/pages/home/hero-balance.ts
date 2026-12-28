import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { HeroGait } from "./hero-gait";

function joint(bone: Object3D) {
  return { bone, rest: bone.quaternion.clone(), sampled: bone.quaternion.clone() };
}

type Joint = ReturnType<typeof joint>;
type ArmJoint = Joint & { relaxed: Quaternion };

const swingLag = 0.12;
const swingCos = Math.cos(swingLag);
const swingSin = Math.sin(swingLag);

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
    upper: ArmJoint;
    lower: ArmJoint;
    hand: ArmJoint;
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
    const upper = joint(shoulder);
    const lower = joint(elbow);
    const hand = joint(wrist);
    const upperAxis = elbow.position.clone().normalize().applyQuaternion(upper.rest);
    const lowerAxis = wrist.position.clone().normalize().applyQuaternion(lower.rest);
    const relaxedUpper = new Quaternion()
      .setFromUnitVectors(upperAxis, new Vector3(sign * 0.115, -1, -0.025).normalize())
      .multiply(upper.rest);
    const relaxedLower = new Quaternion()
      .setFromUnitVectors(
        lowerAxis,
        new Vector3(-sign * 0.045, -1, 0.22)
          .normalize()
          .applyQuaternion(relaxedUpper.clone().conjugate()),
      )
      .multiply(lower.rest);
    const relaxedHand = new Quaternion()
      .setFromEuler(new Euler(0.035, 0.06 * sign, -0.025 * sign))
      .multiply(hand.rest);
    arms.push({
      sign,
      upper: { ...upper, relaxed: relaxedUpper },
      lower: { ...lower, relaxed: relaxedLower },
      hand: { ...hand, relaxed: relaxedHand },
      upperAxis,
      lowerAxis,
    });
  }

  const bodyJoints = [pelvis, torso, neck];
  const armJoints = arms.flatMap(({ upper, lower, hand }) => [upper, lower, hand]);
  const rotation = new Euler(0, 0, 0, "YXZ");
  const target = new Quaternion();
  const inverse = new Quaternion();
  const direction = new Vector3();
  let bodyPosed = false;
  let armsPosed = false;

  function orient({ bone, rest }: Joint, pitch: number, yaw: number, roll: number, amount: number) {
    rotation.set(pitch, yaw, roll);
    bone.quaternion.slerp(target.setFromEuler(rotation).multiply(rest), amount);
  }

  function reset() {
    if (bodyPosed) {
      for (const { bone, sampled } of bodyJoints) bone.quaternion.copy(sampled);
      bodyPosed = false;
    }
    if (armsPosed) {
      for (const { bone, sampled } of armJoints) bone.quaternion.copy(sampled);
      armsPosed = false;
    }
  }

  function pose(gait: HeroGait) {
    const { phase, walk, jog, sprint, launch, turn, impact, support } = gait;
    const reversal = gait.reversal ?? 0;
    const brake = Math.max(gait.brake, 0.65 * reversal);
    const turnLoad = Math.abs(turn);
    // Keep balancing through the final plant and turns from a standstill.
    const weight = Math.max(gait.weight, 0.83 * brake, 0.44 * turnLoad);
    const relaxed = 0.76 * (1 - weight) * (1 - MathUtils.smoothstep(gait.speed, 0.05, 0.38));
    if (weight <= 0 && relaxed <= 0) return;
    for (const { bone, sampled, relaxed: rest } of armJoints) {
      sampled.copy(bone.quaternion);
      if (relaxed > 0) bone.quaternion.slerp(rest, relaxed);
    }
    armsPosed = true;
    if (weight <= 0) return;
    for (const { bone, sampled } of bodyJoints) sampled.copy(bone.quaternion);
    bodyPosed = true;

    const grade = (gait.grade ?? 0) * MathUtils.smoothstep(gait.speed, 0.16, 1.2);
    const ascent = Math.max(0, grade);
    const descent = Math.max(0, -grade);
    const strideWeight = MathUtils.smoothstep(gait.speed, 0.06, 0.85);
    const p = phase * 2 * Math.PI;
    const stride = Math.cos(p);
    const recovery = Math.sin(p);
    // Model +Z faces forward and +X is its left. Increasing game yaw turns
    // toward the model's right. The turning hip leads the shoulder.
    const hipYaw =
      -(0.083 * walk + 0.106 * jog + 0.128 * sprint + 0.015 * ascent) * stride * strideWeight -
      0.103 * turn;
    const chestYaw =
      (0.182 * walk + 0.239 * jog + 0.296 * sprint + 0.063 * ascent + 0.027 * descent) *
        stride *
        strideWeight +
      (0.104 + 0.042 * reversal) * turn;
    const bank = 0.112 * turn - 0.045 * support;
    const hipPitch =
      0.025 * jog +
      0.053 * sprint +
      0.067 * launch -
      0.038 * brake +
      0.076 * ascent -
      0.025 * descent;
    const chestPitch =
      0.051 * walk +
      0.151 * jog +
      0.241 * sprint +
      0.172 * launch -
      0.134 * brake +
      0.084 * impact * (1 - 0.65 * brake) -
      0.6 * hipPitch +
      0.112 * ascent -
      0.075 * descent;
    orient(pelvis, hipPitch, hipYaw, 0.028 * turn - 0.043 * support, weight);
    orient(torso, chestPitch, chestYaw, bank, weight);
    orient(
      neck,
      -0.68 * (chestPitch + hipPitch),
      -0.62 * (hipYaw + chestYaw),
      -0.53 * bank,
      weight,
    );

    const amplitude =
      (0.31 * walk + 0.49 * jog + 0.68 * sprint + 0.15 * ascent + 0.078 * descent) *
      strideWeight *
      (1 - 0.63 * brake);
    const swing = stride * swingCos + recovery * swingSin;
    const nominalFlex = 0.25 * walk + 0.83 * jog + 1.13 * sprint + 0.13 * ascent + 0.09 * descent;
    const spread =
      0.16 +
      0.042 * walk +
      0.15 * brake +
      0.09 * turnLoad +
      0.083 * impact +
      0.08 * descent +
      0.055 * reversal;
    for (const { sign, upper, lower, hand, upperAxis, lowerAxis } of arms) {
      const drive = -sign * swing;
      // Open the outside arm during a pivot while the hips turn under the chest.
      const outside = sign * turn;
      const width = spread + 0.058 * outside;
      const upperAngle =
        amplitude * drive - 0.036 + 0.1 * brake + 0.05 * ascent + 0.035 * descent + 0.1 * outside;
      direction.set(sign * width, -Math.cos(upperAngle), Math.sin(upperAngle)).normalize();
      target.setFromUnitVectors(upperAxis, direction).multiply(upper.rest);
      upper.bone.quaternion.slerp(target, weight);

      const flex = nominalFlex + (0.07 + 0.07 * sprint) * drive * strideWeight + 0.12 * brake;
      const lowerAngle = upperAngle + flex;
      direction
        .set(
          sign * (width - 0.17 - 0.06 * drive * strideWeight),
          -Math.cos(lowerAngle),
          Math.sin(lowerAngle),
        )
        .normalize()
        .applyQuaternion(inverse.copy(upper.bone.quaternion).conjugate());
      target.setFromUnitVectors(lowerAxis, direction).multiply(lower.rest);
      lower.bone.quaternion.slerp(target, weight);
      // The hands have no finger bones. Let the wrists trail the changing
      // arm angle while retaining the sculpted palm and its bind roll.
      orient(
        hand,
        0.067 * sign * recovery * strideWeight,
        0.035 * sign * drive * strideWeight,
        -0.026 * sign,
        weight,
      );
    }
  }
  return { reset, pose };
}
