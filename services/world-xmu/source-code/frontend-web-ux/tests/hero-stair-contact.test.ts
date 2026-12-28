import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { heroFootGround, heroLegs, type FootGround } from "../src/pages/home/hero-legs";
import { heroBalance } from "../src/pages/home/hero-balance";
import { heroGait, type HeroGait } from "../src/pages/home/hero-gait";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { Campus } from "../src/pages/home/campus";
import { Game, groundLevel } from "../src/pages/home/game";

async function pilot(character: string) {
  const file = new URL(`../public/assets/${character}.glb`, import.meta.url);
  const { scene, animations } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const legs = heroLegs(scene)!;
  const point = new T.Vector3();
  const feet = ["L", "R"].map((side) => {
    const boot = scene.getObjectByName("Boot_" + side)!;
    const sole = new T.Vector3();
    const forward = boot.getWorldPosition(sole).y > 0.12 ? 0.043 : 0.041;
    const rest = boot
      .getWorldPosition(sole)
      .add(new T.Vector3(side === "L" ? 0.004 : -0.004, -sole.y, forward));
    const centre = boot.worldToLocal(rest);
    const samples: [T.SkinnedMesh, number][] = [];
    scene.traverse((node) => {
      if (!(node instanceof T.SkinnedMesh)) return;
      const joints = node.geometry.getAttribute("skinIndex");
      const weights = node.geometry.getAttribute("skinWeight");
      const bootIndex = node.skeleton.bones.findIndex((bone) => bone === boot);
      if (bootIndex < 0) return;
      node.skeleton.update();
      for (let i = 0; i < joints.count; i += 3) {
        let weight = 0;
        for (let j = 0; j < 4; j++) {
          if (joints.getComponent(i, j) === bootIndex) weight += weights.getComponent(i, j);
        }
        if (weight < 0.8) continue;
        node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld);
        if (point.y < 0.022) samples.push([node, i]);
      }
    });
    expect(samples.length).toBeGreaterThan(24);
    return {
      centre: () => boot.localToWorld(centre.clone()),
      gap(ground: FootGround) {
        let lowest = Infinity;
        for (const [mesh, i] of samples) {
          mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld);
          lowest = Math.min(lowest, point.y - ground(point.x, point.z));
        }
        return lowest;
      },
    };
  });
  const mixer = new T.AnimationMixer(scene);
  const idle = mixer.clipAction(animations.find((clip) => clip.name === "Idle")!).play();
  const run = mixer.clipAction(animations.find((clip) => clip.name === "Run")!);
  const balance = heroBalance(scene)!;
  let current = idle;
  function frame(
    gait: HeroGait,
    ground: FootGround,
    x: number,
    z: number,
    heading: number,
    movement: { speed: number; stride: number; y: number },
  ) {
    scene.position.set(x, movement.y + 0.022, z);
    scene.rotation.y = heading;
    legs.reset();
    balance.reset();
    const action = movement.stride && movement.speed > 0.1 ? run : idle;
    if (action !== current) {
      current.fadeOut(0.18);
      action.reset().fadeIn(0.18).play();
      current = action;
    }
    action.timeScale = action === run ? 0 : 0.35;
    if (action === run) action.time = (movement.stride / (Math.PI * 2)) % 1;
    mixer.update(gait.dt);
    balance.pose(gait);
    legs.pose(gait, ground);
    scene.updateMatrixWorld(true);
    scene.traverse((node) => {
      if (node instanceof T.SkinnedMesh) node.skeleton.update();
    });
  }
  return { feet, frame };
}

// Same W16 pose and controls as the reviewer, with time to check the settled pose.
const motion = [
  [0, 0, false, 0.416],
  [0, 1, false, 0.633],
  [0, 0, false, 0.416],
  [0, -1, false, 0.917],
  [0, 0, false, 0.409],
  [-1, 0, true, 1.133],
  [1, 0, true, 1.032],
  [0, 0, false, 1.15],
] as const;

for (const name of ["linyu", "zhiqing"])
  test(name + " clears W16 treads with bounded landing travel at 30 and 60 Hz", async () => {
    for (const hz of [30, 60]) {
      const { feet, frame } = await pilot(name);
      const game = new Game();
      haiyunNeighbors(new Campus(new T.Scene(), game, false));
      expect(game.walkTo({ x: 701.95, z: 408.67 }, 7.21)).toBe(true);
      game.view = 12.569092653589816;
      game.pitch = -0.039999847412109435;
      const gait = heroGait();
      const ground: FootGround = (x, z) => game.walks?.sample(x, z, 0)?.y ?? groundLevel(x, z);
      const visited = [new Set<number>(), new Set<number>()];
      const dt = 1 / hz;
      let previous = feet.map((foot) => foot.centre());
      let previousGaps = [Infinity, Infinity];
      let peakTravel = 0;
      let minimumGap = 0;
      let sprintSpread = 0;
      let settled: T.Vector3[] | undefined;
      for (const [part, [side, forward, sprint, duration]] of motion.entries()) {
        for (let i = 0; i < Math.round(duration * hz); i++) {
          game.tick(dt, side, forward, sprint, false);
          const { x, z, yaw } = game.player;
          const support = game.footSupport;
          const stair = support?.deck.count ? support.deck : undefined;
          let y = game.height;
          if (stair && support) {
            const mid = Math.min(stair.top, game.walkCameraHeight(support) + stair.rise * 0.5);
            y += (mid - support.y) * T.MathUtils.smoothstep(game.speed, 0, 0.65);
            if (part === 1 || part === 3) visited[part === 1 ? 0 : 1]!.add(support.y);
          }
          frame(
            gait.sample(game.player, dt, support?.y ?? game.height),
            heroFootGround(game),
            x,
            z,
            Math.PI - yaw,
            { speed: game.speed, stride: game.stride, y },
          );
          const centres = feet.map((foot) => foot.centre());
          const gaps = feet.map((foot) => foot.gap(ground));
          minimumGap = Math.min(minimumGap, ...gaps);
          if (part === 1 || part === 3) {
            for (const [j, centre] of centres.entries()) {
              if (gaps[j]! < 0.025 && previousGaps[j]! < 0.025)
                peakTravel = Math.max(peakTravel, centre.distanceTo(previous[j]!));
            }
          }
          if (sprint) sprintSpread = Math.max(sprintSpread, centres[0]!.distanceTo(centres[1]!));
          if (part === 7 && i > 0.85 * hz) {
            settled ??= centres;
            for (const [j, centre] of centres.entries())
              expect(centre.distanceTo(settled[j]!)).toBeLessThan(0.003);
          }
          previous = centres;
          previousGaps = gaps;
        }
      }
      expect([...visited[0]!].sort()).toEqual([...visited[1]!].sort());
      expect(visited[0]!.size).toBe(3);
      expect(peakTravel).toBeLessThan(hz === 30 ? 0.103 : 0.088);
      expect(minimumGap).toBeGreaterThan(-0.006);
      expect(sprintSpread).toBeLessThan(1.48);
    }
  });
