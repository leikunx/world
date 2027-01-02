import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { characters } from "../../backend-service/characters";
import { heroFootGround, heroLegs, type FootGround } from "../src/pages/home/hero-legs";
import { heroBalance } from "../src/pages/home/hero-balance";
import { heroGait, type HeroGait } from "../src/pages/home/hero-gait";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { Campus } from "../src/pages/home/campus";
import { Game, groundLevel } from "../src/pages/home/game";
import { libraryLocal, libraryPoint } from "../src/pages/home/library-frame";
import { library, libraryProfile } from "../src/pages/home/library-steps";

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
      for (let i = 0; i < joints.count; i++) {
        let weight = 0;
        for (let j = 0; j < 4; j++) {
          if (joints.getComponent(i, j) === bootIndex) weight += weights.getComponent(i, j);
        }
        if (weight < 0.8) continue;
        node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld);
        // Include the raised toe shells that extend beyond the soles on
        // Changfeng and Egret. Every previous sole point stays in the set.
        if (point.y < 0.06) samples.push([node, i]);
      }
    });
    expect(samples.length).toBeGreaterThan(24);
    return {
      centre: () => boot.localToWorld(centre.clone()),
      knee: () => boot.parent!.getWorldPosition(new T.Vector3()),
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
  return { feet, frame, scene };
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

for (const name of [...Object.keys(characters), "egret"])
  test(name + " clears W16 treads with bounded landing travel at 30 and 60 Hz", async () => {
    for (const hz of [30, 60]) {
      // Also start straight on. A light stick can keep the toe against
      // the same riser long enough to see the transition into toe-off.
      const routes: {
        yaw: number;
        view: number;
        motion: readonly (readonly [number, number, boolean, number])[];
      }[] = [{ yaw: 7.21, view: 12.569092653589816, motion }];
      for (const [stick, up, pause, down] of [
        [1, 0.74, 1.75, 0.95],
        [1 / 3, 1.836, 1.732, 1.973],
      ] as const) {
        routes.push({
          yaw: 0.00272204,
          view: 0.00272204,
          motion: [
            [0, 0, false, 0.416],
            [0, stick, false, up],
            [0, 0, false, pause],
            [0, -stick, false, down],
            [0, 0, false, 1.25],
          ],
        });
      }
      for (const { yaw, view, motion: route } of routes) {
        const { feet, frame } = await pilot(name);
        const game = new Game();
        haiyunNeighbors(new Campus(new T.Scene(), game, false));
        expect(game.walkTo({ x: 701.95, z: 408.67 }, yaw)).toBe(true);
        game.view = view;
        game.pitch = -0.039999847412109435;
        const gait = heroGait();
        const ground: FootGround = (x, z) => game.walks?.sample(x, z, 0)?.y ?? groundLevel(x, z);
        const visited = [new Set<number>(), new Set<number>()];
        const dt = 1 / hz;
        let previous = feet.map((foot) => foot.centre());
        let previousGaps = [Infinity, Infinity];
        let peakTravel = 0;
        let climbGap = 0;
        let climbRise = 0;
        let minimumGap = 0;
        let sprintSpread = 0;
        let settled: T.Vector3[] | undefined;
        for (const [part, [side, forward, sprint, duration]] of route.entries()) {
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
            // Once the slow descent is lined up, the loaded boot must
            // settle on each tread even if the toe overhangs the step.
            if (part === 3 && forward === -1 / 3 && z > 407.8)
              expect(Math.min(...gaps)).toBeLessThan(0.05);
            // Check the whole slow ascent. A support test restricted to two
            // near-ground samples misses a floating stance or a snapped toe-off.
            if (part === 1 && forward === 1 / 3) {
              climbGap = Math.max(climbGap, Math.min(...gaps));
              for (const [j, centre] of centres.entries())
                climbRise = Math.max(climbRise, centre.y - previous[j]!.y);
            }
            if (part === 1 || part === 3) {
              for (const [j, centre] of centres.entries()) {
                if (gaps[j]! < 0.025 && previousGaps[j]! < 0.025)
                  peakTravel = Math.max(peakTravel, centre.distanceTo(previous[j]!));
              }
            }
            if (sprint) sprintSpread = Math.max(sprintSpread, centres[0]!.distanceTo(centres[1]!));
            if (part === route.length - 1 && i > 0.85 * hz) {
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
        expect(climbGap).toBeLessThan(0.04);
        expect(climbRise).toBeLessThan(hz === 30 ? 0.155 : 0.105);
        expect(peakTravel).toBeLessThan(hz === 30 ? 0.103 : 0.088);
        expect(minimumGap).toBeGreaterThan(-0.006);
        expect(sprintSpread).toBeLessThan(1.48);
      }
    }
  });

async function startClimb(name: string, startZ: number, hz: number) {
  const game = new Game();
  const campus = new Campus(new T.Scene(), game, false);
  haiyunNeighbors(campus);
  expect(game.walkTo({ x: 701.95, z: startZ }, 0.00272204)).toBe(true);
  game.view = game.player.yaw;
  const { feet, frame, scene } = await pilot(name);
  const gait = heroGait();
  const surface: FootGround = (x, z) => game.walks?.sample(x, z, 0)?.y ?? groundLevel(x, z);
  function step(stick: number, dt = 1 / hz) {
    game.tick(dt, 0, stick, false, false);
    draw(dt);
  }
  function draw(dt: number) {
    const { x, z, yaw } = game.player;
    const support = game.footSupport;
    let y = game.height;
    if (support?.deck.count) {
      const middle = Math.min(
        support.deck.top,
        game.walkCameraHeight(support) + support.deck.rise * 0.5,
      );
      y += (middle - support.y) * T.MathUtils.smoothstep(game.speed, 0, 0.65);
    }
    frame(
      gait.sample(game.player, dt, support?.y ?? game.height),
      heroFootGround(game),
      x,
      z,
      Math.PI - yaw,
      { speed: game.speed, stride: game.stride, y },
    );
  }
  return { game, feet, surface, step, draw, scene, campus };
}

function shinGuards(scene: T.Object3D) {
  return [2, 3, 5].map((id) => {
    const mesh = scene.getObjectByName("Changfeng_plates_" + id);
    if (!(mesh instanceof T.SkinnedMesh)) throw Error("Missing Changfeng armour");
    const vertices = Array.from(
      { length: mesh.geometry.getAttribute("position").count },
      () => new T.Vector3(),
    );
    return { mesh, vertices };
  });
}

function checkGuard(
  mesh: T.SkinnedMesh,
  vertices: T.Vector3[],
  surface: FootGround,
  label: string,
) {
  let gap = Infinity;
  for (const [j, point] of vertices.entries()) {
    mesh.getVertexPosition(j, point).applyMatrix4(mesh.matrixWorld);
    gap = Math.min(gap, point.y - surface(point.x, point.z));
  }
  expect(gap, label).toBeGreaterThan(0);
}

// Replay W16 frame intervals in milliseconds. The HUD substeps movement at
// 60 Hz, but the animator sees one pose per rendered frame, including stalls.
for (const [title, stick, times, lateInput = false] of [
  ["delayed first step uphill", 1, [33.3, 15.9, 18.1, 120, 16.7, 31.5, 18.4], true],
  [
    "delayed downhill turn from a stop",
    -1,
    [
      83.4, 16.7, 16.7, 15.7, 17.6, 16.7, 16.7, 16.7, 16.6, 16.8, 33.2, 33.4, 16.7, 16.7, 33.4,
      33.3, 16.7, 16.7, 33.4, 16.6, 16.7,
    ],
    true,
  ],
  ["first long frame uphill", 1, [1000 / 60, 33.4, 120, 16.6, 50.1, 33.4, 83.3]],
  [
    "long downhill turn at a walk",
    -1 / 3,
    [100.1, 35.6, 114.5, 33.3, 15.1, 18.3, 16.1, 50.6, 16.7, 33.3, 116.9, 32, 18, 16.6],
  ],
  [
    "long downhill turn at a run",
    -1,
    [
      1000 / 60,
      16.6,
      16.7,
      16.7,
      16.7,
      16.7,
      16.6,
      16.8,
      16.6,
      16.7,
      16.7,
      16.6,
      16.7,
      16.7,
      16.7,
      16.7,
      33.3,
      16.8,
      16.6,
      33.3,
      16.8,
    ],
  ],
] as const) {
  test("Changfeng clears the tread on a " + title, async () => {
    const { game, scene, feet, surface, step, draw } = await startClimb(
      "changfeng",
      stick < 0 ? 407.391 : 408.67,
      60,
    );
    const guards = shinGuards(scene);
    if (stick < 0) {
      step(0);
      for (let i = 0; i < 3; i++) step(1 / 3);
    }
    for (let i = 0; i < 90; i++) step(0);
    for (const [frame, ms] of times.entries()) {
      const dt = ms / 1000;
      // When input arrives at the end of an idle frame, movement has
      // advanced one tick but the animator receives the whole interval.
      const motionTime = lateInput && frame === 0 ? 1 / 60 : dt;
      for (let remaining = motionTime; remaining > 1e-8; remaining -= 1 / 60)
        game.tick(Math.min(remaining, 1 / 60), 0, stick, false, false);
      draw(dt);
      for (const { mesh, vertices } of guards)
        checkGuard(mesh, vertices, surface, mesh.name + " at frame " + frame);
      for (const foot of feet) expect(foot.gap(surface)).toBeGreaterThan(-0.006);
    }
  });
}
test("Changfeng turning downhill after a slow frame keeps each boot on its own side", async () => {
  for (const stick of [-1, -1 / 3]) {
    for (const times of [[0.1], [1 / 60, 0.117], [0.12]]) {
      const { game, feet, surface, step, draw } = await startClimb("changfeng", 407.391, 60);
      for (let i = 0; i < 90; i++) step(0);
      // A direction change just before a long frame can turn the hips
      // through most of a half turn before the next visible pose.
      for (const dt of [...times, 1 / 60, 1 / 60, 1 / 60, 1 / 60]) {
        for (let remaining = dt; remaining > 1e-8; remaining -= 1 / 60)
          game.tick(Math.min(remaining, 1 / 60), 0, stick, false, false);
        draw(dt);
        const span = feet[1]!.centre().sub(feet[0]!.centre());
        const { yaw } = game.player;
        const across = span.x * Math.cos(yaw) + span.z * Math.sin(yaw);
        // Two 19 cm boots need the full width even if their toes turn inward.
        expect(across).toBeGreaterThan(0.2);
        for (const foot of feet) expect(foot.gap(surface)).toBeGreaterThan(-0.006);
      }
    }
  }
});

test("Changfeng's shin guards clear the riser as the opposite boot lifts", async () => {
  // The upper corner can clip a plate above the boot even when every
  // sole sample is clear. Check the skinned vertices through toe-off.
  const triangle = new T.Triangle();
  for (const [start, pause] of [
    [409.485, 4],
    [409.488, 4],
    [409.49, 4],
    [409.489, 3],
    [409.49, 5],
    [409.49, 6],
  ] as const) {
    const { game, scene, surface, step, campus } = await startClimb("changfeng", start, 60);
    // At W16 the three nosings project past the walkable surface.
    // Use the rendered boxes so a plate crossing a corner between its
    // vertices is detected as well as a point below the tread.
    const deck = game.walks!.sample(701.95, 407.75, 0)!.deck;
    const edges: T.Box3[] = [];
    for (const [shape, items] of campus.bins) {
      if (!(shape instanceof T.BoxGeometry)) continue;
      shape.computeBoundingBox();
      for (const { matrix } of items) {
        const box = shape.boundingBox!.clone().applyMatrix4(matrix);
        if (
          box.min.x < 701.95 &&
          box.max.x > 701.95 &&
          box.min.z > deck.z - deck.depth &&
          box.min.z < deck.z + deck.depth &&
          box.max.z - box.min.z < 0.08 &&
          box.max.y > deck.top - deck.count * deck.rise &&
          box.max.y < deck.top + 0.01
        )
          edges.push(box);
      }
    }
    expect(edges).toHaveLength(3);
    const guards = shinGuards(scene);
    for (let i = 0; i < 25; i++) step(0);
    for (let i = 0; game.player.z > 408.68; i++) {
      if (i > 120) throw Error("W16 approach did not reach the stairs");
      step(1 / 3);
    }
    for (let i = 0; i < pause; i++) step(0);
    for (let i = 0; i <= 85; i++) {
      step(1 / 3);
      if (i < 29) continue;
      for (const { mesh, vertices } of guards) {
        const label = `${mesh.name} from ${start}, pause ${pause}, step ${i}`;
        checkGuard(mesh, vertices, surface, label);
        const indices = mesh.geometry.index;
        for (let n = 0; n < (indices?.count ?? vertices.length); n += 3) {
          triangle.set(
            vertices[indices?.getX(n) ?? n]!,
            vertices[indices?.getX(n + 1) ?? n + 1]!,
            vertices[indices?.getX(n + 2) ?? n + 2]!,
          );
          if (Math.min(triangle.a.y, triangle.b.y, triangle.c.y) > deck.top + 0.01) continue;
          for (const edge of edges)
            if (edge.intersectsTriangle(triangle)) throw Error(label + " intersects the nosing");
        }
      }
    }
  }
});

test("a short stop before a high step does not fold the swinging knee in one frame", async () => {
  for (const [name, start, pause, hz] of [
    ["changfeng", 409.19, 11, 60],
    ["changfeng", 409.06, 7, 60],
    ["changfeng", 409.31, 5, 30],
    ["changfeng", 409.17, 4, 30],
    ["egret", 410.25, 4, 60],
    ["egret", 410.1, 8, 30],
  ] as const) {
    const { game, step, feet } = await startClimb(name, start, hz);
    for (let i = 0; i < Math.round(0.416 * hz); i++) step(0);
    for (let i = 0; game.player.z > 408.68; i++) {
      if (i > 3 * hz) throw Error("W16 approach did not reach the stairs");
      step(1 / 3);
    }
    for (let i = 0; i < pause; i++) step(0);
    for (let i = 0; i < hz; i++) {
      const previous = feet.map((foot) => foot.knee().y);
      step(1 / 3);
      for (const [j, foot] of feet.entries()) {
        expect(
          Math.abs(foot.knee().y - previous[j]!),
          `${name} ${start}, ${hz} Hz, knee ${j}, step ${i}`,
        ).toBeLessThan(hz === 60 ? 0.105 : 0.155);
      }
    }
  }
});

test("a slow uphill restart spreads the heel lift over successive steps", async () => {
  for (const [name, stop, pause] of [
    ["changfeng", 408.5, 8],
    ["changfeng", 408.5, 10],
    ["changfeng", 408.5, 12],
    ["changfeng", 408.68, 8],
    ["changfeng", 408.68, 9],
    ["egret", 408.5, 9],
    ["egret", 408.5, 10],
  ] as const) {
    const { game, step, scene, feet, surface } = await startClimb(name, 409.71, 60);
    const ankles = ["L", "R"].map((side) => scene.getObjectByName("Boot_" + side)!);
    const point = new T.Vector3();
    for (let i = 0; i < 25; i++) step(0);
    // Release on either side of the approach to the first riser. Start
    // again while the heel returns and the toe still has a tread to clear.
    for (let i = 0; game.player.z > stop; i++) {
      if (i >= 120) throw Error("W16 approach did not reach the stairs");
      step(1 / 3);
    }
    for (let i = 0; i < pause; i++) step(0);
    for (let i = 0; i < 60; i++) {
      const previous = ankles.map((bone) => bone.getWorldPosition(point).y);
      const centres = feet.map((foot) => foot.centre());
      step(1 / 3);
      const gaps = feet.map((foot) => foot.gap(surface));
      expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
      expect(Math.min(...gaps)).toBeLessThan(0.025);
      for (const [j, bone] of ankles.entries()) {
        const rise = bone.getWorldPosition(point).y - previous[j]!;
        expect(Math.abs(rise), `ankle ${j} after ${pause} idle frames at step ${i}`).toBeLessThan(
          0.105,
        );
        expect(feet[j]!.centre().distanceTo(centres[j]!)).toBeLessThan(0.105);
      }
    }
    expect(game.player.z).toBeLessThan(408);
  }
});

test("a slow ascent across a long frame still transfers weight to the leading shoe", async () => {
  for (const name of ["lanyu", "changfeng"]) {
    for (const stop of [408.45, 408.44]) {
      const { game, feet, surface, step } = await startClimb(name, 410.23, 60);
      function approach(end: number) {
        for (let i = 0; game.player.z > end; i++) {
          if (i > 360) throw Error("W16 approach did not reach " + end);
          step(1 / 3);
        }
      }
      for (let i = 0; i < 25; i++) step(0);
      approach(stop);
      for (let i = 0; i < 120; i++) step(0);
      approach(408.2);
      // The next update takes the body up one tread with the heel still in the air.
      for (let i = 0; i < 30; i++) {
        step(1 / 3, i === 0 ? 0.12 : 1 / 60);
        const gap = Math.min(...feet.map((foot) => foot.gap(surface)));
        expect(gap).toBeGreaterThan(-0.006);
        expect(gap, `${name} after stopping near ${stop}, frame ${i}`).toBeLessThan(0.04);
      }
    }
  }
});

test("a long boot keeps weight on the pavement until the first high step lands", async () => {
  const { game, feet, surface, step, draw, scene } = await startClimb("changfeng", 408.67, 60);
  const guards = shinGuards(scene);
  for (let i = 0; i < 90; i++) step(0);
  // An idle frame with late input followed by a run onto W16. A single
  // rendered stride covers the first two steps as the run slows to a walk.
  const times = [
    84.7, 15.7, 17.8, 16.6, 16.8, 33.2, 33.5, 33.4, 33.4, 33.3, 50.1, 66.6, 16.8, 49.8,
  ];
  for (const [i, ms] of times.entries()) {
    const dt = ms / 1000;
    for (let left = i === 0 ? 1 / 60 : dt; left > 1e-8; left -= 1 / 60)
      game.tick(Math.min(left, 1 / 60), 0, 1, false, false);
    draw(dt);
    for (const { mesh, vertices } of guards) checkGuard(mesh, vertices, surface, mesh.name);
    const low = Math.min(...feet.map((foot) => foot.gap(surface)));
    expect(low, `ground at frame ${i}`).toBeGreaterThan(-0.006);
    expect(low, `support at frame ${i}`).toBeLessThan(0.025);
  }
  expect(game.player.z).toBeCloseTo(407.78446, 4);
});

test("a long boot clears the next riser without a second abrupt lift at full input", async () => {
  for (const name of ["changfeng", "egret"]) {
    const { game, feet, surface, step } = await startClimb(name, 408.67, 60);
    for (let i = 0; i < 25; i++) step(0);
    let samples = 0;
    for (let i = 0; i < 30; i++) {
      const before = feet.map((foot) => foot.centre());
      const knees = feet.map((foot) => foot.knee());
      step(1);
      // The first swing is rapid. Check the second riser after the run
      // slows on the stairs, including a foot still above the surface.
      // A nearly folded knee can jump just after the toe clears the step.
      if (game.player.z > 408.28 || game.player.z < 407.93) continue;
      for (const [j, foot] of feet.entries()) {
        const centre = foot.centre();
        expect(foot.gap(surface)).toBeGreaterThan(-0.006);
        expect(centre.y - before[j]!.y, `${name} step ${i}`).toBeLessThan(0.105);
        expect(foot.knee().y - knees[j]!.y, `${name} knee ${j} at step ${i}`).toBeLessThan(0.105);
      }
      if (game.player.z >= 408.07) samples++;
    }
    expect(samples).toBeGreaterThan(4);
  }
});

test("walking to W16 and pausing keeps a supporting shoe on the next climb and descent", async () => {
  // Walk in from different distances. A fresh placement would lose the
  // unfinished stride that used to leave both shoes above the next step.
  for (const [name, hz, startZ, pauseSeconds = 1.65] of [
    ["lanyu", 30, 409.06],
    ["lanyu", 60, 409.19],
    ["lanyu", 60, 410.44],
    ["changfeng", 60, 410.23],
    ["egret", 120, 408.67],
    // Resume while the free shoe is still returning under the hips.
    ["lanyu", 30, 409.06, 0.4],
    ["lanyu", 60, 409.19, 0.4],
    // Include the front shell as the long boot passes the second riser.
    ["changfeng", 30, 410.44],
    ["changfeng", 30, 409.69, 2 / 30],
    ["changfeng", 60, 409.71],
    ["changfeng", 60, 409.19],
    ["changfeng", 60, 410.23, 0.4],
    ["changfeng", 60, 409.42, 0.25],
    ["changfeng", 30, 410.23, 0.15],
    // Interrupt the return to idle. The same input catches opposite
    // boots in mid-air depending on the length of the approach.
    ["changfeng", 60, 410.44, 0.15],
    ["changfeng", 60, 409.71, 0.15],
    ["changfeng", 60, 409.42, 7 / 60],
    ["changfeng", 60, 409.27, 13 / 60],
    ["changfeng", 60, 410.23, 0.15],
    ["egret", 60, 409.95, 4 / 60],
    ["lanyu", 60, 409.19, 5 / 60],
  ] as const) {
    const { game, feet, surface, step } = await startClimb(name, startZ, hz);
    function pause(seconds: number) {
      for (let i = 0; i < Math.round(hz * seconds); i++) step(0);
    }
    function walkTo(z: number, stick: number) {
      let peak = 0;
      for (let i = 0; (game.player.z - z) * stick > 0; i++) {
        if (i >= 6 * hz) throw Error("W16 step did not reach " + z);
        const before = feet.map((foot) => foot.centre().y);
        step(stick);
        if (stick < 0 && game.player.z <= 407.8) continue;
        // Either shoe can snap upwards at toe-off while the other stays
        // planted. Check both across the treads, including the descent.
        for (const [j, foot] of feet.entries()) {
          const travel = Math.abs(foot.centre().y - before[j]!);
          expect(
            travel,
            `${name} ${hz} Hz from ${startZ} at ${game.player.z}, shoe ${j}`,
          ).toBeLessThan(hz === 30 ? 0.155 : 0.105);
        }
        const gap = Math.min(...feet.map((foot) => foot.gap(surface)));
        expect(gap, `${name} ${hz} Hz from ${startZ} at ${game.player.z}`).toBeGreaterThan(-0.006);
        peak = Math.max(peak, gap);
      }
      return peak;
    }
    pause(0.416);
    // The front boot can reach the first riser before the hips do.
    expect(walkTo(408.68, 1 / 3), `${name} ${hz} Hz approaching from ${startZ}`).toBeLessThan(0.04);
    pause(pauseSeconds);
    expect(
      walkTo(407.385, 1 / 3),
      `${name} ${hz} Hz from ${startZ} after ${pauseSeconds}s`,
    ).toBeLessThan(0.04);
    pause(1.6);
    expect(walkTo(408.68, -1 / 3)).toBeLessThan(0.05);
  }
});

test("an interrupted step keeps the sole clear until the new contact can take the load", async () => {
  for (const [name, hz, startZ, pause] of [
    ["ironman", 60, 410.23, 4],
    ["changfeng", 60, 409.95, 11],
    ["changfeng", 30, 410.04, 5],
    ["changfeng", 60, 409.49, 4],
    ["changfeng", 60, 409.489, 4],
    ["changfeng", 60, 409.49, 3],
    ["linyu", 30, 409.42, 12],
  ] as const) {
    const { game, feet, surface, step } = await startClimb(name, startZ, hz);
    for (let i = 0; i < Math.round(0.416 * hz); i++) step(0);
    for (let i = 0; game.player.z > 408.68; i++) {
      if (i > 3 * hz) throw Error("W16 approach did not reach the stairs");
      step(1 / 3);
    }
    const read = () => feet.map((foot) => ({ p: foot.centre(), gap: foot.gap(surface) }));
    let before = read();
    for (let i = -pause; i < hz; i++) {
      step(i < 0 ? 0 : 1 / 3);
      const after = read();
      expect(Math.min(...after.map((f) => f.gap))).toBeLessThan(0.04);
      for (const [j, foot] of after.entries()) {
        const prior = before[j]!;
        const label = `${name} at ${hz} Hz, step ${i}, shoe ${j}`;
        expect(foot.gap, label).toBeGreaterThan(-0.006);
        expect(Math.abs(foot.p.y - prior.p.y), label).toBeLessThan(hz === 30 ? 0.155 : 0.105);
        if (Math.max(foot.gap, prior.gap) < 0.025)
          expect(foot.p.distanceTo(prior.p), label).toBeLessThan(hz === 30 ? 0.103 : 0.088);
      }
      before = after;
    }
    expect(game.player.z).toBeLessThan(408);
  }
});

test("a second stop on the steps transfers weight only after the returning heel lands", async () => {
  for (const [name, hz, startZ, stop, extra = false] of [
    // One more tick before the first pause can put the leading foot
    // across a second riser when the player lets go again.
    ["changfeng", 60, 409.71, 408.17, true],
    // At the last riser the rear shoe carries the hips through restart.
    ["changfeng", 60, 409.71, 408, true],
    ["changfeng", 60, 409.66, 408.01, true],
    ["changfeng", 60, 409.66, 408.05, true],
    ["changfeng", 30, 409.71, 408.17, true],
    ["changfeng", 30, 409.72, 408.24, true],
    ["changfeng", 60, 410.44, 408.21, true],
    ["egret", 30, 410.44, 408.15, true],
    ["ironman", 60, 409.71, 408.15, true],
    ["lanyu", 60, 410.44, 408.25, true],
    ["egret", 30, 410.44, 407.98, true],
    ["lanyu", 30, 409.71, 408.39, true],
    ["changfeng", 60, 409.66, 408.19],
    ["changfeng", 60, 410.44, 408.06, true],
    ["egret", 30, 409.66, 408.16, true],
    ["lanyu", 30, 409.66, 408.17, true],
    ["changfeng", 60, 410.44, 408.21],
    ["changfeng", 60, 409.71, 408.15],
    ["changfeng", 30, 409.71, 408.15],
    ["egret", 60, 409.71, 408.14],
    ["ironman", 60, 409.71, 408.1],
    ["ironman", 30, 410.44, 408.19],
    ["lanyu", 60, 410.44, 408.21],
  ] as const) {
    const { game, feet, surface, step } = await startClimb(name, startZ, hz);
    function walkTo(z: number) {
      for (let i = 0; game.player.z > z; i++) {
        if (i >= 4 * hz) throw Error("W16 approach did not reach " + z);
        step(1 / 3);
      }
    }
    for (let i = 0; i < Math.round(0.416 * hz); i++) step(0);
    walkTo(extra ? 408.68 : 408.7);
    if (extra) step(1 / 3);
    for (let i = 0; i < Math.round(0.15 * hz); i++) step(0);
    walkTo(stop);
    const read = () => feet.map((foot) => ({ p: foot.centre(), gap: foot.gap(surface) }));
    let before = read();
    for (let i = 0; i < 1.4 * hz; i++) {
      step(0);
      const after = read();
      expect(Math.min(...after.map((f) => f.gap))).toBeLessThan(0.04);
      for (const [j, foot] of after.entries()) {
        const prior = before[j]!;
        const label = `${name} at ${hz} Hz after stopping at ${stop}, step ${i}, shoe ${j}`;
        expect(foot.gap, label).toBeGreaterThan(-0.006);
        expect(Math.abs(foot.p.y - prior.p.y), label).toBeLessThan(hz === 30 ? 0.155 : 0.105);
        if (Math.max(foot.gap, prior.gap) < 0.025)
          expect(foot.p.distanceTo(prior.p), label).toBeLessThan(hz === 30 ? 0.103 : 0.088);
      }
      before = after;
    }
    for (const foot of before) expect(foot.gap).toBeLessThan(0.025);
    // A shoe left a tread below the hips can pull the other knee up
    // on restart, then lose support before the front boot lands.
    for (let i = 0; game.player.z > 407.385; i++) {
      if (i >= 2 * hz) throw Error("W16 did not reach the landing");
      const knees = feet.map((foot) => foot.knee().y);
      step(1 / 3);
      const after = read();
      const label = `${name} at ${hz} Hz after resuming from ${stop}, step ${i}`;
      expect(Math.min(...after.map((f) => f.gap)), label).toBeLessThan(0.04);
      for (const [j, foot] of after.entries()) {
        const prior = before[j]!;
        const limit = hz === 30 ? 0.155 : 0.105;
        expect(foot.gap, label).toBeGreaterThan(-0.006);
        expect(Math.abs(foot.p.y - prior.p.y), label).toBeLessThan(limit);
        expect(Math.abs(feet[j]!.knee().y - knees[j]!), label).toBeLessThan(limit);
        if (Math.max(foot.gap, prior.gap) < 0.025)
          expect(foot.p.distanceTo(prior.p), label).toBeLessThan(hz === 30 ? 0.103 : 0.088);
      }
      before = after;
    }
  }
});

test("Changfeng finishes planting on the landing when idle frames slow down", async () => {
  // The pause can straddle either side of the second foot's lift.
  for (const pause of [9, 10, 11]) {
    const { feet, frame } = await pilot("changfeng");
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    expect(game.walkTo({ x: 701.95, z: 408.67 }, 0.00272204)).toBe(true);
    game.view = game.player.yaw;
    const gait = heroGait();
    let last = feet.map((foot) => foot.centre());
    const floor: FootGround = (x, z) => game.walks?.sample(x, z, 0)?.y ?? groundLevel(x, z);
    let gaps = [Infinity, Infinity];
    let contacts = 0;
    for (let i = -66; i < 45; i++) {
      const dt = i === pause ? 1 / 12 : 1 / 60;
      game.tick(dt, 0, i >= -44 && i < 0 ? 1 : 0, false, false);
      const { x, z, yaw } = game.player;
      const support = game.footSupport;
      let y = game.height;
      if (support?.deck.count && game.speed > 0) {
        const mid = Math.min(
          support.deck.top,
          game.walkCameraHeight(support) + support.deck.rise * 0.5,
        );
        y += (mid - support.y) * T.MathUtils.smoothstep(game.speed, 0, 0.65);
      }
      frame(
        gait.sample(game.player, dt, support?.y ?? game.height),
        heroFootGround(game),
        x,
        z,
        Math.PI - yaw,
        { speed: game.speed, stride: game.stride, y },
      );
      const points = feet.map((foot) => foot.centre());
      const contact = feet.map((foot) => foot.gap(floor));
      if (i > pause) {
        for (const [j, p] of points.entries()) {
          if (Math.max(gaps[j]!, contact[j]!) >= 0.025) continue;
          contacts++;
          expect(p.distanceTo(last[j]!)).toBeLessThan(0.088);
        }
      }
      last = points;
      gaps = contact;
    }
    expect(contacts).toBeGreaterThan(0);
  }
});

// A ground-level walker can pass within a shoe width of either side of
// the stoop. The carrier must stay below the landing even at the wall.
for (const [name, startX] of [
  ["qingxian", 701.06],
  ["changfeng", 701.06],
  ["linyu", 701.06],
  ["ironman", 701.06],
  ["changfeng", 704.225],
  ["lanyu", 704.1],
  ["tingxue", 704.225],
] as const) {
  test(`${name} walks beside W16 at x=${startX} without stepping through the riser`, async () => {
    for (const hz of [30, 60]) {
      const { feet, frame } = await pilot(name);
      const game = new Game();
      haiyunNeighbors(new Campus(new T.Scene(), game, false));
      expect(game.walkTo({ x: startX, z: 410.23 }, 0)).toBe(true);
      game.view = 0;
      game.manualView = 40;
      const gait = heroGait();
      const ground = (x: number, z: number) =>
        game.walks?.sample(x, z, 0)?.y ?? game.pavementHeight(x, z) ?? groundLevel(x, z);
      const dt = 1 / hz;
      let minimum = Infinity;
      let peakContactTravel = 0;
      let peakRise = 0;
      let previous: { point: T.Vector3; gap: number }[] = [];
      for (const [forward, seconds] of [
        [0, 0.4],
        [1, 2],
        [0, 1],
        [-1, 1.02],
        [0, 1],
      ] as const) {
        for (let i = 0; i < Math.round(hz * seconds); i++) {
          game.tick(dt, 0, forward, false, false);
          const { x, z, yaw } = game.player;
          frame(
            gait.sample(game.player, dt, game.height),
            heroFootGround(game),
            x,
            z,
            Math.PI - yaw,
            {
              speed: game.speed,
              stride: game.stride,
              y: game.height,
            },
          );
          // Both samples can be near a surface even when the boot jumps
          // from the pavement to the top of the adjacent landing.
          const current = feet.map((foot) => ({ point: foot.centre(), gap: foot.gap(ground) }));
          for (const [j, { point, gap }] of current.entries()) {
            minimum = Math.min(minimum, gap);
            const last = previous[j];
            if (!last) continue;
            peakRise = Math.max(peakRise, Math.abs(point.y - last.point.y));
            if (Math.max(gap, last.gap) < 0.025)
              peakContactTravel = Math.max(peakContactTravel, point.distanceTo(last.point));
          }
          previous = current;
        }
        if (forward === 1) expect(game.player.z).toBeLessThan(407.45);
        if (!forward && seconds === 1 && game.player.z < 408) {
          for (const foot of feet) {
            expect(foot.centre().y - game.height).toBeLessThan(0.09);
            expect(foot.gap(ground)).toBeLessThan(0.022);
          }
        }
      }
      expect(minimum).toBeGreaterThan(-0.006);
      expect(peakContactTravel).toBeLessThan(hz === 30 ? 0.103 : 0.088);
      expect(peakRise).toBeLessThan(0.25);
    }
  });
}

// Use the same mesh samples on the Haiyun straight. Foot separation alone
// cannot distinguish a planted shoe from one sliding sideways at full speed.
for (const name of ["lanyu", "changfeng", "zhiqing", "egret"]) {
  test(name + " releases and replants a support foot on an immediate sprint reversal", async () => {
    for (const hz of [30, 60])
      for (const sign of [-1, 1])
        for (const duration of [1.033, 1.1, 1.22]) {
          const { feet, frame } = await pilot(name);
          const game = new Game();
          expect(game.walkTo({ x: 1324.4, z: -583.1 }, 0.856 + (sign * Math.PI) / 2)).toBe(true);
          game.view = 0.856;
          game.manualView = 40;
          const gait = heroGait();
          const dt = 1 / hz;
          const ticks = Math.round(hz * duration);
          let previous: { point: T.Vector3; gap: number }[] = [];
          let contacts = 0,
            lifted = false;
          for (let i = -ticks - Math.round(0.4 * hz); i < Math.ceil(hz * 0.26); i++) {
            game.tick(dt, i < -ticks ? 0 : i < 0 ? sign : -sign, 0, true, false);
            const { x, z, yaw } = game.player;
            const floor = heroFootGround(game);
            frame(gait.sample(game.player, dt, game.height), floor, x, z, Math.PI - yaw, {
              speed: game.speed,
              stride: game.stride,
              y: game.height,
            });
            if (i < -1) continue;
            const shoes = feet.map((foot) => ({ point: foot.centre(), gap: foot.gap(floor) }));
            if (i >= 0) {
              expect(game.speed).toBeGreaterThan(9.9);
              if (i < 0.08 * hz && shoes.every((foot) => foot.gap > 0.03)) lifted = true;
              for (const [j, { point, gap }] of shoes.entries()) {
                const prior = previous[j]!;
                if (Math.max(gap, prior.gap) >= 0.025) continue;
                contacts++;
                expect(Math.hypot(point.x - prior.point.x, point.z - prior.point.z)).toBeLessThan(
                  0.035,
                );
              }
            }
            previous = shoes;
          }
          expect(lifted).toBe(true);
          expect(contacts).toBeGreaterThan(0);
        }
  });
}

test("a downhill restart keeps one boot loaded through the turn", async () => {
  const { game, feet, surface, step, draw, scene } = await startClimb("changfeng", 408.67, 60);
  const guards = shinGuards(scene);
  game.view -= Math.PI / 2;
  function advance(stick: number, ms: number, movingMs = ms) {
    for (let left = movingMs / 1000; left > 1e-8; left -= 1 / 60)
      game.tick(Math.min(1 / 60, left), stick, 0, false, false);
    draw(ms / 1000);
  }
  // W16, side view. Input starts partway through the first frame in each direction.
  step(0);
  advance(1, 66.8, 1000 / 60);
  for (const ms of [16.7, 16.6, 16.8, 50, 83.1, 67, 120]) advance(1, ms);
  for (let i = 0; i < 15; i++) advance(0, 100);
  expect(game.player.z).toBeCloseTo(407.83023, 5);
  advance(-1, 100.1, 25.9);
  let contact: T.Vector3 | undefined;
  for (const ms of [120, 18.6, 33.3, 16.7, 16.7, 33.3, 50.1, 16.7]) {
    advance(-1, ms);
    const right = feet[1]!;
    expect(right.gap(surface), "support at " + game.player.z).toBeLessThan(0.025);
    for (const foot of feet) expect(foot.gap(surface)).toBeGreaterThan(-0.006);
    const centre = right.centre();
    contact ??= centre;
    expect(centre.distanceTo(contact)).toBeLessThan(0.088);
    for (const { mesh, vertices } of guards) checkGuard(mesh, vertices, surface, mesh.name);
  }
  expect(game.player.z).toBeCloseTo(408.39736, 5);
});

function librarySoleSurface() {
  const { base, steps } = libraryProfile();
  return (x: number, z: number) => {
    const { v } = libraryLocal(x, z);
    const lip = steps.find((step) => Math.abs(step.front - v) <= 0.0265);
    return lip ? base + lip.top + 0.004 : groundLevel(x, z);
  };
}

test("a local walker stays supported while descending both library flights", async () => {
  const { frame, feet } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  const speed = 1.67;
  const dt = 1 / 60;
  for (let i = 0; i <= 330; i++) {
    const v = 4 + i * dt * speed;
    const { x, z } = libraryPoint(0, v);
    Object.assign(game.player, { x, z, yaw: Math.PI - library.yaw });
    const y = game.height;
    const stride = i * dt * speed * 2.48;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, library.yaw, {
      speed,
      stride,
      y,
    });
    const low = Math.min(...feet.map((foot) => foot.gap(surface)));
    expect(low, "support at " + v).toBeLessThan(0.025);
    expect(low, "clearance at " + v).toBeGreaterThan(-0.006);
  }
});

// A shorter approach places heel strike at the edge of the upper tread.
// Check the final joint positions after the pelvis has moved with the feet.
for (const [name, sign, speed, start, steps, model = "changfeng"] of [
  ["ascent", -1, 1.35, 12.7, 320],
  ["descent", 1, 1.67, 4, 320],
  ["descent at the tread edge", 1, 1.68325, 4.28, 64],
  ["descent onto the apron", 1, 1.68325, 4.36, 320],
  // Approach the shorter treads at a slow walk. A few millimetres at
  // heel strike change which side of the metal strip is bearing weight.
  ["a heel rolling off the lower treads", 1, 1.29, 9.736, 150],
  ["a slow swing over the lower treads", 1, 1.3, 9.725, 150],
  ["a boot upper brushing a strip", 1, 1.295, 9.728, 150],
  ["a light boot landing on the apron", 1, 1.66, 7.185, 212, "lanyu"],
  ["a light boot restarting on the lower flight", 1, 1.65, 11.688, 45, "lanyu"],
  ["a long boot restarting on the lower flight", 1, 1.65, 11.773, 60],
] as const) {
  test("library steps transfer weight smoothly on " + name, async () => {
    const { frame, scene, feet } = await pilot(model);
    const surface = librarySoleSurface();
    const game = new Game();
    const gait = heroGait();
    const joints = ["Boot_L", "Boot_R", "Shin_L", "Shin_R"].map(
      (name) => scene.getObjectByName(name)!,
    );
    const dt = 1 / 60;
    let lastCentres: T.Vector3[] | undefined;
    const heading = library.yaw + (sign < 0 ? Math.PI : 0);
    const point = new T.Vector3();
    let last: number[] | undefined;
    let ankle = 0,
      knee = 0,
      together = 0;
    for (let i = 0; i <= steps + 40; i++) {
      // Hold both ends so a boot can finish returning to the resting pose.
      const moving = i > 20 && i <= steps + 20;
      const distance = Math.min(steps, Math.max(0, i - 20)) * speed * dt;
      const v = start + sign * distance;
      const { x, z } = libraryPoint(0, v);
      Object.assign(game.player, { x, z, yaw: Math.PI - heading });
      const y = game.height;
      frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, heading, {
        speed: moving ? speed : 0,
        stride: distance * 2.48,
        y,
      });
      // A boot starting on a short tread must not roll off its edge
      // before the other heel can take the load.
      if (sign > 0 && start > library.upper.first - library.upper.run) {
        const centres = feet.map((foot) => foot.centre());
        if (lastCentres) {
          for (const [j, p] of centres.entries())
            expect(p.distanceTo(lastCentres[j]!), "boot travel at " + v).toBeLessThan(0.105);
        }
        lastCentres = centres;
        const low = Math.min(...feet.map((foot) => foot.gap(surface)));
        expect(low, "support at " + v).toBeLessThan(0.025);
        expect(low, "clearance at " + v).toBeGreaterThan(-0.006);
      }
      const current = joints.map((bone) => bone.getWorldPosition(point).y);
      if (last) {
        const dl = current[0]! - last[0]!;
        const dr = current[1]! - last[1]!;
        ankle = Math.max(ankle, Math.abs(dl), Math.abs(dr));
        knee = Math.max(knee, Math.abs(current[2]! - last[2]!), Math.abs(current[3]! - last[3]!));
        if (dl * dr > 0) together = Math.max(together, Math.min(Math.abs(dl), Math.abs(dr)));
      }
      last = current;
    }
    expect(ankle).toBeLessThan(0.105);
    expect(knee).toBeLessThan(0.105);
    expect(together).toBeLessThan(library.upper.rise / 2);
  });
}

for (const keyboard of [false, true]) {
  test(
    "W16 turn from rest keeps the loaded heel down with " + (keyboard ? "keys" : "touch"),
    async () => {
      const { game, feet, surface, step, draw } = await startClimb("changfeng", 408.67, 60);
      step(0);
      for (let i = 0; i < 42; i++) step(1);
      for (let i = 0; i < 16; i++) step(0, 1 / 12);
      expect(game.player.z).toBeCloseTo(407.352, 3);
      if (keyboard) game.view -= Math.PI / 2;
      const right = feet[1]!;
      let last = right.centre();
      for (let i = 0; i < 10; i++) {
        // The key arrived on the last tick of a slow idle frame.
        game.tick(1 / 60, keyboard ? -1 : 0, keyboard ? 0 : -1 / 3, false, false);
        draw(keyboard && i === 0 ? 0.0836 : 1 / 60);
        expect(right.gap(surface), "support at " + game.player.z).toBeLessThan(0.025);
        for (const foot of feet) expect(foot.gap(surface)).toBeGreaterThan(-0.006);
        const centre = right.centre();
        expect(centre.distanceTo(last)).toBeLessThan(0.088);
        last = centre;
      }
    },
  );
}

test("a diagonal turn away from the W16 door keeps one boot on the landing", async () => {
  const { game, feet, surface, step, draw } = await startClimb("changfeng", 408.67, 60);
  step(0);
  for (let i = 0; i < 42; i++) step(1);
  for (let i = 0; i < 16; i++) step(0, 1 / 12);
  expect(game.player.z).toBeCloseTo(407.352, 3);
  // The first displayed turn spans two simulation ticks after a pause.
  const last = feet.map((foot) => foot.centre());
  for (let i = 0; i < 10; i++) {
    const ticks = i === 0 ? 2 : 1;
    for (let j = 0; j < ticks; j++) game.tick(1 / 60, -0.035, -1 / 3, false, false);
    draw(ticks / 60);
    const low = Math.min(...feet.map((foot) => foot.gap(surface)));
    expect(low, "support at " + game.player.z).toBeLessThan(0.025);
    expect(low).toBeGreaterThan(-0.006);
    for (const [index, foot] of feet.entries()) {
      const now = foot.centre();
      expect(now.distanceTo(last[index]!)).toBeLessThan(0.105 * ticks);
      last[index] = now;
    }
  }
});

test("a local library climb resumes without a sudden ankle or knee lift", async () => {
  const { scene, feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  const joints = ["Boot_L", "Boot_R", "Shin_L", "Shin_R"].map((n) => scene.getObjectByName(n)!);
  const point = new T.Vector3();
  Object.assign(game.player, libraryPoint(0, 9.404923), { yaw: -library.yaw });
  game.view = -library.yaw;
  game.speed = 1.36;
  function draw(ms: number, stick = 0.43) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60) game.tick(Math.min(t, 1 / 60), 0, stick, false, false);
    const { x, z, yaw } = game.player;
    const y = game.height;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed: game.speed,
      stride: game.stride,
      y,
    });
    return joints.map((bone) => bone.getWorldPosition(point).y);
  }
  // Keep the approach so the restart loads the same leg. Times are in ms.
  for (const ms of [
    16.8, 16.6, 16.6, 16.7, 16.8, 16.6, 16.7, 16.7, 16.6, 16.7, 16.4, 17, 16.6, 16.7, 16.8, 16.7,
    16.6,
  ])
    draw(ms);
  draw(16.7, 0);
  draw(15.9, 0);
  for (let i = 0; i < 44; i++) draw(1068.3 / 44, 0);
  for (const ms of [
    16.7, 16.6, 16.6, 16.8, 16.7, 16.7, 16.6, 16.7, 16.5, 16.9, 33, 15.7, 18, 16.3, 16.4, 34, 16.7,
    16.7, 16.6, 16.7,
  ])
    draw(ms);
  let ankle = 0,
    knee = 0,
    together = 0;
  // Each long update seeds the following run of 60 Hz joint comparisons.
  for (const [lead, ...ticks] of [
    [33.2, 16.9, 15.7, 17.6, 16.3, 16.6, 17.2, 16.6, 16.4, 17, 16.7, 16.7, 16.5, 16.9, 16],
    [
      33.3, 17.4, 16.6, 16.7, 16.2, 17, 16.6, 17, 15.7, 17.6, 16.2, 17.2, 15.8, 17.5, 15.8, 17.6,
      16.7,
    ],
  ] as const) {
    let last = draw(lead);
    for (const ms of ticks) {
      const next = draw(ms);
      const [l, r, kl, kr] = next.map((v, i) => v - last[i]!) as [number, number, number, number];
      ankle = Math.max(ankle, Math.abs(l), Math.abs(r));
      knee = Math.max(knee, Math.abs(kl), Math.abs(kr));
      if (l * r > 0) together = Math.max(together, Math.min(Math.abs(l), Math.abs(r)));
      const low = Math.min(...feet.map((f) => f.gap(surface)));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      last = next;
    }
  }
  expect(ankle).toBeLessThan(0.105);
  expect(knee).toBeLessThan(0.105);
  expect(together).toBeLessThan(library.upper.rise / 2);
});

