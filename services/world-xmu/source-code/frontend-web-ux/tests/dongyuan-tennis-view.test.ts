import { expect, test } from "bun:test";
import { Mesh, Scene, Vector3 } from "three";
import {
  createRally,
  rallyBallRadius,
  rallyFrame,
  rallyStep,
  rallyStrike,
  type RallyCourt,
  type RallyPoint,
} from "../src/pages/home/dongyuan-rally";
import { createDongyuanTennisView } from "../src/pages/home/dongyuan-tennis-view";

const yaw = 0.31;
const court = {
  point(u: number, v: number) {
    return {
      x: -392 + u * Math.cos(yaw) + v * Math.sin(yaw),
      z: -231 - u * Math.sin(yaw) + v * Math.cos(yaw),
    };
  },
  floor: () => 11.63,
  halfWidth: 5.485,
  halfLength: 11.885,
  netHalfWidth: 6.4,
  netTop: 12.634,
  netBottom: 11.69,
} satisfies RallyCourt & { point(u: number, v: number): { x: number; z: number } };
const coordinates = ({ u, v, y }: RallyPoint) => {
  const { x, z } = court.point(u, v);
  return new Vector3(x, y, z);
};

function setup() {
  const scene = new Scene();
  const view = createDongyuanTennisView(scene, court);
  const state = createRally("pair");
  view.update(rallyFrame(state, court), 0);
  return { scene, view, state, root: scene.children[0]! };
}

test("two athletes face opposite halves and the ball follows the rotated world position", () => {
  const { view, state, root } = setup();
  const ball = root.getObjectByName("Tennis ball")!;
  const near = root.getObjectByName("Tennis athlete -1")!;
  const far = root.getObjectByName("Tennis athlete 1")!;
  const ready = rallyFrame(state, court);
  expect(near.position.distanceTo(coordinates(ready.hitter!))).toBeLessThan(1e-8);
  expect(far.position.distanceTo(coordinates({ u: 0, v: 7, y: court.floor() }))).toBeLessThan(1e-8);
  expect(
    near.getWorldDirection(new Vector3()).dot(far.getWorldDirection(new Vector3())),
  ).toBeCloseTo(-1);
  expect(ball.position.distanceTo(coordinates(ready.ball))).toBeLessThan(1e-8);

  let next = rallyStrike(state, -1, "left", court).state;
  const planned = rallyFrame(next, court).receiver!;
  const origin = far.position.clone();
  next = rallyStep(next, 0.1, court);
  const flying = rallyFrame(next, court);
  view.update(flying, 0.1);
  expect(far.position.distanceTo(origin)).toBeCloseTo(0.55);
  expect(far.position.distanceTo(coordinates(planned))).toBeLessThan(
    origin.distanceTo(coordinates(planned)),
  );
  expect(ball.position.distanceTo(coordinates(flying.ball))).toBeLessThan(1e-8);
});

test("rackets stay attached to the hand and meet a serve and a return once each", () => {
  const { view, state, root } = setup();
  const ball = root.getObjectByName("Tennis ball")!;
  const near = root.getObjectByName("Tennis athlete -1")!;
  const far = root.getObjectByName("Tennis athlete 1")!;
  function faceAt(athlete: typeof near) {
    const racket = athlete.getObjectByName("Tennis racket")!;
    expect(racket.parent?.name).toBe("Tennis right hand");
    return racket.getObjectByName("Tennis racket strings")!.getWorldPosition(new Vector3());
  }

  let next = rallyStrike(state, -1, "left", court).state;
  const served = rallyFrame(next, court);
  view.update(served, 1 / 60);
  const impact = faceAt(near);
  expect(impact.distanceTo(ball.position)).toBeCloseTo(rallyBallRadius, 4);
  for (let i = 0; i < 30; i++) view.update(served, 1 / 60);
  const settled = faceAt(near);
  expect(settled.distanceTo(impact)).toBeGreaterThan(0.16);
  view.update(served, 1 / 60);
  expect(faceAt(near).distanceTo(settled)).toBeLessThan(1e-8);

  for (let i = 0; i < 160 && rallyFrame(next, court).timing !== "swing"; i++) {
    next = rallyStep(next, 1 / 60, court);
    view.update(rallyFrame(next, court), 1 / 60);
  }
  const returned = rallyStrike(next, 1, "center", court);
  expect(returned.stroke?.index).toBe(1);
  view.update(rallyFrame(returned.state, court), 1 / 60);
  expect(faceAt(far).distanceTo(ball.position)).toBeCloseTo(rallyBallRadius, 4);
});

test("each match releases its owned materials and leaves the scene reusable", () => {
  const { scene, root, view, state } = setup();
  const geometries = new Set();
  const materials = new Set();
  root.traverse((child) => {
    if (!(child instanceof Mesh)) return;
    const { geometry, material } = child;
    if (!geometries.has(geometry))
      geometry.addEventListener("dispose", () => geometries.delete(geometry));
    if (!materials.has(material))
      material.addEventListener("dispose", () => materials.delete(material));
    geometries.add(geometry);
    materials.add(material);
  });
  view.dispose();
  view.dispose();
  view.update(rallyFrame(state, court), 1 / 60);
  expect(geometries.size).toBe(0);
  expect(materials.size).toBe(0);
  expect(scene.children).toHaveLength(0);
  const again = createDongyuanTennisView(scene, court);
  expect(
    scene.children[0]!.children.filter(({ name }) => name.startsWith("Tennis athlete")),
  ).toHaveLength(2);
  again.dispose();
});

