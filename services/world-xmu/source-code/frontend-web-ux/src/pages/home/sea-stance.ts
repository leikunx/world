import * as T from "three";
import type { Character } from "../../../../backend-service/characters";
import type { FlightFrame } from "./roster-flight-shapes";

const X = new T.Vector3(1, 0, 0);
const Y = new T.Vector3(0, 1, 0);
const unit = new T.Vector3(1, 1, 1);
// The avatar faces +Z in its model, while the board nose is on -Z.
const facing = new T.Matrix4().makeRotationY(Math.PI);
const soleOnPad = 0.012;
const smooth = T.MathUtils.smoothstep;

export function createSeaStance(group: T.Group, hero: T.Group, character: Character) {
  let skeleton: T.Skeleton | undefined;
  hero.traverse((node) => {
    if (!skeleton && node instanceof T.SkinnedMesh) skeleton = node.skeleton;
  });
  const bones = skeleton?.bones;
  if (!bones?.length || !skeleton) return;
  const inverses = skeleton.boneInverses;
  const rest = new Map(bones.map((bone, i) => [bone, inverses[i]!.clone().invert()]));

  function joint(name: string) {
    const bone = bones!.find((value) => value.name === name);
    if (!bone) return;
    const bind = rest.get(bone)!;
    const position = new T.Vector3();
    const rotation = new T.Quaternion();
    bind.decompose(position, rotation, new T.Vector3());
    return { bone, position, rotation, previous: new T.Quaternion() };
  }

  function limb(first: string, second: string, last: string, side: "L" | "R") {
    const top = joint(`${first}_${side}`);
    const hinge = joint(`${second}_${side}`);
    const end = joint(`${last}_${side}`);
    if (!top || !hinge || !end || hinge.bone.parent !== top.bone || end.bone.parent !== hinge.bone)
      return;
    const upper = top.position.distanceTo(hinge.position);
    const lower = hinge.position.distanceTo(end.position);
    if (Math.min(upper, lower) < 0.08) return;
    return { top, hinge, end, upper, lower };
  }

  const pelvis = joint("Pelvis");
  const torso = joint("Torso");
  const head = joint("Head");
  const leftLeg = limb("Thigh", "Shin", "Boot", "L");
  const rightLeg = limb("Thigh", "Shin", "Boot", "R");
  const leftArm = limb("UpperArm", "Forearm", "Hand", "L");
  const rightArm = limb("UpperArm", "Forearm", "Hand", "R");
  if (!pelvis || !torso || !head || !leftLeg || !rightLeg || !leftArm || !rightArm) return;
  type Joint = NonNullable<ReturnType<typeof joint>>;
  type Limb = NonNullable<ReturnType<typeof limb>>;
  const body = { pelvis, torso, head, leftLeg, rightLeg, leftArm, rightArm };
  const posed = [
    pelvis,
    torso,
    head,
    ...[leftLeg, rightLeg, leftArm, rightArm].flatMap(({ top, hinge, end }) => [top, hinge, end]),
  ];
  const previousPelvis = new T.Vector3();
  const boundPelvis = pelvis.position.clone();
  const board = new T.Matrix4();
  const modelDeck = new T.Matrix4();
  const deckOrigin = new T.Vector3();
  const boardTilt = new T.Quaternion();
  const ankleToSoleCenter = 0.057;
  const inverseHero = new T.Matrix4();
  const inverseHeroRotation = new T.Quaternion();
  const inverseParent = new T.Matrix4();
  const euler = new T.Euler(0, 0, 0, "YXZ");
  const parentRotation = new T.Quaternion();
  const rotation = new T.Quaternion();
  const footRotation = new T.Quaternion();
  const toeHeading = new T.Quaternion();
  const restAxis = new T.Vector3();
  const target = new T.Vector3();
  const pole = new T.Vector3();
  const from = new T.Vector3();
  const axis = new T.Vector3();
  const bend = new T.Vector3();
  const knee = new T.Vector3();
  const toeOffset = new T.Vector3();
  const lead = character === "zhiqing" ? -1 : 1;
  let applied = false;
  let lastSpeed = 0;
  let braking = 0;
  let approachLoad = 0;

  function point(bone: T.Bone, result: T.Vector3) {
    bone.updateWorldMatrix(true, false);
    return result.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(inverseHero);
  }

  function rotate(bone: T.Bone, absolute: T.Quaternion) {
    bone.parent!.getWorldQuaternion(parentRotation).premultiply(inverseHeroRotation).invert();
    bone.quaternion.copy(parentRotation.multiply(absolute));
  }

  function angle(joint: Joint, pitch: number, yaw: number, roll: number) {
    rotation.setFromEuler(euler.set(pitch, yaw, roll)).multiply(joint.rotation);
    rotate(joint.bone, rotation);
  }

  function aim(joint: Joint, direction: T.Vector3) {
    restAxis.copy(Y).applyQuaternion(joint.rotation);
    rotation.setFromUnitVectors(restAxis, direction.normalize()).multiply(joint.rotation);
    rotate(joint.bone, rotation);
  }

  // The bind pose supplies the segment lengths. Solve both joints toward
  // the planted foot or balancing wrist and preserve the model's local axes.
  function solve(limb: Limb) {
    point(limb.top.bone, from);
    axis.subVectors(target, from);
    const distance = T.MathUtils.clamp(axis.length(), 0.025, limb.upper + limb.lower - 0.001);
    axis.normalize();
    bend.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
    const along = (limb.upper ** 2 + distance ** 2 - limb.lower ** 2) / (2 * distance);
    const across = Math.sqrt(Math.max(0, limb.upper ** 2 - along ** 2));
    knee.copy(axis).multiplyScalar(along).addScaledVector(bend, across);
    aim(limb.top, knee);
    // aim() normalizes its direction. Use the measured upper length to
    // remove the thigh or upper arm position from the last segment.
    knee.multiplyScalar(-limb.upper).addScaledVector(axis, distance);
    aim(limb.hinge, knee);
  }

  function plant(
    limb: Limb,
    side: number,
    fore: number,
    turn: number,
    brake: number,
    neutral: number,
  ) {
    const front = side === lead;
    const load = T.MathUtils.clamp((front ? fore : -fore) - side * turn * 0.72, -1, 1);
    const toeAngle = lead * (front ? 0.34 : 0.66);
    // Rock at the sole centre so the boot can show pressure without sliding
    // along the pad. The rear foot settles back onto its heel as the board flares.
    const rock = T.MathUtils.clamp(
      0.019 + 0.036 * load - (front ? 0 : 0.076 * brake),
      -0.025,
      0.054,
    );
    footRotation
      .setFromAxisAngle(X, T.MathUtils.lerp(rock, 0.002, neutral))
      .premultiply(toeHeading.setFromAxisAngle(Y, toeAngle))
      .premultiply(boardTilt);
    target
      .set(-side * 0.097, soleOnPad - 0.001 * neutral, front ? -0.24 : 0.22)
      .applyMatrix4(modelDeck);
    toeOffset
      .set(-side * 0.008, limb.end.position.y, -ankleToSoleCenter)
      .applyQuaternion(footRotation);
    target.add(toeOffset);
    pole.set(0.4 * lead + side * (0.13 - 0.06 * load) - 0.13 * turn, -0.14 - 0.21 * load, 1);
    solve(limb);
    rotate(limb.end.bone, footRotation.multiply(limb.end.rotation));
  }

  function balance(
    limb: Limb,
    side: number,
    turn: number,
    arrest: number,
    sway: number,
    neutral: number,
  ) {
    const front = side === lead;
    const outside = side * turn;
    point(limb.top.bone, target);
    bend.set(
      side * ((front ? 0.46 : 0.65) + 0.2 * outside + 0.09 * arrest),
      (front ? -0.73 : -0.54) + 0.13 * outside + 0.06 * arrest - 0.05 * neutral,
      (front ? 0.43 - 0.13 * neutral : -0.2 + 0.12 * neutral) +
        0.22 * arrest -
        0.1 * outside +
        sway * side,
    );
    target.addScaledVector(bend, limb.upper + limb.lower);
    pole.set(0.49 * side, -0.72, -0.23);
    solve(limb);
    aim(limb.end, bend.set(side * (0.46 + 0.14 * outside), -0.87, front ? 0.33 : -0.08));
  }

  function resetPose() {
    if (!applied) return;
    applied = false;
    body.pelvis.bone.position.copy(previousPelvis);
    for (const joint of posed) joint.bone.quaternion.copy(joint.previous);
  }

  function update(frame: FlightFrame, dt: number, reset: boolean) {
    resetPose();
    const { airborne, boardFlight, landing, launch, speed, boost, descent, time } = frame;
    if (reset || boardFlight) braking = 0;
    else {
      const deceleration = dt > 0 ? T.MathUtils.clamp(((lastSpeed - speed) * 0.33) / dt, 0, 1) : 0;
      braking = T.MathUtils.damp(braking, deceleration, 11, dt);
    }
    lastSpeed = speed;
    if (airborne || reset) approachLoad = descent;
    const weight = airborne ? smooth(launch, 0, 0.13) : 1 - smooth(landing, 0.32, 0.96);
    if (!weight) return;
    const crouch = airborne ? Math.sin(Math.PI * smooth(launch, 0, 0.36)) : 0;
    // Carry the last descent load through first contact. The damped descent
    // signal already falls on that frame, including a direct water touchdown.
    const contact = airborne ? 0 : approachLoad * (1 - smooth(landing, 0, 0.085));
    const impact = airborne ? 0 : Math.sin(Math.PI * Math.min(1, Math.sqrt(landing) / 0.61));
    const lift = airborne ? smooth(launch, 0.11, 0.43) : 1 - smooth(landing, 0, 0.36);
    const hover = Math.sin(time * 1.65 + lead);
    const turn = boardFlight?.bank ?? frame.turn;
    const recovery = (1 - speed) * (1 - Math.abs(turn));
    const load = boardFlight?.compression ?? braking;
    const brake = airborne ? load * (1 - descent) : 0;
    const drive = (boardFlight?.drive ?? 0) * (1 - descent) * (1 - brake);
    // Restore a centered stance once the release load eases. Keep the
    // compression and push-off through a reversal, even at the zero crossing.
    const effort = Math.max(brake, drive, Math.abs(turn), crouch, descent);
    const neutral = boardFlight
      ? (1 - smooth(speed, 0.025, 0.36)) * (1 - smooth(effort, 0.045, 0.55))
      : 0;
    const fore =
      0.37 * (1 - neutral) +
      0.18 * speed +
      0.24 * crouch +
      0.11 * descent -
      1.22 * brake +
      0.4 * drive;
    const pitch =
      0.05 * fore - 0.076 * crouch - 0.042 * boost - 0.047 * descent - 0.13 * brake + 0.044 * drive;
    const bank = 0.18 * turn + recovery * 0.015 * hover;

    hero.updateWorldMatrix(true, false);
    inverseHero.copy(hero.matrixWorld).invert();
    hero.getWorldQuaternion(inverseHeroRotation).invert();
    boardTilt.setFromEuler(euler.set(pitch, 0, bank));
    deckOrigin.set(0, -0.033 + 0.013 * lift - 0.016 * crouch - 0.008 * impact, 0);
    modelDeck.compose(deckOrigin, boardTilt, unit).multiply(facing);
    board.copy(group.matrixWorld).invert().multiply(hero.matrixWorld).multiply(modelDeck);
    frame.seaDeck = board;

    previousPelvis.copy(body.pelvis.bone.position);
    for (const joint of posed) joint.previous.copy(joint.bone.quaternion);
    applied = true;
    const compression =
      0.12 +
      0.092 * speed +
      0.035 * boost +
      0.105 * crouch +
      0.086 * Math.max(descent, contact) +
      Math.max(0.14 * impact, 0.042 * contact) +
      0.15 * brake +
      0.025 * neutral -
      0.046 * drive;
    target.copy(boundPelvis);
    target.x +=
      0.023 * lead * (1 - neutral) - 0.131 * turn + 0.018 * hover * recovery * (1 - 0.5 * neutral);
    target.y -= compression;
    target.z += 0.012 + 0.145 * fore + 0.036 * boost;
    const parent = body.pelvis.bone.parent!;
    parent.updateWorldMatrix(true, false);
    inverseParent.copy(parent.matrixWorld).invert();
    body.pelvis.bone.position.copy(
      target.applyMatrix4(hero.matrixWorld).applyMatrix4(inverseParent),
    );
    const hipYaw = lead * (0.51 + 0.04 * fore + 0.13 * neutral) + 0.12 * turn;
    angle(
      body.pelvis,
      0.1 + 0.16 * speed + 0.1 * crouch - 0.14 * brake + 0.11 * drive,
      hipYaw,
      bank * 0.9,
    );
    angle(
      body.torso,
      0.12 + 0.22 * speed + 0.1 * impact - 0.14 * brake + 0.15 * drive - 0.035 * neutral,
      hipYaw - lead * 0.46 - turn * 0.21,
      bank * 0.43 - 0.091 * turn,
    );
    angle(
      body.head,
      0.025 + 0.045 * descent - 0.025 * speed,
      lead * 0.045 - turn * 0.18,
      bank * 0.24,
    );
    plant(body.leftLeg, 1, fore, turn, brake, neutral);
    plant(body.rightLeg, -1, fore, turn, brake, neutral);
    const arrest = brake + 0.43 * impact;
    balance(body.leftArm, 1, turn, arrest, 0.035 * hover * recovery, neutral);
    balance(body.rightArm, -1, turn, arrest, 0.035 * hover * recovery, neutral);
    if (weight < 1) {
      body.pelvis.bone.position.lerp(previousPelvis, 1 - weight);
      for (const joint of posed) joint.bone.quaternion.slerp(joint.previous, 1 - weight);
    }
  }

  return { update, resetPose };
}
