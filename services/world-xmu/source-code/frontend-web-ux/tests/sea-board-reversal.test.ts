import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BoardFlightMotion } from "../src/pages/home/board-flight-motion";
import { createFlight } from "../src/pages/home/roster-flight";

const active = {
  flying: true,
  falling: false,
  firstPerson: false,
  closeCamera: false,
  biking: false,
  boosted: false,
};

for (const character of ["linyu", "zhiqing"] as const) {
  test(`${character} loads the board before extending and sheds its wake along actual travel`, async () => {
    const file = new URL(`../public/assets/${character}.glb`, import.meta.url);
    const { scene: hero, animations } = await new GLTFLoader()
      .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
      .parseAsync(await Bun.file(file).arrayBuffer(), "");
    const group = new T.Group();
    group.position.set(-563.95, 54, -222.41);
    group.add(hero);
    hero.rotation.y = Math.PI;
    const lead = character === "linyu" ? "L" : "R";
    let grip: T.SkinnedMesh | undefined;
    hero.traverse((mesh) => {
      if (mesh instanceof T.SkinnedMesh && (mesh.material as T.Material).name === "Grip")
        grip = mesh;
    });
    if (!grip) throw new Error("Missing rider sole mesh");
    const soles = grip;
    const mixer = new T.AnimationMixer(hero);
    mixer.clipAction(animations.find(({ name }) => name === "Hover")!).play();
    const flight = createFlight(group, hero, character);
    const motion = new BoardFlightMotion();
    const view = 0.61;
    const right = new T.Vector3(Math.cos(view), 0, Math.sin(view));
    let yaw = view;
    let time = 0;

    function advance(lateral: -1 | 0 | 1, frames: number) {
      const dt = 0.02;
      const heading = view + (lateral * Math.PI) / 2;
      const request = lateral ? 26 : 0;
      for (let i = 0; i < frames; i++) {
        motion.advance(dt, heading, request);
        yaw = motion.finish(dt, motion.dx, motion.dz, yaw, heading, lateral, request);
        group.position.x += motion.dx;
        group.position.z += motion.dz;
        group.rotation.set(0.12, -yaw, -0.07, "YXZ");
        flight.resetPose();
        mixer.update(dt);
        time += dt;
        flight.update(
          {
            ...active,
            player: { yaw },
            speed: Math.hypot(motion.dx, motion.dz) / dt,
            boardFlight: motion,
          },
          time,
          dt,
        );
      }
    }
    function point(name: string) {
      return hero.worldToLocal(hero.getObjectByName(name)!.getWorldPosition(new T.Vector3()));
    }
    function kneeFlex() {
      const knee = point(`Shin_${lead}`);
      return (
        Math.PI -
        point(`Thigh_${lead}`)
          .sub(knee)
          .angleTo(point(`Boot_${lead}`).sub(knee))
      );
    }

    advance(0, 32);
    const board = group.getObjectByName("Sea · transparent board")!;
    const wake = group.getObjectByName("Sea · breakers") as T.Mesh;
    const spray = group.getObjectByName("Sea · airborne spray") as T.InstancedMesh;
    const positions = wake.geometry.getAttribute("position");
    const centerPath = positions.count / 3;
    const tail = new T.Vector3();
    const velocity = () => new T.Vector3(motion.vx, 0, motion.vz);
    function ribbonCenter(i: number) {
      const start = new T.Vector3().fromBufferAttribute(positions, i);
      const end = new T.Vector3().fromBufferAttribute(positions, i + 1);
      return wake.localToWorld(start.lerp(end, 0.5));
    }
    function expectTrailing() {
      expect(wake.visible && spray.visible).toBe(true);
      group.updateMatrixWorld(true);
      board.localToWorld(tail.set(0, -0.063, 0.6));
      expect(ribbonCenter(centerPath).distanceTo(tail)).toBeLessThan(1e-6);
      const backward = velocity().normalize().negate();
      const end = ribbonCenter(2 * centerPath - 4).sub(tail);
      end.y = 0;
      expect(end.normalize().dot(backward)).toBeGreaterThan(0.98);
      const matrix = new T.Matrix4();
      const point = new T.Vector3();
      const centroid = new T.Vector3();
      for (let i = 0; i < spray.count; i++) {
        spray.getMatrixAt(i, matrix);
        centroid.add(spray.localToWorld(point.setFromMatrixPosition(matrix)));
      }
      expect(centroid.divideScalar(spray.count).sub(tail).dot(backward)).toBeGreaterThan(0.17);
    }
    function expectPlanted() {
      group.updateMatrixWorld(true);
      const intoBoard = board.matrixWorld.clone().invert().multiply(soles.matrixWorld);
      const vertices = soles.geometry.getAttribute("position");
      const gaps = [Infinity, Infinity];
      const vertex = new T.Vector3();
      for (let i = 0; i < vertices.count; i++) {
        vertex.fromBufferAttribute(vertices, i);
        if (vertex.y > 0.01) continue;
        const side = vertex.x > 0 ? 0 : 1;
        soles.applyBoneTransform(i, vertex).applyMatrix4(intoBoard);
        gaps[side] = Math.min(gaps[side]!, vertex.y);
      }
      for (const gap of gaps) {
        expect(gap).toBeGreaterThan(0.004);
        expect(gap).toBeLessThan(0.019);
      }
    }

    advance(1, 8);
    expectPlanted();
    advance(1, 42);
    const cruise = point("Pelvis");
    const cruiseKnee = kneeFlex();
    expectTrailing();
    advance(-1, 9);
    expect(velocity().dot(right)).toBeGreaterThan(1);
    const loaded = point("Pelvis");
    const loadedKnee = kneeFlex();
    expect(loaded.y).toBeLessThan(cruise.y - 0.1);
    expect(loaded.z).toBeLessThan(cruise.z - 0.13);
    expect(loadedKnee).toBeGreaterThan(cruiseKnee + 0.22);
    expectTrailing();
    expectPlanted();
    advance(-1, 4);
    expect(wake.visible).toBe(false);
    expect(spray.visible).toBe(false);
    advance(-1, 3);
    expect(velocity().dot(right)).toBeLessThan(-4);
    const facing = new T.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
    expect(facing.dot(velocity().normalize())).toBeLessThan(0.5);
    expectTrailing();
    advance(-1, 9);
    const extended = point("Pelvis");
    expect(extended.y).toBeGreaterThan(loaded.y + 0.12);
    expect(extended.z).toBeGreaterThan(loaded.z + 0.16);
    expect(kneeFlex()).toBeLessThan(loadedKnee - 0.3);
    expectPlanted();
    advance(0, 12);
    expect(wake.visible).toBe(false);
    expect(spray.visible).toBe(false);
    flight.update(
      {
        ...active,
        falling: true,
        player: { yaw },
        speed: 0,
        touchdownClearance: 0.15,
        boardFlight: motion,
      },
      time + 0.02,
      0.02,
    );
    expect(wake.visible && spray.visible).toBe(true);
    expectPlanted();
    flight.dispose();
  });
}
