import * as T from "three";

// The arm bones point along their local Y axes, but each costume has a different
// bone roll. Aim in chest space and preserve the original twist of each joint.
export function greeting(model: T.Group) {
  const arm = model.getObjectByName("UpperArm_R");
  const fore = model.getObjectByName("Forearm_R");
  const hand = model.getObjectByName("Hand_R");
  if (!arm || !fore || !hand) return;
  function aim(rest: T.Quaternion, direction: T.Vector3) {
    const axis = new T.Vector3(0, 1, 0).applyQuaternion(rest).normalize();
    return new T.Quaternion().setFromUnitVectors(axis, direction.normalize()).multiply(rest);
  }
  const raised = aim(arm.quaternion, new T.Vector3(-0.25, 0.06, 0.125));
  const upright = aim(
    fore.quaternion,
    new T.Vector3(0.03, 0.22, 0.04).applyQuaternion(raised.clone().invert()),
  );
  const palm = hand.quaternion.clone();
  const axis = new T.Vector3(0, 0, 1).applyQuaternion(raised.clone().invert());
  const wristAxis = axis.clone().applyQuaternion(upright.clone().invert());
  const tilt = new T.Quaternion();
  const joints = [arm, fore, hand].map((bone) => ({ bone, base: bone.quaternion.clone() }));
  let applied = false;
  return {
    // Restore even constant AnimationMixer tracks before each new sample.
    reset() {
      if (!applied) return;
      for (const { bone, base } of joints) bone.quaternion.copy(base);
      applied = false;
    },
    wave(seconds: number) {
      if (seconds <= 0 || seconds >= 2) return;
      for (const { bone, base } of joints) base.copy(bone.quaternion);
      applied = true;
      const strength =
        T.MathUtils.smoothstep(seconds, 0, 0.38) * (1 - T.MathUtils.smoothstep(seconds, 1.52, 2));
      const swing = (seconds - 0.38) * Math.PI * 3.6;
      arm.quaternion.slerp(raised, strength);
      fore.quaternion.slerp(
        tilt.setFromAxisAngle(axis, 0.31 * Math.sin(swing)).multiply(upright),
        strength,
      );
      hand.quaternion.slerp(
        tilt.setFromAxisAngle(wristAxis, 0.24 * Math.sin(swing - 0.55)).multiply(palm),
        strength,
      );
    },
  };
}
