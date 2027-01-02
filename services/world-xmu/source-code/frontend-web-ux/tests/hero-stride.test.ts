import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { characters } from "../../backend-service/characters";
import { BridgeDecks } from "../src/pages/home/bridge-decks";
import { Game } from "../src/pages/home/game";
import { heroBalance } from "../src/pages/home/hero-balance";
import { heroGait } from "../src/pages/home/hero-gait";
import { heroFootGround, heroLegs } from "../src/pages/home/hero-legs";

const flat = () => 0;

async function runningRig(id: string) {
  const file = new URL(`../public/assets/${id}.glb`, import.meta.url);
  const { scene, animations } = await new GLTFLoader()
    .register(() => ({ name: "unused-image", loadTexture: async () => new T.Texture() }))
    .parseAsync(await Bun.file(file).arrayBuffer(), "");
  const legs = heroLegs(scene)!;
  const body = heroBalance(scene)!;
  const rotation = new T.Quaternion();
  const toward = new T.Vector3();
  const mixer = new T.AnimationMixer(scene);
  const run = mixer.clipAction(animations.find((clip) => clip.name === "Run")!).play();
  run.timeScale = 0;
  function shoe(side: "L" | "R") {
    const shin = scene.getObjectByName("Shin_" + side)!;
    const boot = scene.getObjectByName("Boot_" + side)!;
    // The meshes face +Z, but the GLBs do not share a local boot axis.
    const toe = new T.Vector3(0, 0, 1).applyQuaternion(boot.getWorldQuaternion(rotation).invert());
    const ankle = boot.getWorldPosition(new T.Vector3());
    const centre = boot.worldToLocal(
      new T.Vector3(
        ankle.x + (side === "L" ? 0.004 : -0.004),
        0,
        ankle.z + (ankle.y > 0.12 ? 0.043 : 0.041),
      ),
    );
    const knee = new T.Vector3();
    const sole = new T.Vector3();
    return () => {
      boot.getWorldPosition(ankle);
      shin.getWorldPosition(knee);
      toward.copy(toe).applyQuaternion(boot.getWorldQuaternion(rotation));
      return {
        opening: T.MathUtils.radToDeg(knee.sub(ankle).angleTo(toward)),
        sole: boot.localToWorld(sole.copy(centre)),
      };
    };
  }
  const left = shoe("L");
  const right = shoe("R");
  return (hz: number) => {
    const dt = 1 / hz;
    const gait = heroGait();
    const p = { x: 0, z: 0, yaw: 0 };
    let speed = 0;
    let stride = 0;
    function tick(target: number, yaw = 0) {
      // Same immediate travel and damped heading as the keyboard controller.
      const turn = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw));
      p.yaw += turn * (1 - Math.exp(-17 * dt));
      speed += T.MathUtils.clamp(target - speed, -29 * dt, 29 * dt);
      p.x += Math.sin(yaw) * dt * speed;
      p.z -= Math.cos(yaw) * dt * speed;
      stride += dt * speed * 2.48;
      const frame = gait.sample(p, dt, 0);
      scene.rotation.y = Math.PI - p.yaw;
      scene.position.set(p.x, 0.022, p.z);
      legs.reset();
      body.reset();
      run.time = (stride / (Math.PI * 2)) % 1;
      mixer.update(dt);
      body.pose(frame);
      legs.pose(frame, flat);
      const a = left();
      const b = right();
      const dx = a.sole.x - b.sole.x;
      const dz = a.sole.z - b.sole.z;
      return {
        phase: frame.phase,
        left: a.sole,
        right: b.sole,
        width: -Math.cos(p.yaw) * dx - Math.sin(p.yaw) * dz,
        spread: a.sole.distanceTo(b.sole),
        minAngle: Math.min(a.opening, b.opening),
        maxAngle: Math.max(a.opening, b.opening),
      };
    }
    tick(0);
    return tick;
  };
}

