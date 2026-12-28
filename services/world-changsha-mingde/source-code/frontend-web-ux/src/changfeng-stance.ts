import * as T from "three";

type Leg = { thigh: T.Object3D; shin: T.Object3D; boot: T.Object3D; sign: number };

function segment(bone: T.Object3D, child: T.Object3D) {
  return { bone, axis: child.position.clone().normalize(), rest: bone.quaternion.clone() };
}

// The stationary, level-ground part of Siming's heroLegs and legIK.
// Take the stance from the rig's bind geometry and leave the mixer clock alone.
export function changfengStance(rig: T.Object3D, pelvis: T.Object3D, legs: Leg[], gap: number) {
  rig.updateWorldMatrix(true, true);
  const inverse = rig.matrixWorld.clone().invert();
  const inverseRotation = rig.getWorldQuaternion(new T.Quaternion()).invert();
  const hipRest = pelvis.position.clone();
  const feet = legs.map(({ thigh, shin, boot, sign }) => {
    const ankle = boot.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
    const flat = boot.getWorldQuaternion(new T.Quaternion()).premultiply(inverseRotation);
    return {
      thigh: segment(thigh, shin),
      shin: segment(shin, boot),
      boot,
      sign,
      ankle,
      flat,
      upper: shin.position.length(),
      lower: boot.position.length(),
    };
  });
  const up = new T.Vector3(0, 1, 0);
  const origin = new T.Vector3();
  const lateral = new T.Vector3();
  const hip = new T.Vector3();
  const knee = new T.Vector3();
  const target = new T.Vector3();
  const direction = new T.Vector3();
  const bend = new T.Vector3();
  const heading = new T.Quaternion();
  const footRotation = new T.Quaternion();
  const parent = new T.Quaternion();
  const rest = new T.Quaternion();
  const turn = new T.Quaternion();
  const from = new T.Vector3();
  const to = new T.Vector3();

  function aim(joint: ReturnType<typeof segment>, start: T.Vector3, end: T.Vector3) {
    joint.bone.parent!.getWorldQuaternion(parent);
    rest.multiplyQuaternions(parent, joint.rest);
    from.copy(joint.axis).applyQuaternion(rest);
    to.subVectors(end, start).normalize();
    joint.bone.quaternion
      .copy(parent.invert())
      .multiply(turn.setFromUnitVectors(from, to))
      .multiply(rest);
  }

  return (floor: number) => {
    rig.getWorldPosition(origin);
    rig.getWorldQuaternion(heading);
    lateral.set(1, 0, 0).applyQuaternion(heading);
    pelvis.position.copy(hipRest).y += floor + gap - origin.y - 0.017;
    for (const { thigh, shin, boot, sign, ankle, flat, upper, lower } of feet) {
      footRotation.setFromAxisAngle(up, -sign * 0.047).premultiply(heading);
      target
        .set(-0.004 * sign, 0, ankle.y > 0.12 ? -0.043 : -0.041)
        .applyQuaternion(footRotation)
        .addScaledVector(lateral, sign * (Math.abs(ankle.x) + 0.022));
      target.x += origin.x;
      target.y = floor + gap + ankle.y;
      target.z += origin.z;

      thigh.bone.getWorldPosition(hip);
      direction.subVectors(target, hip);
      const distance = Math.min(direction.length(), upper + lower - 0.012);
      direction.normalize();
      target.copy(hip).addScaledVector(direction, distance);
      bend.crossVectors(direction, lateral).addScaledVector(lateral, sign * 0.13);
      bend.addScaledVector(direction, -sign * 0.13 * lateral.dot(direction)).normalize();
      const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
      knee.copy(hip).addScaledVector(direction, along);
      knee.addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)));
      aim(thigh, hip, knee);
      aim(shin, knee, target);
      boot.quaternion
        .copy(shin.bone.getWorldQuaternion(parent).invert())
        .multiply(footRotation)
        .multiply(flat);
    }
  };
}