test("a walking stop on the W16 approach rolls on the rounded toe", async () => {
  for (const hz of [30, 60]) {
    const { game, feet, surface, step } = await startClimb("lanyu", 409.19, hz);
    for (let i = 0; i < Math.round(0.416 * hz); i++) step(0);
    for (let i = 0; i < hz && game.player.z > 408.68; i++) step(1 / 3);
    expect(game.player.z).toBeLessThanOrEqual(408.68);
    for (let i = 0; i < hz * 0.4; i++) {
      step(0);
      const low = Math.min(...feet.map((foot) => foot.gap(surface)));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
    }
  }
});

for (const start of [409.71, 408.67]) {
  test("braking during the W16 turn keeps both boots moving smoothly from " + start, async () => {
    const { game, feet, surface, step, draw } = await startClimb("changfeng", start, 60);
    step(0);
    for (let i = 0; i < 65; i++) step(1);
    for (let i = 0; i < 16; i++) step(0, 1 / 12);
    const last = feet.map((foot) => foot.centre());
    // Turn slightly off axis, straighten, then ease off the stick as the
    // first boot passes the planted one. The two approaches swap the pivot.
    for (let i = 0; i < 30; i++) {
      game.tick(1 / 60, i < 2 ? -0.036 : 0, i < 12 ? -1 / 3 : -1 / 6, false, false);
      draw(1 / 60);
      const low = Math.min(...feet.map((foot) => foot.gap(surface)));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      for (const [index, foot] of feet.entries()) {
        const now = foot.centre();
        expect(now.distanceTo(last[index]!), "frame " + i).toBeLessThan(0.105);
        last[index] = now;
      }
    }
  });
}