test("the local athlete stays in its kit and follows the player through serving and recovery", () => {
  const { root, view, state } = setup();
  const near = root.getObjectByName("Tennis athlete -1")!;
  const far = root.getObjectByName("Tennis athlete 1")!;
  const racket = near.getObjectByName("Tennis racket")!;
  const ball = root.getObjectByName("Tennis ball")!;
  const ready = rallyFrame(state, court);
  const start = court.point(-1.3, -7.6);
  const station = court.point(-0.7, -7.5);
  expect(view.update(ready, 0, -1, start)).toBe(false);
  expect(near.visible).toBe(true);
  expect(far.visible).toBe(true);
  expect(near.position.toArray()).toEqual([start.x, court.floor(), start.z]);
  view.update(ready, 0.16, -1, station);
  expect(near.position.toArray()).toEqual([station.x, court.floor(), station.z]);

  const served = rallyFrame(rallyStrike(state, -1, "center", court).state, court);
  expect(view.update(served, 0, -1, station)).toBe(true);
  expect(near.position.toArray()).toEqual([station.x, court.floor(), station.z]);
  expect(
    racket
      .getObjectByName("Tennis racket strings")!
      .getWorldPosition(new Vector3())
      .distanceTo(ball.position),
  ).toBeCloseTo(rallyBallRadius, 4);
  const recovery = { ...court.point(-0.2, -7.5), y: 11.69 };
  view.update(served, 0.25, -1, recovery);
  expect(view.update(served, 0.25, -1, recovery)).toBe(false);
  expect(near.position.toArray()).toEqual([recovery.x, recovery.y, recovery.z]);
  expect(near.visible).toBe(true);
  expect(near.getObjectByName("Tennis racket")).toBe(racket);
});

test("reaching from the edge of the strike area keeps the ball on the racket strings", () => {
  const scene = new Scene();
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 12; i++) {
      const view = createDongyuanTennisView(scene, court);
      const state = createRally("pair", side);
      const ready = rallyFrame(state, court);
      const target = ready.serving!;
      const angle = (i * Math.PI) / 6;
      const spot = court.point(
        target.u + 1.445 * Math.cos(angle),
        target.v + 1.445 * Math.sin(angle),
      );
      view.update(ready, 0, side, spot);
      const served = rallyFrame(rallyStrike(state, side, "right", court).state, court);
      view.update(served, 0, side, spot);
      const athlete = scene.getObjectByName(`Tennis athlete ${side}`)!;
      const ball = scene.getObjectByName("Tennis ball")!;
      expect(athlete.position.toArray()).toEqual([spot.x, court.floor(), spot.z]);
      expect(
        athlete
          .getObjectByName("Tennis racket strings")!
          .getWorldPosition(new Vector3())
          .distanceTo(ball.position),
      ).toBeCloseTo(rallyBallRadius, 4);
      view.dispose();
    }
  }
});

test("when the next point is ready, the other athlete takes the ball", () => {
  const { root, view, state } = setup();
  let next = rallyStrike(state, -1, "center", court).state;
  view.update(rallyFrame(next, court), 0);
  for (let i = 0; i < 250 && rallyFrame(next, court).timing !== "serve"; i++) {
    next = rallyStep(next, 1 / 60, court);
    view.update(rallyFrame(next, court), 1 / 60);
  }
  const staged = rallyFrame(next, court);
  expect(staged.turn).toBe(1);
  expect(staged.timing).toBe("serve");
  const ball = root.getObjectByName("Tennis ball")!;
  const tossingHand = root
    .getObjectByName("Tennis athlete 1")!
    .getObjectByName("Tennis left hand")!;
  expect(ball.position.distanceTo(coordinates(staged.ball))).toBeLessThan(1e-8);
  expect(ball.position.distanceTo(tossingHand.getWorldPosition(new Vector3()))).toBeLessThan(0.055);
});

test("the local receiver holds the racket through anticipation and an off-center return", () => {
  const { root, view, state } = setup();
  let next = rallyStrike(state, -1, "right", court).state;
  const returner = root.getObjectByName("Tennis athlete 1")!;
  const target = rallyFrame(next, court).receiver!;
  const station = court.point(target.u, target.v);
  const waiting = court.point(target.u + 0.25, target.v - 0.1);
  for (let i = 0; i < 160 && rallyFrame(next, court).timing !== "swing"; i++) {
    next = rallyStep(next, 1 / 60, court);
    view.update(rallyFrame(next, court), 1 / 60, 1, i < 20 ? station : waiting);
  }
  const anticipated = rallyFrame(next, court);
  expect(anticipated.timing).toBe("swing");
  const racket = returner.getObjectByName("Tennis racket")!;
  expect(returner.position.toArray()).toEqual([waiting.x, court.floor(), waiting.z]);
  expect(returner.visible).toBe(true);
  const shot = rallyStrike(next, 1, "center", court);
  expect(shot.stroke?.index).toBe(1);
  expect(view.update(rallyFrame(shot.state, court), 0, 1, waiting)).toBe(true);
  const ball = root.getObjectByName("Tennis ball")!;
  expect(
    racket
      .getObjectByName("Tennis racket strings")!
      .getWorldPosition(new Vector3())
      .distanceTo(ball.position),
  ).toBeCloseTo(rallyBallRadius, 4);
  expect(returner.position.toArray()).toEqual([waiting.x, court.floor(), waiting.z]);
});
