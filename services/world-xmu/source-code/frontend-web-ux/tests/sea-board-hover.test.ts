import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { BoardFlightMotion } from "../src/pages/home/board-flight-motion";
import { createFlight } from "../src/pages/home/roster-flight";

const dt = 0.02;
const view = 2.351;
const active = {
  flying: true,
  falling: false,
  firstPerson: false,
  closeCamera: false,
  biking: false,
  boosted: false,
};

for (const character of ["linyu", "zhiqing"] as const) {
  test(`${character} keeps heel and forefoot supported when the board settles to hover`, async () => {
    const url = new URL(`../public/assets/${character}.glb`, import.meta.url);
    const { scene: hero, animations } = await new GLTFLoader()
      .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
      .parseAsync(await Bun.file(url).arrayBuffer(), "");
    const reference =
      character === "linyu"
        ? { x: -626.13, z: -266.54, yaw: 2.94, reverseFrames: 67 }
        : { x: -620.63, z: -272.1, yaw: 0.78, reverseFrames: 124 };
    const group = new T.Group();
    group.position.set(reference.x, 52, reference.z);
    group.add(hero);
    hero.rotation.y = Math.PI;
    let grip: T.SkinnedMesh | undefined;
    hero.traverse((mesh) => {
      if (mesh instanceof T.SkinnedMesh && (mesh.material as T.Material).name === "Grip")
        grip = mesh;
    });
    if (!grip) throw new Error("Missing rider sole mesh");
    const soles = grip;
    const vertices = soles.geometry.getAttribute("position");
    // Compare each foot's heel and forefoot independently. A whole-foot
    // minimum can pass even when the opposite end stays visibly lifted.
    const feet = [1, -1].map((side) => {
      const bottom = Array.from({ length: vertices.count }, (_, i) => i).filter(
        (i) => vertices.getY(i) <= 0.01 && vertices.getX(i) * side > 0,
      );
      const heel = Math.min(...bottom.map((i) => vertices.getZ(i)));
      const toe = Math.max(...bottom.map((i) => vertices.getZ(i)));
      return {
        heel: bottom.filter((i) => vertices.getZ(i) < heel + (toe - heel) * 0.24),
        forefoot: bottom.filter((i) => vertices.getZ(i) > toe - (toe - heel) * 0.32),
      };
    });
    const mixer = new T.AnimationMixer(hero);
    mixer.clipAction(animations.find(({ name }) => name === "Hover")!).play();
    const flight = createFlight(group, hero, character);
    const motion = new BoardFlightMotion();
    let yaw = reference.yaw;
    let time = 0;

    function advance(lateral: -1 | 0 | 1, frames = 1) {
      const heading = view + (lateral * Math.PI) / 2;
      const request = lateral ? 26 : 0;
      for (let i = 0; i < frames; i++) {
        motion.advance(dt, heading, request);
        yaw = motion.finish(dt, motion.dx, motion.dz, yaw, heading, lateral, request);
        group.position.x += motion.dx;
        group.position.z += motion.dz;
        group.rotation.y = -yaw;
        flight.resetPose();
        mixer.update(dt);
        time += dt;
        flight.update(
          {
            ...active,
            player: { yaw },
            speed: Math.hypot(motion.vx, motion.vz),
            boardFlight: motion,
          },
          time,
          dt,
        );
      }
    }

    advance(0, 32);
    const board = group.getObjectByName("Sea · transparent board")!;
    const up = new T.Vector3(0, 1, 0);
    const ray = new T.Raycaster();
    const position = new T.Vector3();
    const origin = new T.Vector3();
    const direction = new T.Vector3();
    const toBoard = new T.Matrix4();
    function surfaceGaps(indices: number[]) {
      const gaps = indices.map((index) => {
        position.fromBufferAttribute(vertices, index);
        soles.applyBoneTransform(index, position).applyMatrix4(toBoard);
        origin.set(position.x, 0.3, position.z);
        ray.set(board.localToWorld(origin), direction);
        const hit = ray.intersectObjects(board.children)[0];
        if (!hit) throw new Error("Sole sample is outside the board surface");
        return position.y - board.worldToLocal(hit.point).y;
      });
      return { best: Math.min(...gaps), worst: Math.max(...gaps) };
    }
    function expectSupported() {
      group.updateMatrixWorld(true);
      toBoard.copy(board.matrixWorld).invert().multiply(soles.matrixWorld);
      direction.copy(up).transformDirection(board.matrixWorld).negate();
      for (const { heel, forefoot } of feet) {
        const heelGap = surfaceGaps(heel);
        const forefootGap = surfaceGaps(forefoot);
        // Allow tread depth and the shallow recesses between traction ridges.
        expect(heelGap.best).toBeGreaterThanOrEqual(0);
        expect(heelGap.best).toBeLessThan(0.006);
        expect(heelGap.worst).toBeLessThan(0.009);
        expect(forefootGap.best).toBeGreaterThanOrEqual(0);
        expect(forefootGap.best).toBeLessThan(0.006);
        expect(forefootGap.worst).toBeLessThan(0.019);
      }
    }
    function pelvis() {
      const joint = hero.getObjectByName("Pelvis")!;
      return board.worldToLocal(joint.getWorldPosition(new T.Vector3()));
    }

    function expectCentered(hip: T.Vector3) {
      // The pads straddle z = -0.01 in board space.
      expect(Math.abs(hip.x)).toBeLessThan(0.027);
      expect(Math.abs(hip.z + 0.01)).toBeLessThan(0.018);
    }

    expectSupported();
    const hover = pelvis();
    expectCentered(hover);
    advance(1, 50);
    advance(-1, reference.reverseFrames);
    const cruise = pelvis();
    let previous = cruise;
    let lowest = cruise.y;
    for (let i = 0; i < 33; i++) {
      advance(0);
      const hip = pelvis();
      lowest = Math.min(lowest, hip.y);
      expect(hip.distanceTo(previous)).toBeLessThan(0.07);
      previous = hip;
    }
    expect(motion.vx).toBe(0);
    expect(motion.vz).toBe(0);
    expect(lowest).toBeLessThan(cruise.y - 0.08);
    expect(previous.y).toBeGreaterThan(lowest + 0.12);
    expect(previous.y).toBeCloseTo(hover.y, 2);
    expectCentered(previous);
    expectSupported();
    flight.dispose();
  });
}