for (const id of [...Object.keys(characters), "egret"]) {
  test(
    id + " rolls the boots with the recovering shin and keeps each foot on its own side",
    async () => {
      const start = await runningRig(id);
      for (const hz of [30, 60]) {
        for (const speed of [1.6, 4.35, 10]) {
          const tick = start(hz);
          let planted: T.Vector3 | undefined;
          const stance = speed === 10 ? 0.32 : speed === 4.35 ? 0.43 : 0.62;
          for (let i = 0; i < 2 * hz; i++) {
            const f = tick(speed);
            if (i < hz / 2) continue;
            expect(f.minAngle).toBeGreaterThan(52);
            expect(f.maxAngle).toBeLessThan(135);
            expect(f.width).toBeGreaterThan(0.075);
            expect(f.width).toBeLessThan(0.34);
            const phase = f.phase % 1;
            if (phase >= stance * 0.22 && phase < stance * 0.56) {
              planted ??= f.left.clone();
              expect(f.left.distanceTo(planted)).toBeLessThan(0.035);
            } else planted = undefined;
          }
          for (let i = 0; i < hz; i++) tick(0);
          const stop = tick(0);
          const a = stop.left.clone(),
            b = stop.right.clone();
          for (let i = 0; i < hz / 4; i++) {
            const f = tick(0);
            expect(f.left.distanceTo(a)).toBeLessThan(0.003);
            expect(f.right.distanceTo(b)).toBeLessThan(0.003);
          }
        }
        // On the Haiyun straight, turning a fraction of a stride later can
        // cross the legs instead of splaying them. The distance alone misses it.
        for (const [speed, duration] of [
          [1.6, 1.033],
          [4.35, 1.033],
          [10, 1.033],
          [10, 1.22],
        ] as const) {
          for (const sign of [1, -1]) {
            const tick = start(hz);
            const side = (sign * Math.PI) / 2;
            for (let i = 0; i < Math.round(hz * duration); i++) tick(speed, side);
            for (let i = 0; i < hz / 2; i++) {
              const f = tick(speed, -side);
              expect(f.width).toBeGreaterThan(0.05);
              expect(f.width).toBeLessThan(0.5);
              expect(f.spread).toBeLessThan(1.4);
              expect(f.minAngle).toBeGreaterThan(45);
              expect(f.maxAngle).toBeLessThan(145);
            }
          }
        }
        // A stationary reversal has no velocity impulse. The planted
        // heel still has to pivot before the body turns past it.
        for (const sign of [1, -1]) {
          const tick = start(hz);
          const side = (sign * Math.PI) / 2;
          for (let i = 0; i < Math.round(hz * 1.03); i++) tick(1.45, side);
          for (let i = 0; i < Math.round(hz * 1.3); i++) tick(0, side);
          for (let i = 0; i < hz / 2; i++) {
            const f = tick(1.45, -side);
            expect(f.width).toBeGreaterThan(0.05);
            expect(f.width).toBeLessThan(0.5);
            expect(f.minAngle).toBeGreaterThan(45);
          }
        }
      }
    },
  );
}

test("foot placement follows the occupied deck or roof at a crossing", () => {
  const g = new Game();
  const x = -870.5,
    z = 276.75;
  const decks = new BridgeDecks();
  g.bridges = decks;
  for (const [id, y] of [
    [1, 8],
    [2, 17],
  ] as const)
    decks.flat(
      id,
      6,
      [
        [x - 10, z],
        [x + 10, z],
      ],
      y,
      "crossing",
    );
  const start = g.snapshot();
  const player = { x, z, yaw: 0 };
  for (const bridgeId of [1, 2]) {
    g.restore({ ...start, player, onOverpass: true, bridgeId });
    expect(g.onFoot).toBe(true);
    expect(g.walkingOnGround).toBe(false);
    expect(heroFootGround(g)(x + 0.2, z)).toBe(bridgeId === 1 ? 8 : 17);
  }
  const roof = { x: -719, z: 14, yaw: 0 };
  g.roofSurface = (u) => (u < roof.x + 0.4 ? 36 : 18);
  g.restore({ ...start, player: roof, rooftop: true });
  expect(g.onRoof && g.onFoot).toBe(true);
  expect(heroFootGround(g)(roof.x + 0.5, roof.z)).toBe(36);
  g.restore({ ...start, player: roof, flightY: 60 });
  expect(g.onFoot).toBe(false);
});
