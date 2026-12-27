import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createFlight, type FlightState } from "../src/pages/home/roster-flight";

const hover: FlightState = {
  flying: true,
  falling: false,
  biking: false,
  firstPerson: false,
  closeCamera: false,
  speed: 0,
  boosted: false,
  player: { yaw: 16.91 },
};
const dt = 0.02;

async function rider(character: "linyu" | "zhiqing") {
  const file = new URL(`../public/assets/${character}.glb`, import.meta.url);
  const { scene: hero, animations } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const group = new T.Group();
  let grip: T.SkinnedMesh | undefined;
  hero.traverse((mesh) => {
    if (mesh instanceof T.SkinnedMesh && (mesh.material as T.Material).name === "Grip") grip = mesh;
  });
  if (!grip) throw new Error("Missing rider sole mesh");
  const soles = grip;
  group.position.set(-542.86, 54, -243.64);
  group.rotation.y = -hover.player.yaw;
  group.add(hero);
  hero.rotation.y = Math.PI;
  const lead: "L" | "R" = character === "linyu" ? "L" : "R";
  const rear: "L" | "R" = lead === "L" ? "R" : "L";
  const bone = (name: string) => hero.getObjectByName(name)!;
  const bootForward = Object.fromEntries(
    [lead, rear].map((side) => {
      const modelForward = new T.Vector3(0, 0, 1).applyQuaternion(
        hero.getWorldQuaternion(new T.Quaternion()),
      );
      const bind = bone("Boot_" + side).getWorldQuaternion(new T.Quaternion());
      return [side, modelForward.applyQuaternion(bind.invert())];
    }),
  );
  const mixer = new T.AnimationMixer(hero);
  mixer.clipAction(animations.find(({ name }) => name === "Hover")!).play();
  const flight = createFlight(group, hero, character);
  let time = 0;

  function advance(state: FlightState, frames: number) {
    for (let i = 0; i < frames; i++) {
      flight.resetPose();
      group.rotation.y = -state.player.yaw;
      mixer.update(dt);
      time += dt;
      flight.update(state, time, dt);
    }
  }

  function point(name: string) {
    return hero.worldToLocal(bone(name).getWorldPosition(new T.Vector3()));
  }

  function heading(name: string) {
    const inverse = hero.getWorldQuaternion(new T.Quaternion()).invert();
    const rotation = bone(name).getWorldQuaternion(new T.Quaternion()).premultiply(inverse);
    const across = new T.Vector3(1, 0, 0).applyQuaternion(rotation);
    return -Math.atan2(across.z, across.x);
  }

  const deck = () => group.getObjectByName("Sea · transparent board")!;

  function axis(local: T.Vector3) {
    return local.applyQuaternion(deck().getWorldQuaternion(new T.Quaternion()));
  }

  function pressure(side: "L" | "R") {
    const forward = bootForward[side]!.clone().applyQuaternion(
      bone("Boot_" + side).getWorldQuaternion(new T.Quaternion()),
    );
    return -forward.dot(axis(new T.Vector3(0, 1, 0)));
  }

  function pitch() {
    return axis(new T.Vector3(0, 0, -1)).y;
  }

  function width(side: "L" | "R") {
    return Math.abs(point("Hand_" + side).x - point("UpperArm_" + side).x);
  }

  function soleGaps() {
    group.updateMatrixWorld(true);
    const toDeck = deck().matrixWorld.clone().invert().multiply(soles.matrixWorld);
    const positions = soles.geometry.getAttribute("position");
    const gaps = { L: Infinity, R: Infinity };
    const vertex = new T.Vector3();
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i);
      if (vertex.y > 0.01) continue;
      const side = vertex.x > 0 ? "L" : "R";
      soles.applyBoneTransform(i, vertex).applyMatrix4(toDeck);
      gaps[side] = Math.min(gaps[side], vertex.y);
    }
    return gaps;
  }

  return {
    lead,
    rear,
    advance,
    point,
    heading,
    pressure,
    pitch,
    width,
    axis,
    soleGaps,
    flight,
    group,
  };
}

