import { expect, test } from "bun:test";
import * as T from "three";
import { createBasketball } from "../src/basketball";
import { drill, pose, type Phase } from "../src/basketball-motion";
import { teamBatches } from "../src/basketball-players";
import { ballRadius, netPull, practice, ringHeight } from "../src/basketball-plan";

test("the drill keeps the same phase at different frame rates, without automatic points", () => {
  const coarse = drill(),
    fine = drill();
  for (let i = 0; i < 210; i++) {
    coarse.advance(0.103);
    for (let step = 0; step < 10; step++) fine.advance(0.0103);
    const a = coarse.frame(),
      b = fine.frame();
    expect(a.phase).toBe(b.phase);
    expect(a.p.distanceTo(b.p)).toBeLessThan(1e-8);
  }
  expect(coarse.score()).toEqual({ makes: 0, attempts: 0 });
});

test("passes, throws and the rebound are ballistic, each dribble returns from floor level", () => {
  const play = drill();
  const airborne: Phase[] = ["pass", "shot", "fall", "bounce", "return"];
  const checked = new Set<Phase>();
  const bottoms: number[] = [];
  let peak = 0,
    minY = Infinity,
    before = play.frame();
  play.advance(0.005);
  let current = play.frame();
  for (let i = 0; i < 1325; i++) {
    play.advance(0.005);
    const next = play.frame();
    peak = Math.max(peak, current.p.y);
    minY = Math.min(minY, current.p.y);
    if (current.phase === before.phase && current.phase === next.phase) {
      if (airborne.includes(current.phase)) {
        const acc = (before.p.y - 2 * current.p.y + next.p.y) / 0.005 ** 2;
        expect(acc).toBeCloseTo(-9.81, 6);
        checked.add(current.phase);
      } else if (
        (current.phase === "dribble" || current.phase === "drive") &&
        current.p.y < before.p.y &&
        current.p.y < next.p.y
      )
        bottoms.push(current.p.y);
    }
    before = current;
    current = next;
  }
  expect(Array.from(checked)).toEqual(airborne);
  expect(bottoms).toHaveLength(3);
  for (const y of bottoms) expect(y).toBeCloseTo(ballRadius, 7);
  expect(minY).toBeGreaterThanOrEqual(ballRadius - 1e-7);
  expect(peak).toBeGreaterThan(ringHeight + 0.8);
});

for (const first of [true, false]) {
  test(
    (first ? "first" : "second") +
      " guard shoots once, clearing the rim and net before play resumes",
    () => {
      const play = drill();
      if (!first) play.advance(2.36);
      expect(play.ready()).toBe(true);
      expect(play.shoot()).toBe(true);
      expect(play.ready()).toBe(false);
      let rim = Infinity,
        net = Infinity,
        spring = 0;
      let shot = false,
        scored = false;
      for (let i = 0; i < 5000 && !play.ready(); i++) {
        play.advance(0.001);
        const { p, player, phase, spring: pull } = play.frame();
        if (phase === "shot" || phase === "fall") {
          const r = Math.hypot(p.x, p.z);
          rim = Math.min(rim, Math.hypot(r - 0.225, p.y - (ringHeight - 0.013)));
          // The last row uses the same .15 m radius and spring displacement as the shader.
          const bottom = ringHeight - 0.439 - 0.084 * pull;
          net = Math.min(net, Math.hypot(0.15 - Math.hypot(p.x, p.z + 0.007 * pull), p.y - bottom));
        }
        if (phase === "shot" && !shot) {
          shot = true;
          expect(player).toBe(first ? 0 : 1);
          expect(play.score()).toEqual({ attempts: 1, makes: 0 });
          expect(play.shoot()).toBe(false);
        }
        if (phase === "fall" && !scored) {
          scored = true;
          expect(p.y).toBeLessThan(ringHeight);
          expect(p.y).toBeGreaterThan(ringHeight - 0.01);
          expect(play.score()).toEqual({ attempts: 1, makes: 1 });
          expect(play.shoot()).toBe(false);
        }
        spring = Math.max(spring, pull);
      }
      expect(shot && scored).toBe(true);
      expect(spring).toBeGreaterThan(0.8);
      expect(rim).toBeGreaterThan(ballRadius + 0.013);
      expect(net).toBeGreaterThan(ballRadius + 0.006);
      expect(play.ready()).toBe(true);
      expect(play.shoot()).toBe(true);
      play.advance(6);
      expect(play.score()).toEqual({ attempts: 2, makes: 2 });
    },
  );
}

test("catching, turning, defending and taking an early shot keep the hands and ball continuous", () => {
  let reach = 0,
    jump = 0,
    separation = Infinity,
    speed = 0;
  for (const early of [false, true]) {
    const play = drill();
    if (early) play.shoot();
    const previous: T.Vector3[] = [];
    let ball = play.frame().p;
    for (let k = 0; k < 6800; k++) {
      play.advance(0.001);
      const frame = play.frame();
      const { p } = frame;
      speed = Math.max(speed, p.distanceTo(ball));
      ball = p;
      for (const [i, scale] of [1, 0.96, 1.015, 1.025].entries()) {
        const actor = pose(i, frame);
        const centre = actor.point(0, 1.15, actor.lean * 0.5);
        if (p.y > 0.62 && p.y < 1.9)
          separation = Math.min(separation, Math.hypot(p.x - centre.x, p.z - centre.z));
        for (const side of [-1, 1]) {
          const palm = actor.hand(side);
          const shoulder = actor.point(side * 0.198, 1.398 * scale - 0.043, actor.lean);
          reach = Math.max(reach, palm.distanceTo(shoulder));
          const slot = i * 2 + (side > 0 ? 1 : 0);
          if (previous[slot]) jump = Math.max(jump, palm.distanceTo(previous[slot]));
          previous[slot] = palm;
        }
      }
    }
  }
  expect(reach).toBeLessThanOrEqual(0.664);
  expect(jump).toBeLessThan(0.009);
  expect(separation).toBeGreaterThan(0.28);
  expect(speed).toBeLessThan(0.012);
});

