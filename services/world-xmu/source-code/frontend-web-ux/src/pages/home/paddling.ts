import type { Paddle } from "@libraries/xmu-multiplayer/protocol";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { legIK as twoBoneIK } from "./hero-leg-ik";
import { modelBytes } from "./model-transfer";

export type PaddleRig = ReturnType<typeof paddleRig>;

export async function loadPaddle(id: Paddle) {
  const bytes = await modelBytes(id + ".glb");
  const { scene } = await new GLTFLoader().parseAsync(bytes, "/assets/");
  if (!scene.getObjectByName("Hull") || !scene.getObjectByName("Paddle"))
    throw Error("Incomplete watercraft " + id);
  return (hero: T.Group) => paddleRig(hero, scene.clone(), id);
}

// A rider may board halfway through any animation. Recover the neutral
// transforms from the skin, independently of the current mixer frame.
function bindPose(hero: T.Group) {
  const bind = new Map<T.Object3D, T.Matrix4>();
  hero.traverse((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh)) return;
    const { bones, boneInverses } = mesh.skeleton;
    bones.forEach((bone, i) => {
      if (!bind.has(bone)) bind.set(bone, boneInverses[i]!.clone().invert());
    });
  });
  const joints = [];
  const scale = new T.Vector3();
  for (const [bone, matrix] of bind) {
    if (
      !/^(Pelvis|Torso|Chest|Head|(?:UpperArm|Forearm|Hand|Thigh|Shin|Boot)_[LR])$/.test(bone.name)
    )
      continue;
    const rotation = bone.quaternion.clone();
    const position = bone.position.clone();
    const parent = bind.get(bone.parent!);
    if (parent)
      parent.clone().invert().multiply(matrix).decompose(bone.position, bone.quaternion, scale);
    joints.push({
      bone,
      rotation,
      position,
      rest: bone.quaternion.clone(),
      origin: bone.position.clone(),
    });
  }
  return { joints, bind };
}