for (const character of ["linyu", "zhiqing"] as const) {
  test(`${character} shifts front, inside and rear pressure during hover, a cut and braking`, async () => {
    const rig = await rider(character);
    const { lead, rear, advance, point, heading, pressure, pitch, width, axis, flight, group } =
      rig;

    function touchDeck() {
      for (const gap of Object.values(rig.soleGaps())) {
        expect(gap).toBeGreaterThan(0.004);
        expect(gap).toBeLessThan(0.019);
      }
    }
    advance({ ...hover, flying: false }, 1);
    advance(hover, 150);

    const stance = group.getObjectByName("Flight · sea")!;
    expect(stance.children.map(({ name }) => name)).toEqual([
      "Sea · transparent board",
      "Sea · breakers",
      "Sea · airborne spray",
    ]);
    const frontHand = point("Hand_" + lead);
    const backHand = point("Hand_" + rear);
    const hoveringHip = point("Pelvis");
    const hoveringNose = pitch();
    const frontKnee = point("Shin_" + lead);
    const frontBoot = point("Boot_" + lead);
    expect(frontKnee.z - frontBoot.z).toBeGreaterThan(0.06);
    expect(pressure(lead) - pressure(rear)).toBeGreaterThan(0.023);
    expect((heading("Pelvis") - heading("Torso")) * (lead === "L" ? 1 : -1)).toBeGreaterThan(0.4);
    expect(frontHand.z - backHand.z).toBeGreaterThan(0.2);
    expect(frontHand.y).toBeLessThan(point("UpperArm_" + lead).y - 0.25);
    expect(backHand.y).toBeLessThan(point("UpperArm_" + rear).y - 0.2);
    touchDeck();

    for (const direction of [-1, 1]) {
      const outside = direction > 0 ? "L" : "R";
      const inside = outside === "L" ? "R" : "L";
      const moving = { ...hover, speed: 24 };
      advance(moving, 50);
      const baselineHand = width(outside);
      const baselineInside = pressure(inside);
      const baselineOutside = pressure(outside);
      const baselineHip = point("Pelvis").x;
      for (let i = 1; i <= 14; i++) {
        advance({ ...moving, player: { yaw: hover.player.yaw + direction * i * 0.048 } }, 1);
      }
      const modelYaw = -hover.player.yaw - direction * 14 * 0.048 + Math.PI;
      const boardUp = axis(new T.Vector3(0, 1, 0)).applyAxisAngle(
        new T.Vector3(0, 1, 0),
        -modelYaw,
      );
      expect(boardUp.x * direction).toBeLessThan(-0.12);
      expect((point("Pelvis").x - baselineHip) * direction).toBeLessThan(-0.09);
      expect(width(outside) - baselineHand).toBeGreaterThan(0.06);
      expect(pressure(inside) - baselineInside).toBeGreaterThan(0.012);
      expect(pressure(outside) - baselineOutside).toBeLessThan(-0.012);
      touchDeck();
    }

    const moving = { ...hover, speed: 26 };
    advance(moving, 55);
    const cruiseHip = point("Pelvis");
    const cruiseNose = pitch();
    advance(hover, 10);
    const stoppedHip = point("Pelvis");
    expect(cruiseHip.z - stoppedHip.z).toBeGreaterThan(0.12);
    expect(cruiseHip.y - stoppedHip.y).toBeGreaterThan(0.025);
    expect(pitch() - cruiseNose).toBeGreaterThan(0.1);
    expect(pressure(rear)).toBeLessThan(-0.012);
    expect(pressure(lead) - pressure(rear)).toBeGreaterThan(0.015);
    touchDeck();

    advance(hover, 150);
    expect(point("Pelvis").z).toBeCloseTo(hoveringHip.z, 3);
    expect(pitch()).toBeCloseTo(hoveringNose, 3);

    advance({ ...hover, falling: true, touchdownClearance: 0.14 }, 20);
    const reachingGround = point("Pelvis").y;
    advance({ ...hover, flying: false }, 1);
    expect(reachingGround - point("Pelvis").y).toBeGreaterThan(0.02);
    touchDeck();
    advance({ ...hover, flying: false }, 4);
    expect(reachingGround - point("Pelvis").y).toBeGreaterThan(0.055);
    touchDeck();
    flight.dispose();
  });
}
