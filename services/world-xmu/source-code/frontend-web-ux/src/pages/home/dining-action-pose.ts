import { MathUtils, Quaternion, Vector3, type Object3D } from "three";
import { legIK as twoBoneIK } from "./hero-leg-ik";

export type DiningAction = {
  heldTray?: Object3D;
  tableTray?: Object3D;
  eating?: number;
  bottle?: Object3D;
  drinkProgress?: number;
};

const up = new Vector3(0, 1, 0);
const forward = new Vector3(0, 0, 1);
const across = new Vector3(1, 0, 0);
const spoonTip = 0.13;
const bottleGrip = 0.1;
const bottleRim = 0.205;
const wristToPalm = 0.046;

export function diningActionPose(hero: Object3D) {
  const head = hero.getObjectByName("Head");
  const torso = hero.getObjectByName("Torso") ?? hero.getObjectByName("Chest");
  if (!head || !torso) return;
  const inverseBind = hero.getWorldQuaternion(new Quaternion()).invert();
  function arm(side: "L" | "R") {
    const upper = hero.getObjectByName("UpperArm_" + side);
    const lower = hero.getObjectByName("Forearm_" + side);
    const hand = hero.getObjectByName("Hand_" + side);
    if (!upper || lower?.parent !== upper || hand?.parent !== lower) return;
    const handBind = hand.getWorldQuaternion(new Quaternion()).premultiply(inverseBind);
    const fingers = up.clone().applyQuaternion(handBind);
    const samples = [upper, lower, hand].map((bone) => ({
      bone,
      rotation: bone.quaternion.clone(),
    }));
    return { upper, hand, handBind, samples, fingers, ik: twoBoneIK(upper, lower, hand) };
  }
  const left = arm("L");
  const right = arm("R");
  if (!left || !right) return;

  const arms = [left, right] as const;
  const samples = [
    { bone: torso, rotation: torso.quaternion.clone() },
    ...left.samples,
    ...right.samples,
  ];
  const basis = new Quaternion();
  const wristRotation = new Quaternion();
  const propRotation = new Quaternion();
  const parentRotation = new Quaternion();
  const restRotation = new Quaternion();
  const leanRotation = new Quaternion();
  const target = new Vector3();
  const fingerDirection = new Vector3();
  const elbowPlane = new Vector3();
  const propOrigin = new Vector3();
  const restPoint = new Vector3();
  const mouth = new Vector3();
  const handPoint = new Vector3();
  const grip = new Vector3();
  const axis = new Vector3();
  const shoulder = new Vector3();
  const spoonPosition = new Vector3();
  const spoonRotation = new Quaternion();
  let animatedSpoon: Object3D | undefined;
  let openCap: Object3D | undefined;
  let posed = false;

  function reset() {
    if (posed) {
      for (const { bone, rotation } of samples) bone.quaternion.copy(rotation);
      posed = false;
    }
    if (animatedSpoon) {
      animatedSpoon.position.copy(spoonPosition);
      animatedSpoon.quaternion.copy(spoonRotation);
      animatedSpoon = undefined;
    }
    if (openCap) {
      openCap.visible = true;
      openCap = undefined;
    }
  }

  function place(object: Object3D, position: Vector3, rotation: Quaternion) {
    object.position.copy(position);
    object.quaternion.copy(rotation);
    if (object.parent) {
      object.parent.worldToLocal(object.position);
      object.quaternion.premultiply(object.parent.getWorldQuaternion(parentRotation).invert());
    }
  }

  function palm(
    limb: NonNullable<typeof right>,
    center: Vector3,
    fingers: Vector3,
    side: number,
    contact = 1,
  ) {
    const { handBind, hand, ik } = limb;
    fingers.normalize();
    wristRotation.setFromUnitVectors(limb.fingers, fingers).multiply(handBind).premultiply(basis);
    fingerDirection.copy(fingers).applyQuaternion(basis);
    target.copy(center).addScaledVector(fingerDirection, -wristToPalm);
    ik.solve(target, wristRotation, elbowPlane, -0.56 * side);
    if (contact < 1) {
      for (const { bone, rotation } of limb.samples) bone.quaternion.slerp(rotation, 1 - contact);
    }
    return hand
      .getWorldPosition(handPoint)
      .addScaledVector(
        fingerDirection.copy(up).applyQuaternion(hand.getWorldQuaternion(wristRotation)),
        wristToPalm,
      );
  }

  function lips() {
    head!.getWorldPosition(mouth);
    return mouth.add(axis.set(0, 0.027, 0.091).applyQuaternion(basis));
  }

  function carryTray(tray: Object3D, viewYaw?: number) {
    if (viewYaw !== undefined) {
      propRotation.setFromAxisAngle(up, Math.PI - viewYaw);
      hero.getWorldPosition(propOrigin);
      propOrigin.add(axis.set(0, 1.335, 0.64).applyQuaternion(propRotation));
      place(tray, propOrigin, propRotation);
      return;
    }
    left!.upper.getWorldPosition(shoulder).lerp(right!.upper.getWorldPosition(target), 0.5);
    propOrigin.copy(shoulder).add(axis.set(0, -0.245, 0.27).applyQuaternion(basis));
    place(tray, propOrigin, basis);
    for (const [index, limb] of arms.entries()) {
      const side = index === 0 ? 1 : -1;
      grip.copy(propOrigin).add(axis.set(side * 0.205, 0.008, -0.071).applyQuaternion(basis));
      palm(limb, grip, axis.set(-side * 0.52, 0.05, 1), side);
    }
  }

  function eat(tray: Object3D, progress: number) {
    const spoon = tray.getObjectByName("furong-meal-spoon");
    if (!spoon) return;
    const reach =
      MathUtils.smoothstep(progress, 0, 0.22) * (1 - MathUtils.smoothstep(progress, 0.82, 1));
    const lift =
      MathUtils.smoothstep(progress, 0.22, 0.5) * (1 - MathUtils.smoothstep(progress, 0.63, 0.82));
    if (reach === 0) return;
    torso!.quaternion.premultiply(leanRotation.setFromAxisAngle(across, 0.42 * reach * (1 - lift)));
    spoon.getWorldPosition(restPoint);
    spoon.getWorldQuaternion(restRotation);
    lips();
    axis.set(0.185, 0.06, -1).normalize();
    propRotation.setFromUnitVectors(forward, axis).premultiply(basis);
    grip
      .copy(mouth)
      .addScaledVector(axis.applyQuaternion(basis), -spoonTip)
      .lerp(restPoint, 1 - lift);
    grip.y += 0.04 * Math.sin(Math.PI * lift);
    const placed = palm(right!, grip, axis.set(0.36, -0.18, 1 - 2 * lift), -1, reach);
    if (lift > 0) {
      animatedSpoon = spoon;
      spoonPosition.copy(spoon.position);
      spoonRotation.copy(spoon.quaternion);
      propRotation.slerp(restRotation, 1 - lift);
      propOrigin.copy(restPoint).lerp(placed, MathUtils.smoothstep(lift, 0, 0.22));
      place(spoon, propOrigin, propRotation);
    }
  }

  function water(bottle: Object3D, progress?: number, viewYaw?: number) {
    if (viewYaw !== undefined && progress === undefined) {
      propRotation.setFromAxisAngle(up, Math.PI - viewYaw);
      hero.getWorldPosition(propOrigin);
      propOrigin.add(axis.set(-0.19, 1.25, 0.58).applyQuaternion(propRotation));
      place(bottle, propOrigin, propRotation);
      return;
    }
    right!.upper.getWorldPosition(shoulder);
    grip.copy(shoulder).add(axis.set(0.011, -0.205, 0.245).applyQuaternion(basis));
    const lift =
      progress === undefined
        ? 0
        : MathUtils.smoothstep(progress, 0.05, 0.46) *
          (1 - MathUtils.smoothstep(progress, 0.65, 0.94));
    lips();
    axis.set(0.15 * lift, 1 - 1.13 * lift, -lift).normalize();
    propRotation.setFromUnitVectors(up, axis).premultiply(basis);
    target.copy(mouth).addScaledVector(axis.applyQuaternion(basis), -(bottleRim - bottleGrip));
    grip.lerp(target, lift).add(axis.set(-0.023, 0, 0).applyQuaternion(basis));
    const placed = palm(right!, grip, axis.set(0.26, 0.08, 1 - 1.65 * lift), -1);
    propOrigin
      .copy(placed)
      .add(axis.set(0.023, 0, 0).applyQuaternion(basis))
      .addScaledVector(axis.copy(up).applyQuaternion(propRotation), -bottleGrip);
    place(bottle, propOrigin, propRotation);
    if (progress !== undefined && progress > 0.12 && progress < 0.91) {
      const cap = bottle.getObjectByName("furong6-water-cap");
      if (cap?.visible) {
        cap.visible = false;
        openCap = cap;
      }
    }
  }

  function pose(action: DiningAction | undefined, viewYaw?: number) {
    reset();
    if (!action) return;
    const { heldTray, tableTray, eating, bottle, drinkProgress } = action;
    if (!(heldTray || (tableTray && eating !== undefined) || bottle)) return;
    for (const { bone, rotation } of samples) rotation.copy(bone.quaternion);
    posed = true;
    hero.getWorldQuaternion(basis);
    elbowPlane.copy(across).negate().applyQuaternion(basis);
    if (heldTray) carryTray(heldTray, viewYaw);
    else if (tableTray && eating !== undefined) eat(tableTray, eating);
    else if (bottle) water(bottle, drinkProgress, viewYaw);
  }

  return { reset, pose };
}