for (const [start, runs] of [
  [410.44, [87, 37, 63]],
  [408.1, [39]],
] as const) {
  test("turning back down W16 keeps the pivot loaded after a slow walk from " + start, async () => {
    const { game, feet, surface, step, draw } = await startClimb("changfeng", start, 60);
    step(0);
    for (const count of runs) {
      for (let i = 0; i < count; i++) step(1 / 3);
      for (let i = 0; i < 9; i++) step(0);
    }
    for (let i = 0; i < 63; i++) step(0);
    const last = feet.map((foot) => foot.centre());
    // Ease into a diagonal turn, then step straight down. The second
    // approach leaves the loaded heel over the edge of the top tread.
    for (let i = 0; i < 45; i++) {
      game.tick(1 / 60, i < 2 ? -0.035 : 0, -1 / 3, false, false);
      draw(1 / 60);
      const low = Math.min(...feet.map((foot) => foot.gap(surface)));
      expect(low, "support at frame " + i).toBeLessThan(0.025);
      expect(low).toBeGreaterThan(-0.006);
      for (const [j, foot] of feet.entries()) {
        const now = foot.centre();
        expect(now.distanceTo(last[j]!), "movement at frame " + i).toBeLessThan(0.105);
        last[j] = now;
      }
    }
  });
}