export function paddleRig(hero: T.Group, group: T.Group, id: Paddle) {
  const board = id === "sup";
  const shaft = group.getObjectByName("Paddle")!;
  const { joints, bind } = bindPose(hero);
  let posed = true;
  function reset() {
    if (!posed) return;
    for (const j of joints) {
      j.bone.quaternion.copy(j.rotation);
      j.bone.position.copy(j.position);
    }
    posed = false;
  }
  const joint = (name: string) => hero.getObjectByName(name)!;
  const pelvis = joint("Pelvis");
  const torso = joint("Torso") ?? joint("Chest");
  const head = joint("Head");
  const hips = new T.Vector3().setFromMatrixPosition(bind.get(pelvis)!);
  const hipRotation = new T.Quaternion().setFromRotationMatrix(bind.get(pelvis)!);
  const sides = (["L", "R"] as const).map((side, index) => {
    const sign = index ? 1 : -1;
    const arm = joint("UpperArm_" + side);
    const hand = joint("Hand_" + side);
    const boot = joint("Boot_" + side);
    const ankle = new T.Vector3().setFromMatrixPosition(bind.get(boot)!);
    const wrist = new T.Quaternion().setFromRotationMatrix(bind.get(hand)!);
    const fingers = new T.Vector3(0, 1, 0).applyQuaternion(wrist);
    const grasp = new T.Vector3(sign * 0.12, board && !index ? 0.19 : -0.2, 1).normalize();
    wrist.premultiply(new T.Quaternion().setFromUnitVectors(fingers, grasp));
    return {
      sign,
      ankle,
      wrist,
      shoulder: arm,
      centre: new T.Vector3(),
      grip: board ? (sign === -1 ? -0.98 : -0.425) : sign * 0.318,
      shoe: new T.Quaternion().setFromRotationMatrix(bind.get(boot)!),
      arm: twoBoneIK(arm, joint("Forearm_" + side), hand),
      leg: twoBoneIK(joint("Thigh_" + side), joint("Shin_" + side), boot),
    };
  });
  reset();
  const axis = new T.Vector3();
  const along = new T.Vector3();
  const target = new T.Vector3();
  const lateral = new T.Vector3();
  const elbow = new T.Vector3();
  const rotation = new T.Quaternion();
  const facing = new T.Quaternion();
  const basis = new T.Matrix4();
  const up = new T.Vector3(0, 1, 0);
  const halfTurn = new T.Quaternion().setFromAxisAngle(up, Math.PI);
  const footPitch = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), board ? 0 : -0.97);
  let phase = 0,
    time = 0,
    effort = 0;
  function pose(speed: number, dt: number, offset: number) {
    reset();
    for (const j of joints) {
      j.rotation.copy(j.bone.quaternion);
      j.position.copy(j.bone.position);
      j.bone.quaternion.copy(j.rest);
      j.bone.position.copy(j.origin);
    }
    posed = true;
    time += dt;
    const travel = Math.abs(speed);
    effort = T.MathUtils.damp(effort, T.MathUtils.smoothstep(travel, 0.03, 1.2), 10, dt);
    if (effort < 0.001) effort = 0;
    phase += dt * effort * (board ? 3.7 + 0.68 * travel : 2.4 + 0.56 * travel);
    const pull = Math.sin(phase) * effort;
    const reach = Math.cos(phase) * effort;
    const recovery = Math.max(0, -pull);
    group.position.y = 0.012 + 0.009 * Math.sin(2.1 * time) - offset;
    group.rotation.z = (board ? -0.021 : -0.034) * pull;
    group.rotation.x = 0.006 * Math.sin(2.1 * time + 0.5) + reach * 0.007;
    group.updateWorldMatrix(true, false);
    // Use the boat's coordinate system throughout. +X is starboard, -Z
    // forward. The SUP blade stays on the right and clears the water on
    // recovery. The kayak dips opposite tips on successive half cycles.
    if (board) {
      axis.set(0.408 + 0.23 * recovery, -0.93 + 0.29 * recovery, -0.34 * reach).normalize();
      shaft.position.set(-0.176, 1.76 + 0.075 * recovery - 0.07 * pull, -0.288 - 0.027 * reach);
      shaft.position.addScaledVector(axis, 0.98);
    } else {
      axis.set(1 - 0.21 * Math.abs(pull), -0.67 * pull, -0.39 * reach).normalize();
      shaft.position.set(0.065 * pull, 0.545 + 0.016 * reach * reach, -0.104);
    }
    // The broad face resists travel during the drive. Keep the SUP
    // T-grip across the palm and the double blade feathered at recovery.
    along.set(-axis.y, axis.x, 0).normalize();
    shaft.quaternion.setFromRotationMatrix(
      basis.makeBasis(axis, along, target.crossVectors(axis, along)),
    );
    shaft.rotateX(board ? -0.48 * recovery : -0.46 * reach);
    group.getWorldQuaternion(facing).multiply(halfTurn);
    lateral.set(1, 0, 0).applyQuaternion(facing);
    elbow.copy(lateral).negate();
    const hipY = board ? hips.y + 0.102 - 0.034 * Math.max(0, pull) : 0.255;
    target.set(board ? 0.023 * pull : 0, hipY, board ? 0.024 : 0.195);
    group.localToWorld(target);
    pelvis.position.copy(pelvis.parent!.worldToLocal(target));
    pelvis.quaternion
      .copy(pelvis.parent!.getWorldQuaternion(rotation).invert())
      .multiply(facing)
      .multiply(hipRotation);
    torso.rotateY((board ? 0.18 : 0.29) * reach);
    torso.rotateX(board ? 0.145 + 0.093 * pull : 0.103 + 0.025 * reach * reach);
    torso.rotateZ((board ? 0.132 : 0.056) * pull);
    head.rotateY(-0.14 * reach);
    head.rotateX(-0.093);
    // Both hands hold one rigid shaft. Project its centre into the
    // reachable range of both arms before solving the elbows. Shorter
    // riders lower the T-grip without stretching a forearm or losing it.
    for (const side of sides) {
      group.worldToLocal(side.shoulder.getWorldPosition(side.centre));
      side.centre.add(along.set(0, 0.062, 0).applyQuaternion(side.wrist).applyQuaternion(halfTurn));
      side.centre.addScaledVector(axis, -side.grip);
    }
    for (let i = 0; i < 6; i++) {
      let settled = true;
      for (const { arm, centre } of sides) {
        const distance = along.subVectors(shaft.position, centre).length();
        const allowed = T.MathUtils.clamp(distance, arm.folded, arm.reach);
        if (Math.abs(distance - allowed) > 0.0001) {
          shaft.position.copy(centre).add(along.setLength(allowed));
          settled = false;
        }
      }
      if (settled) break;
    }
    for (const side of sides) {
      const { sign, ankle, arm, leg, wrist, shoe } = side;
      if (board) target.set(sign * 0.182, 0.154 + ankle.y, sign * 0.074);
      else target.set(sign * 0.084, 0.082, 0.195 - leg.reach * 0.895);
      leg.solve(
        group.localToWorld(target),
        rotation.copy(facing).multiply(footPitch).multiply(shoe),
        lateral,
        -0.085 * sign,
      );
      shaft.localToWorld(target.set(side.grip, 0, 0));
      rotation.copy(facing).multiply(wrist);
      // The wrist joint is behind the centre of the closed hand.
      target.sub(along.set(0, 0.062, 0).applyQuaternion(rotation));
      arm.solve(target, rotation, elbow, 0.43 * sign);
    }
  }
  return { group, pose, reset, id };
}
