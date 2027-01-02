import * as T from "three";

// The pilots' bone axes follow Blender's local +Y, and their rolls differ.
// Use each bind axis to aim the segment while retaining its original roll.
export function legIK(thigh: T.Object3D, shin: T.Object3D, boot: T.Object3D) {
  const thighAxis = shin.position.clone().normalize();
  const shinAxis = boot.position.clone().normalize();
  const upper = shin.position.length();
  const lower = boot.position.length();
  const reach = upper + lower - 0.012;
  const folded = Math.sqrt(upper * upper + lower * lower + 2 * upper * lower * Math.cos(2.38));
  const thighRest = thigh.quaternion.clone();
  const shinRest = shin.quaternion.clone();
  const from = new T.Vector3();
  const to = new T.Vector3();
  const hip = new T.Vector3();
  const foot = new T.Vector3();
  const knee = new T.Vector3();
  const direction = new T.Vector3();
  const bend = new T.Vector3();
  const parentRotation = new T.Quaternion();
  const restRotation = new T.Quaternion();
  const rotate = new T.Quaternion();

  function aim(
    bone: T.Object3D,
    axis: T.Vector3,
    rest: T.Quaternion,
    start: T.Vector3,
    end: T.Vector3,
  ) {
    bone.parent!.getWorldQuaternion(parentRotation);
    restRotation.multiplyQuaternions(parentRotation, rest);
    from.copy(axis).applyQuaternion(restRotation);
    to.subVectors(end, start).normalize();
    rotate.setFromUnitVectors(from, to);
    bone.quaternion.copy(parentRotation.invert()).multiply(rotate).multiply(restRotation);
  }

  return {
    reach,
    folded,
    knee,
    ankle: foot,
    solve(
      target: T.Vector3,
      rotation: T.Quaternion,
      lateral: T.Vector3,
      outward: number,
      softness = 0,
    ) {
      thigh.getWorldPosition(hip);
      direction.subVectors(target, hip);
      let distance = direction.length();
      const stretch = reach - softness;
      if (distance > stretch) {
        distance =
          softness > 0
            ? stretch + softness * (1 - Math.exp((stretch - distance) / softness))
            : reach;
      }
      distance = Math.max(distance, folded);
      direction.normalize();
      if (direction.lengthSq() < 0.5) direction.set(0, -1, 0);
      foot.copy(hip).addScaledVector(direction, distance);
      // Bend forward for a hanging leg and up as the foot rises ahead of
      // the hip. Both directions belong to the same hip-relative plane.
      bend
        .crossVectors(direction, lateral)
        .addScaledVector(lateral, outward)
        .addScaledVector(direction, -outward * lateral.dot(direction));
      if (bend.lengthSq() < 1e-8) bend.set(0, 1, 0).addScaledVector(direction, -direction.y);
      bend.normalize();
      const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
      knee
        .copy(hip)
        .addScaledVector(direction, along)
        .addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)));
      aim(thigh, thighAxis, thighRest, hip, knee);
      aim(shin, shinAxis, shinRest, knee, foot);
      shin.getWorldQuaternion(parentRotation);
      boot.quaternion.copy(parentRotation.invert()).multiply(rotation);
      return foot;
    },
  };
}