test("Changfeng keeps support while walking down the lower library flight", async () => {
  const { feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  // Start at a full stride on the upper flight, already walking outwards.
  Object.assign(game.player, libraryPoint(0, 9.106382), { yaw: Math.PI - library.yaw });
  game.view = -library.yaw;
  game.speed = 1.331;
  game.stride = 16.635383;
  function draw(dt: number) {
    for (let t = dt; t > 1e-8; t -= 1 / 60) game.tick(Math.min(t, 1 / 60), 0, -1 / 3, false, false);
    const { x, z, yaw } = game.player;
    const y = game.height;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed: game.speed,
      stride: game.stride,
      y,
    });
    return Math.min(...feet.map((foot) => foot.gap(surface)));
  }
  // Average the approach, then keep the actual update intervals in ms.
  draw(0);
  for (let i = 0; i < 114; i++) draw(1.906427 / 114);
  const gaps = [15.8, 17.6, 16.6, 16.7, 16.1, 17.3, 16.7, 16.7, 16.7, 16.6, 16.7].map((ms) =>
    draw(ms / 1000),
  );
  expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
  expect(Math.max(...gaps)).toBeLessThan(0.025);
});

test("Changfeng keeps vertical support when stepping off the last library riser", async () => {
  const { feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  Object.assign(game.player, libraryPoint(0, 7.222749), { yaw: Math.PI - library.yaw });
  game.view = -library.yaw;
  game.speed = 1.707299;
  game.stride = 15.881954;
  function draw(ms: number, stick = -0.429999786) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60) game.tick(Math.min(t, 1 / 60), 0, stick, false, false);
    const { x, z, yaw } = game.player;
    const y = game.height;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed: game.speed,
      stride: game.stride,
      y,
    });
  }
  // Brake, pause and resume. Average only the steady approach to the lower flight.
  draw(0);
  for (const ms of [29, 21.5, 16.2, 16.7, 17.2]) draw(ms, 0);
  for (const ms of [16.6, 16.7, 16.4, 16.9]) draw(ms);
  for (let i = 0; i < 154; i++) draw(2568.9 / 154);
  for (const ms of [
    16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.7,
    16.6, 16.7, 16.7, 16.6, 16.8, 16.7, 16.6, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.7, 16.7, 16.7,
    16.6, 16.7,
  ])
    draw(ms);
  const gaps = [16.7, 16.6, 16.8, 16.7, 16.6, 16.7, 16.7, 16.7].map((ms) => {
    draw(ms);
    return Math.min(...feet.map((foot) => foot.gap(surface)));
  });
  expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
  expect(Math.max(...gaps)).toBeLessThan(0.025);
});

