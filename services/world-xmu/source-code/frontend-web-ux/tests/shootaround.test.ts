import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { ballGravity, pickupRange, shotVelocity, yanwuHoop } from "../src/pages/home/hoops-physics";
import { hoopAim, shootaroundPractice } from "../src/pages/home/shootaround";
import { yanwuVisit } from "../src/pages/home/yanwu-plan";

const game = (x = yanwuHoop.pickup.x, z = yanwuHoop.pickup.z) => ({
  player: { x, z, yaw: 0 },
  height: yanwuHoop.floor,
  view: 0,
  pitch: 0,
  walkingOnGround: true,
  relocations: 0,
});

test("the approach offers an optional practice ball at the existing court", () => {
  const [x, z] = yanwuVisit.walk;
  const walker = game(x, z);
  const practice = shootaroundPractice(walker);
  expect(practice.available).toBe(false);
  practice.update(0, true);
  expect(practice.available).toBe(true);
  expect(practice.pickupDistance).toBeGreaterThan(pickupRange);
  expect(practice.act(0.62)).toBe(false);
  expect(practice.active).toBe(false);
  walker.player.x = yanwuHoop.pickup.x;
  walker.player.z = yanwuHoop.pickup.z;
  practice.update(1 / 60, true);
  expect(practice.act(0.62)).toBe(true);
  expect(practice.ball.state).toBe("held");
  expect(practice.active).toBe(true);
  practice.reset();
  expect(practice.active).toBe(false);
  expect(practice.ball.position).toEqual(yanwuHoop.pickup);
  expect(practice.available).toBe(true);
});

test("the visible aim matches release and a made ball stays available until retrieved or reset", () => {
  const walker = game();
  const practice = shootaroundPractice(walker);
  practice.update(0, true);
  expect(practice.act(0.62)).toBe(true);
  Object.assign(walker.player, yanwuHoop.spot);
  const rim = yanwuHoop.rim;
  walker.player.yaw = Math.atan2(rim.x - walker.player.x, walker.player.z - rim.z);
  const release = practice.heldPosition().clone();
  const dx = rim.x - release.x;
  const dz = rim.z - release.z;
  const distance = Math.hypot(dx, dz);
  walker.view = Math.atan2(dx, -dz);
  walker.pitch = -0.7;
  const low = shotVelocity(walker.view, walker.pitch, 0);
  const high = shotVelocity(walker.view, walker.pitch, 1);
  const lowSpeed = Math.hypot(low.x, low.y, low.z);
  const highSpeed = Math.hypot(high.x, high.y, high.z);
  const horizontal = Math.hypot(low.x, low.z);
  const time = Math.sqrt(
    (2 * ((distance * low.y) / horizontal - (rim.y - release.y))) / ballGravity,
  );
  const speed = ((distance / time) * lowSpeed) / horizontal;
  const power = (speed - lowSpeed) / (highSpeed - lowSpeed);
  const aimed = hoopAim(
    release,
    shotVelocity(walker.view, walker.pitch, power),
    rim.y,
    new Vector3(),
  );
  expect(aimed.distanceTo(rim)).toBeLessThan(1e-8);
  expect(practice.act(power)).toBe(true);
  expect(practice.ball.position).toEqual({ x: release.x, y: release.y, z: release.z });
  expect(practice.animated).toBe(true);
  expect(practice.act(power)).toBe(false);
  for (let i = 0; i < 600 && practice.animated; i++) practice.update(1 / 60, true);
  expect(practice.ball.made).toBe(true);
  expect(practice.result).toBe("投进了");
  expect(practice.animated).toBe(false);
  expect(practice.retry()).toBe(true);
  expect(practice.ball.state).toBe("ready");
  expect(practice.ball.position).toEqual(yanwuHoop.pickup);
});

test("a loose miss can be picked up, and walking away or leaving the mode abandons the ball", () => {
  const walker = game();
  const practice = shootaroundPractice(walker);
  practice.update(0, true);
  expect(practice.act(0)).toBe(true);
  expect(practice.act(0)).toBe(true);
  let bouncing = false;
  for (let i = 0; i < 600 && practice.animated; i++) {
    practice.update(1 / 60, true);
    if (i > 68 && practice.ball.position.y > walker.height + 0.2) bouncing = true;
  }
  expect(bouncing).toBe(true);
  expect(practice.ball.made).toBe(false);
  expect(practice.ball.state).toBe("resting");
  Object.assign(walker.player, practice.ball.position);
  expect(practice.act(0)).toBe(true);
  walker.player.x += 50;
  practice.update(1 / 60, true);
  expect(practice.available).toBe(false);
  expect(practice.active).toBe(false);
  expect(practice.ball.position).toEqual(yanwuHoop.pickup);
  Object.assign(walker.player, yanwuHoop.pickup);
  practice.update(1 / 60, true);
  expect(practice.act(0.62)).toBe(true);
  expect(practice.act(0.62)).toBe(true);
  walker.walkingOnGround = false;
  practice.update(1 / 60, true);
  expect(practice.active).toBe(false);
  expect(practice.ball.state).toBe("ready");
  expect(practice.animated).toBe(false);
});

test("a court-to-court relocation and a paused session clear participation", () => {
  const walker = game();
  const practice = shootaroundPractice(walker);
  practice.update(0, true);
  expect(practice.act(0.62)).toBe(true);
  walker.relocations++;
  practice.update(1 / 60, true);
  expect(practice.ball.state).toBe("ready");
  expect(practice.active).toBe(false);
  expect(practice.act(0.62)).toBe(true);
  practice.update(1 / 60, false);
  expect(practice.ball.state).toBe("ready");
  expect(practice.available).toBe(false);
});