// Measure against the posed triangles. The centres of a bent knee, thumb or
// forearm alone can clear the ball even when its surface cuts through the skin.
function bodyClearance(root: T.Group) {
  const matrix = new T.Matrix4();
  const bounds = new T.Sphere();
  const tri = new T.Triangle();
  const closest = new T.Vector3();
  const parts = root.children.filter(
    (m): m is T.InstancedMesh => m instanceof T.InstancedMesh && m.receiveShadow,
  );
  for (const { geometry } of parts) geometry.computeBoundingSphere();
  return (ball: T.Vector3) => {
    let gap = Infinity;
    for (const mesh of parts) {
      const { geometry } = mesh;
      const position = geometry.getAttribute("position");
      const index = geometry.index!;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix);
        bounds.copy(geometry.boundingSphere!).applyMatrix4(matrix);
        if (bounds.distanceToPoint(ball) > ballRadius + 0.02) continue;
        for (let j = 0; j < index.count; j += 3) {
          tri.setFromAttributeAndIndices(
            position,
            index.getX(j),
            index.getX(j + 1),
            index.getX(j + 2),
          );
          tri.a.applyMatrix4(matrix);
          tri.b.applyMatrix4(matrix);
          tri.c.applyMatrix4(matrix);
          tri.closestPointToPoint(ball, closest);
          gap = Math.min(gap, closest.distanceTo(ball) - ballRadius);
        }
      }
    }
    return gap;
  };
}

test("both guards dribble clear of their legs and gather the ball in contact with their hands", () => {
  for (const low of [true, false]) {
    const root = new T.Group();
    const team = teamBatches(root, low);
    const clearance = bodyClearance(root);
    team.place(0, 0, 1);
    // Include the uninterrupted drill for the second guard's extra bounce.
    for (const request of ["start", "receive", undefined] as const) {
      const play = drill();
      let nearest = Infinity,
        legs = Infinity,
        held = 0;
      for (let n = 0; n < 7 * 120; n++) {
        const frame = play.frame();
        if (n && frame.phase === "start" && frame.elapsed > 1) break;
        if (frame.phase === request && play.ready()) play.shoot();
        team.start(false, true);
        for (let i = 0; i < 4; i++) team.actor(i, frame, 0);
        const gap = clearance(frame.p);
        nearest = Math.min(nearest, gap);
        if ((frame.phase === "dribble" || frame.phase === "drive") && frame.p.y < 0.55)
          legs = Math.min(legs, gap);
        if (["start", "feed", "receive", "set", "secure"].includes(frame.phase))
          held = Math.max(held, gap);
        play.advance(1 / 120);
      }
      expect(nearest).toBeGreaterThan(-0.001);
      expect(legs).toBeGreaterThan(0.01);
      expect(held).toBeLessThan(0.01);
    }
  }
});

test("three groups reuse five bounded draws and only animate at court level", () => {
  for (const low of [false, true]) {
    const slab = new T.BoxGeometry();
    const team = createBasketball(low, slab);
    const camera = new T.PerspectiveCamera();
    const world = (x: number, y: number, z: number) =>
      team.root.localToWorld(new T.Vector3(x, y, z));
    const batches = team.root.children as T.InstancedMesh[];
    const matrix = new T.Matrix4();
    const ball = team.root.getObjectByName("篮球") as T.InstancedMesh;
    expect(batches).toHaveLength(5);
    expect(batches.some((mesh) => mesh.geometry === slab)).toBe(true);
    expect(team.shoot()).toBe(false);
    camera.position.copy(world(3, 4.5, practice.z + 15));
    camera.lookAt(world(-10, 1, practice.z + 15));
    expect(team.tick(0, false, camera)).toBe(true);
    expect(ball.count).toBe(3);
    expect(team.shoot()).toBe(true);
    const buffers = batches.map((mesh) => mesh.instanceMatrix);
    let determinant = Infinity,
      response = 0;
    for (let frame = 1; frame < 144; frame++) {
      team.tick(frame / 20, frame > 90, camera);
      response = Math.max(response, netPull.value);
      for (const [i, mesh] of batches.entries()) {
        expect(mesh.instanceMatrix).toBe(buffers[i]!);
        expect(mesh.count).toBeLessThanOrEqual(mesh.instanceMatrix.count);
        for (let n = 0; n < mesh.count; n++) {
          mesh.getMatrixAt(n, matrix);
          determinant = Math.min(determinant, matrix.determinant());
        }
      }
    }
    expect(determinant).toBeGreaterThan(0);
    expect(response).toBeGreaterThan(0.8);
    expect(team.score()).toEqual({ attempts: 1, makes: 1 });
    expect(team.tick(8, false, new T.OrthographicCamera())).toBe(false);
    expect(team.root.visible).toBe(false);
    expect(team.shoot()).toBe(false);
    expect(netPull.value).toBe(0);
    for (const [x, y, z] of [
      [0, 51, 0],
      [100, 1, 1],
      [41, 2, practice.z + 3],
    ] as const) {
      camera.position.copy(world(x, y, z));
      camera.lookAt(world(practice.x, 1, practice.z + 3));
      expect(team.tick(9, false, camera)).toBe(x === 41 && !low);
    }
    camera.position.copy(world(31, 2, 0));
    camera.lookAt(world(60, 2, 0));
    expect(team.tick(10, false, camera)).toBe(false);
  }
});