// Start each approach at a left heel strike. Average only the lead-in and pause,
// then keep the local solver intervals in ms, including the short/long pair.
for (const down of [false, true]) {
  test(
    "Changfeng transfers weight at the library " +
      (down ? "walking down" : "after restarting uphill"),
    async () => {
      const { scene, frame, feet } = await pilot("changfeng");
      const game = new Game();
      const gait = heroGait();
      const surface = librarySoleSurface();
      const joints = ["Boot_L", "Boot_R", "Shin_L", "Shin_R"].map((n) => scene.getObjectByName(n)!);
      const stick = down ? -0.429999942 : 0.429999942;
      game.view = -library.yaw;
      Object.assign(game.player, libraryPoint(0, down ? 8.53319 : 10.712479), {
        yaw: game.view + (down ? Math.PI : 0),
      });
      game.speed = down ? 1.72445 : 1.345057;
      game.stride = down ? 19.0424 : 10.043089;
      function draw(ms: number, input = stick) {
        const dt = ms / 1000;
        for (let t = dt; t > 1e-8; t -= 1 / 60)
          game.tick(Math.min(t, 1 / 60), 0, input, false, false);
        const { x, z, yaw } = game.player;
        const y = game.height;
        frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
          speed: game.speed,
          stride: game.stride,
          y,
        });
        return {
          heights: joints.map((n) => n.matrixWorld.elements[13]),
          centres: feet.map((f) => f.centre()),
        };
      }
      let last = draw(0);
      if (down) {
        for (let i = 0; i < 87; i++) last = draw(1439.88 / 87);
      } else {
        for (let i = 0; i < 76; i++) draw(1281.161 / 76);
        draw(19.4, 0);
        draw(14, 0);
        for (let i = 0; i < 40; i++) draw(1050.9 / 40, 0);
        for (const ms of [
          16.7, 16.6, 33.1, 17, 31.5, 16.8, 18.4, 16.7, 15.8, 32.4, 18.5, 16.7, 33.3,
        ])
          last = draw(ms);
      }
      const updates = down
        ? [18.5, 16.6, 16.7, 16.7, 15.8, 17.6, 16.6, 16.7, 16.7, 15.1, 18.3]
        : [15.9, 17.5, 16.7, 16.7, 16.7, 16.7, 16.6, 16.7, 33.1, 16.9, 16];
      for (const ms of updates) {
        const next = draw(ms);
        const scale = Math.max(1, ms * 0.06);
        const low = Math.min(...feet.map((f) => f.gap(surface)));
        expect(low).toBeGreaterThan(-0.006);
        expect(low).toBeLessThan(0.025);
        const dy = next.heights.map((h, i) => h - last.heights[i]!);
        const left = dy[0]!,
          right = dy[1]!;
        if (left * right > 0)
          expect(Math.min(Math.abs(left), Math.abs(right))).toBeLessThan(
            library.upper.rise * 0.5 * scale,
          );
        for (const d of dy) expect(Math.abs(d)).toBeLessThan(0.105 * scale);
        for (const [i, p] of next.centres.entries())
          expect(p.distanceTo(last.centres[i]!)).toBeLessThan(0.105 * scale);
        last = next;
      }
    },
  );
}

