import * as T from "three";
import { seriesOf, type Character } from "../../../../backend-service/characters";
import { makeSword, makeTide } from "./roster-flight-decks";
import { makeFan, makeWings } from "./roster-flight-sails";
import { createSeaStance } from "./sea-stance";
import type { BoardFlightState } from "./board-flight-motion";
import type { FlightAnchors, FlightFrame, FlightProp } from "./roster-flight-shapes";

export type FlightState = {
  flying: boolean;
  falling: boolean;
  biking: boolean;
  firstPerson: boolean;
  closeCamera: boolean;
  speed: number;
  boosted: boolean;
  touchdownClearance?: number;
  boardFlight?: BoardFlightState;
  player: { yaw: number };
};

export type FlightController = {
  update(state: FlightState, time: number, dt: number): void;
  resetPose(): void;
  dispose(): void;
};

const factories = { sword: makeSword, fox: makeFan, night: makeWings, sea: makeTide };
const nothing = () => {};
const noFlight: FlightController = { update: nothing, resetPose: nothing, dispose: nothing };

function rig(root: T.Group, hero: T.Group, deckHeight: number) {
  const anchors: FlightAnchors = {
    deck: new T.Vector3(),
    stance: new T.Vector3(),
    leftHand: new T.Vector3(),
    rightHand: new T.Vector3(),
    head: new T.Vector3(),
    back: new T.Vector3(),
    backRotation: new T.Quaternion(),
    height: 1.75,
  };
  const inverse = new T.Matrix4();
  const model = new T.Matrix4();
  const backBasis = new T.Matrix4();
  const spine = new T.Vector3();
  const across = new T.Vector3();
  const back = new T.Vector3();
  const modelPosition = new T.Vector3();
  const deckLeft = new T.Vector3();
  const deckRight = new T.Vector3();
  const toeLeft = new T.Vector3();
  const toeRight = new T.Vector3();
  const toe = new T.Vector3();
  const left = hero.getObjectByName("Hand_L");
  const right = hero.getObjectByName("Hand_R");
  const bootL = hero.getObjectByName("Boot_L");
  const bootR = hero.getObjectByName("Boot_R");
  const head = hero.getObjectByName("Head");
  const torso = hero.getObjectByName("Torso");
  const shoulderL = hero.getObjectByName("UpperArm_L");
  const shoulderR = hero.getObjectByName("UpperArm_R");
  const shoulder = new T.Vector3();

  // Fallback offsets are in model coordinates (+Z forward) and accommodate a
  // preview frame before skeletal assets are attached.
  function position(
    target: T.Vector3,
    bone: T.Object3D | undefined,
    x: number,
    y: number,
    z: number,
    localY = 0,
  ) {
    if (bone) {
      bone.updateWorldMatrix(true, false);
      target.set(0, localY, 0).applyMatrix4(bone.matrixWorld).applyMatrix4(inverse);
      return;
    }
    target.set(x, y, z).applyMatrix4(model);
  }

  function update() {
    hero.updateWorldMatrix(true, false);
    inverse.copy(root.matrixWorld).invert();
    model.multiplyMatrices(inverse, hero.matrixWorld);
    modelPosition.setFromMatrixPosition(model);
    position(anchors.leftHand, left, 0.38, 1.12, 0.18, 0.055);
    position(anchors.rightHand, right, -0.38, 1.14, 0.12, 0.055);
    position(anchors.head, head, 0, 1.51, 0.02);
    anchors.height = T.MathUtils.clamp(anchors.head.y - modelPosition.y + 0.21, 1.52, 2);
    position(deckLeft, bootL, 0.1, 0.09, 0.13);
    position(deckRight, bootR, -0.1, 0.09, -0.1);
    position(toeLeft, bootL, 0.1, 0.09, 0.18, 0.05);
    position(toeRight, bootR, -0.1, 0.09, -0.05, 0.05);
    anchors.deck.lerpVectors(deckLeft, deckRight, 0.5);
    toe.lerpVectors(toeLeft, toeRight, 0.5).sub(anchors.deck);
    toe.y = 0;
    if (toe.lengthSq() > 0.000001) anchors.deck.addScaledVector(toe.normalize(), 0.035);
    anchors.deck.y = modelPosition.y + deckHeight;
    anchors.stance.subVectors(deckRight, deckLeft);
    // Use the midpoint between the shoulders to seat the wings on the back.
    position(anchors.back, shoulderL, 0.17, 1.39, 0);
    position(shoulder, shoulderR, -0.17, 1.39, 0);
    across.subVectors(shoulder, anchors.back).normalize();
    anchors.back.lerp(shoulder, 0.5);
    position(spine, torso, 0, 1.11, 0);
    spine.subVectors(anchors.back, spine);
    back.crossVectors(across, spine).normalize();
    if (back.lengthSq() > 0) {
      spine.crossVectors(back, across);
      anchors.backRotation.setFromRotationMatrix(backBasis.makeBasis(across, spine, back));
    } else {
      anchors.backRotation.identity();
    }
  }
  return { anchors, update };
}

