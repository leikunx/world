import * as T from "three";
import { diningSitPose } from "./dining-sit-pose";
import { legIK } from "./hero-leg-ik";
import { disposeRig, rigMesh } from "./rig-mesh";

export type PhysicsReaderAnchor = {
  x: number;
  y: number;
  z: number;
  seatY: number;
  /** Three rotation about Y. The rig looks toward its local +Z. */
  yaw: number;
  /** The top of the open book at its spine. Width includes both pages. */
  book: { x: number; y: number; z: number; width: number; depth: number; yaw?: number };
};

const up = new T.Vector3(0, 1, 0);
const across = new T.Vector3(1, 0, 0);
const cycle = 7.8;
const startReach = 2.4;
const startTurn = 2.83;
const endTurn = 3.84;
const endReach = 4.27;
const wristToGrip = 0.057;
// Lanyu’s iris center in the avatar bind frame, measured above the head pivot.
const eyeHeight = 0.1373;

function paperMap() {
  const width = 48;
  const height = 64;
  const pixels = new Uint8Array(width * height * 4);
  const paper = [245, 238, 217, 255];
  const printed = [122, 131, 125, 255];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const ink = y > 8 && y < 55 && y % 5 === 0 && x > 6 && x < 42 - ((y * 7) % 14);
      pixels.set(ink ? printed : paper, 4 * (y * width + x));
    }
  }
  const map = new T.DataTexture(pixels, width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function turningPage(book: PhysicsReaderAnchor["book"], yaw: number) {
  const geometry = new T.PlaneGeometry(1, 1, 8, 4);
  const mesh = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ map: paperMap(), side: T.DoubleSide }),
  );
  mesh.name = "physics-reader-page";
  mesh.position.set(book.x, book.y + 0.003, book.z);
  mesh.rotation.y = book.yaw ?? yaw;
  mesh.visible = false;
  // The page sweeps through a half disc above its binding.
  geometry.boundingSphere = new T.Sphere(
    new T.Vector3(),
    Math.hypot(book.width / 2, book.depth / 2),
  );
  const vertices = geometry.getAttribute("position") as T.BufferAttribute;
  vertices.setUsage(T.DynamicDrawUsage);
  (geometry.getAttribute("normal") as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
  const uv = geometry.getAttribute("uv");
  const span = book.width / 2 - 0.004;
  const depth = book.depth - 0.008;
  let progress = 0;
  function point(u: number, v: number, target: T.Vector3) {
    const flex = Math.sin(Math.PI * progress) * (0.35 * u + 0.11 * (0.5 - v));
    const angle = Math.PI * progress + flex;
    const radius = u * span;
    return target.set(-radius * Math.cos(angle), radius * Math.sin(angle), depth * (v - 0.5));
  }
  const vertex = new T.Vector3();
  function update(at: number, visible: boolean) {
    mesh.visible = visible;
    if (!visible) return;
    progress = at;
    for (let i = 0; i < vertices.count; i++) {
      point(uv.getX(i), uv.getY(i), vertex);
      vertices.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    vertices.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { mesh, point, update };
}

// This controller owns the loaded rig. Its group stays invisible until
// the 203 visit calls update and can be detached while a visit ends.
export function physicsReader(scene: T.Scene, anchor: PhysicsReaderAnchor, model: T.Group) {
  const sit = diningSitPose(model);
  const head = model.getObjectByName("Head");
  const torso = model.getObjectByName("Torso") ?? model.getObjectByName("Chest");
  if (!sit || !head || !torso) throw new Error("Physics reader rig lacks its seated joints");
  rigMesh(model, "Avatar");
  model.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
      if (!(material instanceof T.MeshStandardMaterial)) continue;
      if (material.name === "Main") material.color.set("#527779");
      if (material.name === "Accent") material.color.set("#b9a27d");
    }
  });
  const rigBasis = model.getWorldQuaternion(new T.Quaternion()).invert();
  const basis = new T.Quaternion().setFromAxisAngle(up, anchor.yaw);
  const lateral = across.clone().applyQuaternion(basis).negate();
  const headBind = head.getWorldQuaternion(new T.Quaternion()).premultiply(rigBasis);
  const headTarget = new T.Vector3();
  const headRotation = new T.Quaternion();
  const handRotation = new T.Quaternion();
  const handFrame = new T.Matrix4();
  const handAcross = new T.Vector3();
  const handNormal = new T.Vector3();
  const down = up.clone().negate();
  function wristFrame(axis: T.Vector3, normal: T.Vector3, rotation: T.Quaternion) {
    handAcross.crossVectors(axis, normal).normalize();
    handNormal.crossVectors(handAcross, axis);
    return rotation.setFromRotationMatrix(handFrame.makeBasis(handAcross, axis, handNormal));
  }
  const wrist = new T.Vector3();
  const fingers = new T.Vector3();
  const pagePoint = new T.Vector3();
  const leftRest = new T.Vector3();
  const rightRest = new T.Vector3();
  const bend = new T.Quaternion();
  function arm(side: "L" | "R", sign: 1 | -1) {
    const upper = model.getObjectByName("UpperArm_" + side)!;
    const lower = model.getObjectByName("Forearm_" + side)!;
    const hand = model.getObjectByName("Hand_" + side)!;
    const bind = hand.getWorldQuaternion(new T.Quaternion()).premultiply(rigBasis);
    const fingerAxis = up.clone().applyQuaternion(bind);
    // Palm landmarks from the Lanyu rig, converted from Blender to Y-up.
    const palmNormal = new T.Vector3(-0.98 * sign, 0, side === "L" ? 0.15 : 0.2);
    const bindCorrection = wristFrame(fingerAxis, palmNormal, new T.Quaternion())
      .invert()
      .multiply(bind);
    const ik = legIK(upper, lower, hand);
    return (grip: T.Vector3, pitch: number, toward: number) => {
      fingers.set(toward, pitch, 1).normalize();
      wristFrame(fingers, down, handRotation).multiply(bindCorrection).premultiply(basis);
      wrist.copy(grip).addScaledVector(fingers.applyQuaternion(basis), -wristToGrip);
      ik.solve(wrist, handRotation, lateral, -0.52 * sign);
    };
  }
  const left = arm("L", 1);
  const right = arm("R", -1);
  const group = new T.Group();
  group.name = "physics-reader";
  group.visible = false;
  model.position.set(anchor.x, anchor.y, anchor.z);
  model.rotation.y = anchor.yaw;
  const { book } = anchor;
  const bookCenter = new T.Vector3(book.x, book.y, book.z);
  const page = turningPage(book, anchor.yaw);
  group.add(model, page.mesh);
  scene.add(group);
  scene.userData.lightAddedMeshes?.(group);

  let time = 0;
  let disposed = false;
  function pose() {
    sit!.pose(anchor);
    const reach =
      T.MathUtils.smoothstep(time, startReach, startTurn) *
      (1 - T.MathUtils.smoothstep(time, endTurn, endReach));
    const turn = T.MathUtils.smoothstep(time, startTurn, endTurn);
    const moving = time >= startReach && time < endReach;
    page.update(turn, moving);
    const glance =
      T.MathUtils.smoothstep(time, 5.5, 6.1) * (1 - T.MathUtils.smoothstep(time, 6.52, 7.2));
    torso!.quaternion.premultiply(
      bend.setFromAxisAngle(across, 0.036 * reach + 0.012 * Math.sin(time * 1.9)),
    );
    head!.getWorldPosition(headTarget);
    headTarget.negate().add(bookCenter);
    const horizontal = Math.hypot(headTarget.x, headTarget.z);
    // The irises sit above the pivot, so their forward ray is offset from the head axis.
    const readingPitch =
      Math.atan2(-headTarget.y, horizontal) +
      Math.asin(T.MathUtils.clamp(eyeHeight / headTarget.length(), 0, 1));
    head!.quaternion
      .copy(head!.parent!.getWorldQuaternion(headRotation).invert())
      .multiply(bend.setFromAxisAngle(up, Math.atan2(headTarget.x, headTarget.z)))
      .multiply(bend.setFromAxisAngle(across, T.MathUtils.lerp(readingPitch, -0.05, glance)))
      .multiply(headBind);
    leftRest.set(book.width * 0.41, 0.037, book.depth * 0.17);
    page.mesh.localToWorld(leftRest);
    left(leftRest, 0.04, -0.32);
    rightRest.set(-book.width * 0.6, 0.035, -book.depth * 0.44);
    page.mesh.localToWorld(rightRest);
    page.point(0.95, 0.15, pagePoint);
    const sweep = Math.sin(Math.PI * turn);
    pagePoint.y += 0.0244 - 0.0114 * sweep;
    page.mesh.localToWorld(pagePoint);
    right(
      rightRest.lerp(pagePoint, reach),
      T.MathUtils.lerp(0.12, 0.29 - 0.06 * sweep, reach),
      T.MathUtils.lerp(0.65, 0.18 + 0.52 * sweep, reach),
    );
  }

  return {
    update(deltaSeconds: number, active: boolean) {
      if (disposed) return;
      group.visible = active;
      if (!active) return;
      if (Number.isFinite(deltaSeconds))
        time = (time + T.MathUtils.clamp(deltaSeconds, 0, 0.25)) % cycle;
      pose();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      disposeRig(group);
    },
  };
}

export async function loadPhysicsReader(scene: T.Scene, anchor: PhysicsReaderAnchor) {
  const { loadSuit } = await import("./hero");
  const asset = await loadSuit(false, "lanyu", "game");
  try {
    return physicsReader(scene, anchor, asset.scene);
  } catch (error) {
    disposeRig(asset.scene);
    throw error;
  }
}