function guardHits(scene: T.Object3D) {
  const sides = ["_L", "_R"].map((suffix) => {
    const triangles: { face: T.Triangle; box: T.Box3 }[] = [];
    scene.traverseVisible((mesh) => {
      if (!(mesh instanceof T.SkinnedMesh)) return;
      const joint = mesh.skeleton.bones.findIndex((b) => b.name === "Shin" + suffix);
      if (joint < 0) return;
      const {
        index,
        attributes: { skinIndex, skinWeight },
      } = mesh.geometry;
      function belongs(i: number) {
        for (let j = 0; j < 4; j++)
          if (skinIndex!.getComponent(i, j) === joint && skinWeight!.getComponent(i, j) >= 0.8)
            return true;
        return false;
      }
      const point = (i: number) =>
        mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(mesh.matrixWorld);
      for (let i = 0; i < (index?.count ?? skinIndex!.count); i += 3) {
        const a = index?.getX(i) ?? i,
          b = index?.getX(i + 1) ?? i + 1,
          c = index?.getX(i + 2) ?? i + 2;
        if (!belongs(a) && !belongs(b) && !belongs(c)) continue;
        const face = new T.Triangle(point(a), point(b), point(c));
        triangles.push({ face, box: new T.Box3().setFromPoints([face.a, face.b, face.c]) });
      }
    });
    expect(triangles.length).toBeGreaterThan(0);
    return triangles;
  });
  const edge = new T.Line3(),
    plane = new T.Plane(),
    hit = new T.Vector3();
  function crosses(a: T.Triangle, b: T.Triangle) {
    b.getPlane(plane);
    const cuts = (x: T.Vector3, y: T.Vector3) =>
      plane.intersectLine(edge.set(x, y), hit) && b.containsPoint(hit);
    return cuts(a.a, a.b) || cuts(a.b, a.c) || cuts(a.c, a.a);
  }
  let hits = 0;
  for (const a of sides[0]!)
    for (const b of sides[1]!)
      if (a.box.intersectsBox(b.box) && (crosses(a.face, b.face) || crosses(b.face, a.face)))
        hits++;
  return hits;
}

test("Changfeng's shin guards stay apart when pulling back to the right at W16", async () => {
  const { game, scene, draw } = await startClimb("changfeng", 408.966317, 60);
  game.player.x = 701.954011;
  game.speed = 1.295173;
  game.stride = 3.664023;
  draw(0);
  function advance(ms: number, forward = 1 / 3, right = 0) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60)
      game.tick(Math.min(t, 1 / 60), right, forward, false, false);
    draw(dt);
  }
  // Retain both short stops on the climb. Starting on the sill loses the planted foot.
  for (const ms of [
    16.7, 16.6, 16.8, 31.6, 18.3, 15.7, 34.4, 16.7, 16.6, 16.8, 16.6, 16.6, 33.5, 16.7, 16.6,
  ])
    advance(ms);
  advance(16.7, 0);
  advance(16.6, 0);
  for (let i = 0; i < 6; i++) advance(115.1 / 6, 0);
  for (const ms of [
    16.6, 18.5, 32.2, 17.8, 15.4, 18.0, 16.5, 16.9, 16.7, 16.6, 16.7, 16.7, 16.6, 16.7, 16.8, 33.3,
    16.0, 34.0, 16.7, 16.7, 16.7, 16.5, 33.3, 16.9, 16.7, 16.3, 16.0, 17.8, 33.2, 33.6, 16.6, 33.2,
  ])
    advance(ms);
  advance(15.3, 0);
  for (let i = 0; i < 8; i++) advance(134.9 / 8, 0);
  for (const ms of [
    16.7, 33.3, 16.7, 15.8, 17.6, 16.6, 33.4, 16.7, 16.2, 33.8, 16.8, 16.1, 17.2, 32.1, 17.9, 33.0,
    16.6, 16.6, 17.2, 16.4, 17.0, 16.6, 33.1, 16.7, 16.6, 15.3, 16.5, 18.7, 16.6, 33.4, 16.7, 16.6,
    16.7, 16.7, 16.7, 33.3, 16.3, 17.1, 16.7, 33.2,
  ])
    advance(ms);
  for (let i = 0; i < 9; i++) advance(16.7);
  for (let i = 0; i < 16; i++) advance(1301.1 / 16, 0);
  expect(game.player.z).toBeCloseTo(407.343785, 4);
  const overlaps: number[] = [];
  for (const [ms, forward, right] of [
    [16.6, -0.33, 0.035],
    [16.7, -0.33, 0.035],
    [33.2, -1 / 3, 0],
  ] as const) {
    advance(ms, forward, right);
    overlaps.push(guardHits(scene));
  }
  expect(overlaps).toEqual([0, 0, 0]);
});

test("Changfeng's shin guards stay apart when reversing on the library landing", async () => {
  const { scene, feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  Object.assign(game.player, libraryPoint(0, 2.02473428), { yaw: -library.yaw });
  game.view = -library.yaw;
  game.speed = 1.661414;
  function draw(ms: number, stick: number) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60) game.tick(Math.min(t, 1 / 60), 0, stick, false, false);
    const { x, z, yaw } = game.player;
    const { height: y, speed, stride } = game;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed,
      stride,
      y,
    });
  }
  // The last part of the approach determines which leg carries the turn.
  draw(0, 0);
  for (let i = 0; i < 34; i++) draw(566.6 / 34, 0.43);
  for (const ms of [16.7, 16.7, 16.6]) draw(ms, 0);
  for (let i = 0; i < 16; i++) draw(1299.9 / 16, 0);
  expect(game.speed).toBe(0);
  expect(libraryLocal(game.player.x, game.player.z).v).toBeCloseTo(1.013398, 4);
  const overlaps: number[] = [];
  for (const ms of [16.7, 16.7, 16.7, 16.6]) {
    draw(ms, -0.43);
    const low = Math.min(...feet.map((foot) => foot.gap(surface)));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
    overlaps.push(guardHits(scene));
  }
  expect(overlaps).toEqual([0, 0, 0, 0]);
});