function release(root: T.Group) {
  const geometries = new Set<T.BufferGeometry>();
  const materials = new Set<T.Material>();
  root.traverse((child) => {
    if (!(child instanceof T.Mesh)) return;
    if (child instanceof T.InstancedMesh) child.dispose();
    geometries.add(child.geometry);
    for (const material of Array.isArray(child.material) ? child.material : [child.material])
      materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  root.removeFromParent();
  root.clear();
}

export function createFlight(
  group: T.Group,
  hero: T.Group,
  character: Character,
): FlightController {
  const series = seriesOf[character];
  if (series === "jet" || series === "mech") return noFlight;
  const root = new T.Group();
  root.name = "Flight · " + series;
  root.visible = false;
  group.add(root);
  const { anchors, update: track } = rig(group, hero, series === "sea" ? -0.04 : 0);
  const frame: FlightFrame = {
    open: 0,
    airborne: false,
    time: 0,
    launch: 0,
    landing: 1,
    descent: 0,
    speed: 0,
    turn: 0,
    boost: 0,
    anchors,
  };
  const stance = series === "sea" ? createSeaStance(group, hero, character) : undefined;
  let effect: FlightProp | undefined;
  let previousTime: number | undefined;
  let previousYaw = 0;
  let inFlight = false;
  let launchAge = 1;
  let landingAge = 1;
  let landingOpen = 0;
  let disposed = false;
  const damp = T.MathUtils.damp;
  const clamp = T.MathUtils.clamp;
  const smooth = T.MathUtils.smoothstep;

  return {
    update(state, time, dt) {
      if (disposed) return;
      const airborne = (state.flying || state.falling) && !state.biking;
      const gap = previousTime === undefined ? 0 : time - previousTime;
      const reset = dt > 0.15 || gap > 0.15 || gap < 0 || state.biking;
      const elapsed = clamp(dt, 0, 0.15);
      const yaw = state.player.yaw;
      const yawChange = Math.atan2(Math.sin(yaw - previousYaw), Math.cos(yaw - previousYaw));
      const turn =
        !reset && elapsed > 0 && previousTime !== undefined
          ? clamp(yawChange / (elapsed * 2.4), -1, 1)
          : 0;
      const descent = state.falling
        ? 0.42 + 0.58 * (1 - smooth(state.touchdownClearance ?? 4, 0.1, 4))
        : 0;
      const speed = smooth(Math.abs(state.speed), 0, 29);
      const boost = airborne && state.boosted && !state.falling ? 1 : 0;
      if (reset || (previousTime === undefined && dt === 0)) {
        launchAge = landingAge = 1;
        frame.speed = speed;
        frame.turn = 0;
        frame.descent = descent;
        frame.boost = boost;
      } else {
        launchAge = airborne && !inFlight ? 0 : launchAge + elapsed;
        if (!airborne && inFlight) {
          landingAge = 0;
          landingOpen = frame.open;
        } else {
          landingAge += elapsed;
        }
        frame.speed = damp(frame.speed, speed, 7, elapsed);
        frame.turn = damp(frame.turn, airborne ? turn : 0, 8, elapsed);
        frame.descent = damp(frame.descent, descent, 9, elapsed);
        frame.boost = damp(frame.boost, boost, 10, elapsed);
      }
      inFlight = airborne;
      previousTime = time;
      previousYaw = yaw;
      const launch = smooth(launchAge, 0, 0.52);
      const landing = airborne ? 0 : smooth(landingAge, 0, 0.64);
      frame.airborne = airborne;
      frame.time = Math.max(0, time);
      frame.launch = launchAge;
      frame.landing = landing;
      frame.open = airborne ? launch * (1 - frame.descent * 0.38) : landingOpen * (1 - landing);
      frame.boardFlight =
        series === "sea" && airborne && !state.falling ? state.boardFlight : undefined;
      if (stance) {
        frame.seaDeck = undefined;
        stance.update(frame, elapsed, reset);
      }
      root.visible =
        !state.biking &&
        !state.firstPerson &&
        !state.closeCamera &&
        (airborne || (landing < 1 && !!effect));
      if (!root.visible) return;
      if (!effect) {
        effect = factories[series](root);
        for (let ancestor = root.parent; ancestor; ancestor = ancestor.parent) {
          if (!(ancestor instanceof T.Scene)) continue;
          ancestor.userData.lightAddedMeshes?.(root);
          break;
        }
      }
      if (!frame.seaDeck) track();
      effect(frame);
    },
    resetPose: stance?.resetPose ?? nothing,
    dispose() {
      if (disposed) return;
      disposed = true;
      stance?.resetPose();
      release(root);
    },
  };
}