test("Changfeng's boots and shin guards clear the projecting strips on the lower library flight", async () => {
  const { scene, feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  const armour = shinGuards(scene);
  const { base, steps } = libraryProfile();
  Object.assign(game.player, libraryPoint(0, library.start), { yaw: -library.yaw });
  game.view = -library.yaw;
  // A slanted face can cut the projecting front even when all three vertices clear it.
  const face = new T.Triangle();
  function hits(index: number) {
    const { front, top, halfWidth } = steps[index]!;
    const y = base + top,
      w = halfWidth - 0.24;
    const strip = new T.Box3(
      new T.Vector3(-w, y - 0.034, front - 0.0265),
      new T.Vector3(w, y + 0.004, front + 0.0265),
    );
    let count = 0;
    for (const { mesh, vertices } of armour) {
      for (const [i, p] of vertices.entries()) {
        mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
        const { u, v } = libraryLocal(p.x, p.z);
        p.set(u, p.y, v);
      }
      const idx = mesh.geometry.index;
      const point = (i: number) => vertices[idx?.getX(i) ?? i]!;
      for (let i = 0; i < (idx?.count ?? vertices.length); i += 3) {
        face.set(point(i), point(i + 1), point(i + 2));
        if (strip.intersectsTriangle(face)) count++;
      }
    }
    return count;
  }
  // Preserve the measured frame intervals, including the three long frames on the approach.
  const intervals = [
    0, 16.7, 16.6, 16.7, 16.7, 33.3, 16.6, 16.8, 33.3, 16.7, 33.3, 16.7, 16.6, 16.7, 16.6, 16.7,
    16.7, 16.6, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.6, 16.6,
    16.8, 16.6, 16.7, 16.6, 16.7, 16.6, 16.8, 16.6, 16.7, 16.6, 16.7, 16.6, 16.8, 16.6, 16.7, 16.7,
    16.6, 16.6, 16.8, 16.6, 16.6, 16.7, 16.7, 16.6, 16.7, 16.6, 16.7, 16.7, 16.7, 16.7, 16.6, 16.7,
    16.7, 16.6, 16.6, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.7, 16.6, 16.6, 16.8, 16.6, 16.7, 16.6,
    16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.6, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7,
    16.7, 16.7, 16.6, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.6, 16.7, 16.7,
    16.6, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.6, 16.6, 16.8, 16.6, 16.7, 16.7, 16.7,
    16.6, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.6, 16.7, 16.6, 16.7, 16.7, 16.7, 16.7, 16.6, 16.7,
    16.6, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.6, 16.6, 16.8, 16.7, 16.6, 16.7, 16.6,
    16.7,
  ];
  const contacts: number[] = [];
  for (const [i, ms] of intervals.entries()) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60) game.tick(Math.min(t, 1 / 60), 0, 0.43, false, false);
    const { x, z, yaw } = game.player;
    const { height: y, speed, stride } = game;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed,
      stride,
      y,
    });
    // Check the right boot at strip 2, then the left guard and boot at strip 6.
    if ((i >= 83 && i <= 85) || i >= 153) {
      const low = Math.min(...feet.map((f) => f.gap(surface)));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      const n = hits(i <= 85 ? 1 : 5);
      if (n) contacts.push(n);
    }
  }
  expect(libraryLocal(game.player.x, game.player.z).v).toBeCloseTo(11.186296, 4);
  expect(contacts).toEqual([]);
});

test("Changfeng transfers weight without a double drop at the foot of the library stairs", async () => {
  const { scene, feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  const joints = ["Boot_L", "Boot_R", "Shin_L", "Shin_R"].map(
    (name) => scene.getObjectByName(name)!,
  );
  Object.assign(game.player, libraryPoint(0, 7.245780331), { yaw: Math.PI - library.yaw });
  game.view = -library.yaw;
  game.speed = 1.707360436;
  game.stride = 15.878516321;
  function draw(ms: number, stick = -0.429999942) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60) game.tick(Math.min(t, 1 / 60), 0, stick, false, false);
    const { x, z, yaw } = game.player;
    const { height: y, speed, stride } = game;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed,
      stride,
      y,
    });
  }
  // Braking before the restart sets the lead foot. Keep the recorded solver intervals in ms.
  draw(0);
  for (const ms of [18.6, 24.8, 7.1, 16.4, 16.9, 16.7]) draw(ms, 0);
  for (const ms of [
    16.7, 15.2, 18.2, 16.7, 16.7, 16.4, 16.8, 14.9, 18.1, 17.1, 15.6, 17.8, 16.6, 15.8, 17.6, 16.7,
    15.8, 17.5, 16.7, 15.3, 18.1, 15.7, 17.7, 16.6, 16.7, 16.7, 16.7, 16.7, 16.1, 16.7, 17.2, 16.7,
    15.1, 18.2, 16.8, 16.6, 16.7, 16.7, 16.6, 31.8, 17.6, 17.3, 16.7, 15.9, 17.5, 16.7, 16.7, 16.7,
    33.3, 16.6, 16.0, 17.5, 33.3, 16.7, 16.7, 16.7, 33.3, 33.2, 15.8, 17.7, 16.8, 33.3, 16.7, 15.9,
    17.4, 16.7, 16.1, 16.9, 17.0, 15.8, 34.1, 16.8, 16.7, 16.7, 31.7, 18.4, 33.3, 16.7, 15.3, 18.0,
    16.7, 16.1, 16.2, 17.8, 33.4, 16.2, 17.1, 16.0, 17.4, 16.7, 16.6, 33.4, 16.7, 16.5, 16.6, 16.4,
    16.8, 17.1, 15.6, 17.7, 33.4, 16.7, 16.7, 16.6, 16.7, 16.7, 16.6, 16.7, 16.1, 17.3, 16.7, 33.4,
    16.6, 16.7, 33.4, 31.7, 18.3, 16.2, 17.2, 16.7, 16.7, 15.8, 34.2, 16.6, 33.4, 16.7, 33.4, 16.6,
    16.5, 33.5, 16.6, 16.8, 15.5, 16.7, 17.9, 16.7, 16.6, 16.8, 16.6, 16.7, 16.7, 16.7, 33.3, 16.7,
    16.4, 17.0, 16.2, 17.1, 32.9, 17.2, 33.3, 16.7, 14.9, 18.5, 16.0, 17.3, 33.4, 16.6, 16.7,
  ])
    draw(ms);

  const pose = () => ({
    y: joints.map((bone) => bone.matrixWorld.elements[13]),
    centres: feet.map((foot) => foot.centre()),
  });
  let last = pose();
  expect(feet[0]!.gap(surface)).toBeLessThan(0.025);
  const jumps: number[][] = [];
  // The trailing left toe rolls over a strip before the right boot lands.
  for (const ms of [
    16.0, 32.5, 18.3, 33.3, 16.0, 17.4, 33.4, 15.9, 17.4, 16.7, 16.7, 16.6, 16.7, 16.7,
  ]) {
    draw(ms);
    const low = Math.min(...feet.map((foot) => foot.gap(surface)));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
    const next = pose();
    const dy = next.y.map((y, i) => y - last.y[i]!);
    const travel = next.centres.map((p, i) => p.distanceTo(last.centres[i]!));
    const scale = Math.max(1, ms * 0.06);
    const left = dy[0]!,
      right = dy[1]!;
    const both = left * right > 0 ? Math.min(Math.abs(left), Math.abs(right)) : 0;
    if (
      both >= library.upper.rise * 0.5 * scale ||
      Math.max(...dy.map(Math.abs), ...travel) >= 0.105 * scale
    )
      jumps.push([ms, ...dy, ...travel]);
    last = next;
  }
  expect(feet[1]!.gap(surface)).toBeLessThan(0.025);
  expect(jumps).toEqual([]);
});

// Replay the captured braking and restart. A half millisecond more before
// contact can put the heel just past the lip of the upper tread.
for (const [transfer, end] of [
  [16.6, 5.035121],
  [17.1, 5.035962],
] as const) {
  test(`Changfeng limits boot travel during upper library weight transfer after ${transfer} ms`, async () => {
    const { feet, frame } = await pilot("changfeng");
    const game = new Game();
    const gait = heroGait();
    const surface = librarySoleSurface();
    Object.assign(game.player, libraryPoint(0, 0.972200748), { yaw: -library.yaw });
    game.view = -library.yaw;
    game.speed = 1.781001951;
    game.stride = 20.124058601;
    function draw(ms: number, stick = -0.429999942) {
      const dt = ms / 1000;
      for (let t = dt; t > 1e-8; t -= 1 / 60)
        game.tick(Math.min(t, 1 / 60), 0, stick, false, false);
      const { x, z, yaw } = game.player;
      const { height: y, speed, stride } = game;
      frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
        speed,
        stride,
        y,
      });
    }
    // Keep the recorded intervals in ms. Braking before the turn sets the lead foot.
    draw(0);
    for (const ms of [
      17.3, 16.1, 16.6, 16.6, 16.8, 33.1, 16.7, 16.6, 17.0, 16.7, 16.6, 32.4, 17.7, 16.7, 16.6,
      16.8, 16.7, 16.6, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.7, 16.6, 15.8, 17.6, 16.7, 33.4,
      16.7, 16.7, 33.3, 16.7, 16.7, 33.3, 31.7, 84.2, 84.3, 83.4, 83.0, 83.3, 83.2, 82.7, 83.8,
      51.0,
    ])
      draw(ms, 0);
    for (const ms of [
      16.7, 16.7, 33.4, 32.8, 17.1, 15.8, 16.7, 17.6, 16.7, 16.7, 16.7, 16.7, 33.3, 16.7, 33.4,
      16.4, 16.9, 16.7, 15.8, 17.5, 16.7, 16.7, 16.7, 16.6, 16.8, 16.0, 17.3, 16.7, 33.3, 33.4,
      16.7, 33.3, 16.1, 17.3, 33.4, 16.7, 16.7, 32.2, 16.8, 17.7, 16.6, 16.7, 16.7, 16.7, 33.3,
      14.9, 18.5, 16.6, 16.8, 33.3, 32.0, 16.6, 18.2, 32.7, 15.5, 18.4, 15.1, 17.5, 17.5, 15.8,
      17.6, 16.7, 33.1, 15.1, 18.5, 32.0, 16.5, 17.6, 17.3, 16.6, 16.8, 33.2, 15.7, 17.2, 15.3,
      18.1, 16.2, 17.7, 16.7, 16.0, 16.6, 16.7, 17.4, 16.7, 16.7, 16.1, 17.2, 16.7, 16.7, 16.7,
      16.6, 16.8, 32.0, 17.9, 33.4, 16.2, 17.0, 33.2, 16.6, 17.1, 33.4, 32.0, 17.7,
    ])
      draw(ms);

    expect(feet[0]!.gap(surface)).toBeLessThan(0.025);
    let last = feet.map((foot) => foot.centre());
    const jumps: number[][] = [];
    for (const ms of [15.4, 18.2, 16.8, transfer, 16.7, 16.6, 16.8, 16.6, 16.8, 16.6, 16.6, 16.7]) {
      draw(ms);
      const low = Math.min(...feet.map((foot) => foot.gap(surface)));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      const next = feet.map((foot) => foot.centre());
      const travel = next.map((p, i) => p.distanceTo(last[i]!));
      const limit = 0.105 * Math.max(1, ms * 0.06);
      if (!travel.every((d) => d < limit)) jumps.push([ms, ...travel]);
      last = next;
    }
    expect(libraryLocal(game.player.x, game.player.z).v).toBeCloseTo(end, 4);
    expect(feet[1]!.gap(surface)).toBeLessThan(0.025);
    expect(jumps).toEqual([]);
  });
}

test("Changfeng limits the trailing boot on the second descent of the lower library flight", async () => {
  const { feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  Object.assign(game.player, libraryPoint(0, 7.1972233534), { yaw: Math.PI - library.yaw });
  game.view = -library.yaw;
  // At the second pull (seq 905) the player has stopped, but the gait is still braking.
  Object.assign(gait.sample(game.player, 0, game.height), {
    phase: 14.111100144,
    speed: 0.177958602,
  });
  function draw(ms: number) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60)
      game.tick(Math.min(t, 1 / 60), 0, -0.429999942, false, false);
    const { x, z, yaw } = game.player;
    const { height: y, speed, stride } = game;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed,
      stride,
      y,
    });
  }
  // Recorded update intervals in ms, through the last left support on strip 11.
  for (const ms of [
    33.4, 16.2, 17.1, 16.8, 16.6, 31.9, 16.5, 18.3, 16.3, 33.3, 17.2, 16.2, 16.6, 17.2, 15.9, 17.3,
    16.5, 17.0, 16.8, 16.6, 33.3, 16.7, 16.7, 32.2, 16.2, 18.4, 15.8, 17.5, 16.7, 33.3, 16.8, 33.3,
    15.8, 16.6, 17.6, 15.5, 17.7, 16.0, 17.1, 17.2, 16.6, 16.7, 32.2, 16.6, 17.9, 16.7, 16.1, 17.2,
    33.4, 16.6, 31.6, 18.4, 15.1, 18.4, 16.7, 15.8, 17.5, 33.4, 33.3, 15.8, 17.6, 16.4, 17.0, 16.6,
    16.7, 16.7, 32.2, 17.8, 33.4, 16.2, 17.2, 16.6, 16.7, 33.4, 33.4, 16.7, 16.6, 32.4, 17.7, 16.7,
    16.6, 16.7, 15.7, 17.7, 33.3, 33.4, 33.4, 31.5, 18.5, 16.7, 16.6, 16.7, 33.4, 16.7, 16.7, 16.7,
    16.6, 33.4, 33.4, 16.0, 16.5, 17.5, 16.6, 32.3, 17.8, 31.7, 16.4, 18.6, 16.7, 33.4, 16.6, 16.1,
    17.3,
  ])
    draw(ms);
  expect(libraryLocal(game.player.x, game.player.z).v).toBeCloseTo(11.10544, 5);
  expect(feet[0]!.gap(surface)).toBeLessThan(0.025);
  let last = feet.map((foot) => foot.centre());
  for (const ms of [16.6, 15.9, 32.2]) {
    draw(ms);
    const low = Math.min(...feet.map((foot) => foot.gap(surface)));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
    const next = feet.map((foot) => foot.centre());
    for (const [i, point] of next.entries())
      expect(point.distanceTo(last[i]!)).toBeLessThan(0.105 * Math.max(1, ms * 0.06));
    last = next;
  }
  expect(feet[1]!.gap(surface)).toBeLessThan(0.025);
});

test("Changfeng limits the right boot on the upper library descent after the first pullback", async () => {
  const { feet, frame } = await pilot("changfeng");
  const game = new Game();
  const gait = heroGait();
  const surface = librarySoleSurface();
  // At rest before the first pullback (seq 698), the phase still selects the lead foot.
  Object.assign(game.player, libraryPoint(0, 1.024833366224209), { yaw: -library.yaw });
  game.view = -library.yaw;
  gait.sample(game.player, 0, game.height).phase = 9.85680062850191;
  function draw(ms: number) {
    const dt = ms / 1000;
    for (let t = dt; t > 1e-8; t -= 1 / 60)
      game.tick(Math.min(t, 1 / 60), 0, -0.42999994187128, false, false);
    const { x, z, yaw } = game.player;
    const { height: y, speed, stride } = game;
    frame(gait.sample(game.player, dt, y), heroFootGround(game), x, z, Math.PI - yaw, {
      speed,
      stride,
      y,
    });
  }
  // Recorded intervals in ms through seq 798, before the change of support.
  for (const ms of [
    18.2, 16.7, 14.6, 18.7, 16.7, 16.6, 16.8, 16.6, 16.7, 16.7, 16.0, 16.6, 17.4, 16.7, 16.7, 16.1,
    17.3, 16.6, 16.7, 16.7, 14.8, 18.6, 16.0, 17.4, 16.6, 16.7, 16.7, 15.7, 17.7, 16.6, 16.7, 16.7,
    16.6, 16.7, 16.7, 14.7, 18.6, 16.7, 16.7, 16.8, 16.6, 16.7, 16.7, 15.3, 18.0, 16.7, 16.6, 16.7,
    16.7, 16.7, 15.0, 18.4, 16.6, 14.8, 18.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.4, 16.9, 16.7,
    14.8, 18.6, 16.7, 16.0, 17.4, 16.7, 16.6, 16.6, 16.8, 15.1, 18.2, 16.7, 16.5, 16.9, 16.6, 16.7,
    16.7, 16.6, 16.8, 16.6, 16.2, 17.2, 16.7, 15.4, 18.0, 16.6, 16.7, 16.7, 15.9, 17.5, 16.6, 16.8,
    32.3, 17.7, 16.6, 15.0,
  ])
    draw(ms);
  let last = feet.map((foot) => foot.centre());
  // A890–893. At A891 the left boot takes the load as the right boot descends.
  for (const ms of [16.6, 16.7, 18.4, 14.8]) {
    draw(ms);
    const low = Math.min(...feet.map((foot) => foot.gap(surface)));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
    const next = feet.map((foot) => foot.centre());
    for (const [i, point] of next.entries())
      expect(point.distanceTo(last[i]!)).toBeLessThan(0.105 * Math.max(1, ms * 0.06));
    last = next;
  }
  expect(libraryLocal(game.player.x, game.player.z).v).toBeCloseTo(4.23848231, 5);
  expect(feet[1]!.gap(surface)).toBeLessThan(0.025);
});

test.each([
  [186, 0],
  [186, -0.5],
  [186, 0.5],
  [187, 1],
  [188, -1],
])(
  "Changfeng gathers the trailing boot across two W16 risers with A%i shifted by %p ms",
  async (tick, shift) => {
    const { feet, frame } = await pilot("changfeng");
    const game = new Game(),
      gait = heroGait();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    expect(game.walkTo({ x: 701.95, z: 410.44 }, 0.00272204)).toBe(true);
    game.view = game.player.yaw;
    // At rest before the first push. Restarting at phase zero switches the lead foot.
    gait.sample(game.player, 0, game.height).phase = 9.609473172615791;
    const surface: FootGround = (x, z) => game.walks?.sample(x, z, 0)?.y ?? groundLevel(x, z);
    const stick = 0.3333334948020007;
    function advance(ms: number, forward: number) {
      const dt = ms / 1000;
      for (let t = dt; t > 1e-8; t -= 1 / 60)
        game.tick(Math.min(t, 1 / 60), 0, forward, false, false);
      const { x, z, yaw } = game.player;
      const { speed, stride, footSupport: s } = game;
      let y = game.height;
      if (s?.deck.count) {
        const mid = Math.min(s.deck.top, game.walkCameraHeight(s) + s.deck.rise * 0.5);
        y += (mid - s.y) * T.MathUtils.smoothstep(speed, 0, 0.65);
      }
      frame(
        gait.sample(game.player, dt, s?.y ?? game.height),
        heroFootGround(game),
        x,
        z,
        Math.PI - yaw,
        { speed, stride, y },
      );
    }
    // Recorded input intervals in ms. Keep the first pause to retain the planted heel.
    for (const ms of [
      18.2, 16.8, 16.6, 16.7, 16.7, 16.5, 16.9, 16.6, 16.0, 16.6, 17.5, 14.7, 18.6, 16.0, 17.4,
      15.9, 17.5, 14.8, 18.5, 16.7, 16.6, 15.3, 17.2, 17.6, 16.6, 16.8, 16.6, 16.7, 15.0, 17.8,
      17.3, 16.6, 16.8, 16.6, 16.7, 14.9, 18.5, 15.9, 17.4, 15.1, 18.2, 16.5, 16.9, 16.7, 16.7,
      16.7, 16.6, 16.7, 16.7, 16.7, 16.7, 15.4, 16.1, 18.5, 16.7, 16.4, 17.0, 16.6, 16.7, 16.4,
      17.0, 16.6, 16.7, 16.7, 16.7, 15.0, 18.3, 16.8, 16.7, 16.6, 16.6, 16.8, 15.1, 18.2, 16.7,
      16.7, 16.7, 14.8, 17.9, 16.7, 17.1, 16.6, 16.0, 16.6, 16.2, 18.2, 16.7, 15.6, 17.7,
    ])
      advance(ms, stick);
    for (const ms of [16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.7])
      advance(ms, 0);
    for (const ms of [
      14.7, 17.7, 17.6, 16.2, 17.3, 16.5, 15.2, 18.2, 16.7, 16.7, 16.7, 15.7, 17.7, 16.7, 16.6,
      16.2, 17.2, 15.4, 17.4, 17.2, 16.7, 16.7, 14.7, 18.7, 16.6, 16.7, 16.7, 16.6, 16.7, 16.8,
      16.6, 15.2, 18.1, 16.7, 15.2, 18.2, 16.7, 15.0, 17.6, 16.5,
    ])
      advance(ms, stick);
    for (const ms of [17.5, 15.3, 18.1, 16.7, 16.7, 16.7, 14.9, 17.9]) advance(ms, 0);
    expect(game.player.z).toBeCloseTo(408.0612594165, 7);
    // Move one update and compensate on the next. The third push still starts at A188.
    for (const [i, interval] of [17.3, 15.7, 17.6, 16.7, 16.5].entries()) {
      const at = 185 + i;
      const ms = interval + (at === tick ? shift : at === tick + 1 ? -shift : 0);
      const last = feet.map((f) => f.centre());
      advance(ms, at >= 188 ? stick : 0);
      const low = Math.min(...feet.map((f) => f.gap(surface)));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      for (const [j, f] of feet.entries())
        expect(f.centre().distanceTo(last[j]!), "A" + at + (j ? " right" : " left")).toBeLessThan(
          0.105 * Math.max(1, 0.06 * ms),
        );
    }
  },
);
