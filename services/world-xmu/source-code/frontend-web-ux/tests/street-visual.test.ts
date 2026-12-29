import { expect, test } from "bun:test";
import * as T from "three";
import { streetLanes, motors, streetPose } from "../src/pages/home/street-traffic";
import { streetVisuals } from "../src/pages/home/street-visual";
import { Fleet, playerBody } from "../src/pages/home/transit-fleet";
import { sample } from "../src/pages/home/transit-path";

function picture(lane = streetLanes()[0]!) {
  const fleet = new Fleet([], [], [lane]);
  const parent = new T.Group();
  const camera = new T.PerspectiveCamera(55, 16 / 9, 0.1, 1500);
  const draw = streetVisuals(parent, fleet, true);
  const car = fleet.cars[0]!;
  const check = (distance = 16) => {
    const p = car.pose;
    camera.position.set(p.x, p.y + 1.6, p.z + distance);
    camera.lookAt(p.x, p.y + 0.8, p.z);
    camera.updateMatrixWorld();
    draw(camera, false);
  };
  const batch = (key: string) => parent.getObjectByName(key) as T.InstancedMesh;
  return { fleet, car, check, batch };
}

test("ordinary wheel spokes sit in the rim and the four tyres stay under the arches", () => {
  const { check, batch, car } = picture();
  check();
  const wheels = batch("Street tyres");
  expect(wheels.count).toBe(4);
  const rim = wheels.geometry;
  rim.computeBoundingBox();
  expect(rim.boundingBox!.max.z).toBeLessThanOrEqual(0.107);
  const pose = new T.Matrix4(),
    wheel = new T.Matrix4();
  batch(car.motor.name).getMatrixAt(0, pose);
  pose.invert();
  for (let i = 0; i < 4; i++) {
    wheels.getMatrixAt(i, wheel);
    const local = wheel.premultiply(pose);
    const center = new T.Vector3().setFromMatrixPosition(local);
    expect(Math.abs(center.x)).toBeCloseTo(car.motor.axle, 3);
    expect(center.y).toBeCloseTo(0.315, 1);
    const box = rim.boundingBox!.clone().applyMatrix4(local);
    expect(Math.max(box.max.z, -box.min.z)).toBeLessThan(car.motor.width);
  }
});

test("ordinary mirrors, brake lamps and pitched bumpers fit the traffic collision box", () => {
  const lanes = streetLanes();
  const matrix = new T.Matrix4();
  const v = new T.Vector3();
  for (const motor of motors) {
    const lane = lanes.find((l) => l.motor === motor)!;
    const { car, check, batch } = picture(lane);
    const { track } = car;
    const grade = (s: number) =>
      (sample(track, s + motor.axle).y - sample(track, s - motor.axle).y) / (2 * motor.axle);
    let low = 0,
      high = 0;
    for (let i = 0; i < track.length; i += 0.5) {
      const slope = grade(i);
      if (slope < grade(low)) low = i;
      if (slope > grade(high)) high = i;
    }
    expect(Math.max(-grade(low), grade(high))).toBeGreaterThan(0.06);
    for (const s of [0, low, high]) {
      car.previous = car.s = s;
      car.pose = streetPose(track, s, motor);
      car.braking = true;
      check();
      const p = car.pose;
      for (const name of [motor.name, motor.name + " trim", "Street tyres", "Brake lamps"]) {
        const mesh = batch(name);
        const positions = mesh.geometry.getAttribute("position");
        let fore = 0,
          side = 0;
        expect(mesh.count).toBeGreaterThan(0);
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          for (let j = 0; j < positions.count; j++) {
            v.fromBufferAttribute(positions, j).applyMatrix4(matrix);
            const x = v.x - p.x,
              z = v.z - p.z;
            fore = Math.max(fore, Math.abs(x * p.dx + z * p.dz));
            side = Math.max(side, Math.abs(z * p.dx - x * p.dz));
          }
        }
        expect(fore, name + " fore").toBeLessThanOrEqual(p.half);
        expect(side, name + " side").toBeLessThanOrEqual(p.width);
      }
    }
  }
});

test("only the front wheels steer through both turns and then straighten on the through lane", () => {
  const { car, check, batch } = picture();
  const { track, motor } = car;
  const chassis = new T.Matrix4(),
    wheel = new T.Matrix4();
  const axle = new T.Vector3();
  // Counter-clockwise and clockwise bends on Siming South and Daxue Rd.
  for (const [s, sign] of [
    [673, -1],
    [1202.6, 1],
    [0, 0],
  ] as const) {
    car.previous = car.s = s;
    car.pose = streetPose(track, s, motor);
    check();
    batch(motor.name).getMatrixAt(0, chassis);
    chassis.invert();
    const wheels = batch("Street tyres");
    expect(wheels.count).toBe(4);
    let steering = 0;
    for (let i = 0; i < 4; i++) {
      wheels.getMatrixAt(i, wheel);
      wheel.premultiply(chassis);
      const center = new T.Vector3().setFromMatrixPosition(wheel);
      axle.set(0, 0, Math.sign(center.z)).transformDirection(wheel);
      if (center.x > 0 && sign) {
        expect(axle.x * sign).toBeGreaterThan(0.04);
        steering++;
      } else expect(Math.abs(axle.x)).toBeLessThan(0.001);
    }
    expect(steering).toBe(sign ? 2 : 0);
  }
});

test("street vehicles have shaped faces and keep the per-car triangle budget", () => {
  const { batch } = picture();
  for (const m of motors) {
    const body = batch(m.name).geometry;
    const pos = body.getAttribute("position");
    for (const sign of [-1, 1]) {
      let mid = 0,
        edge = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = sign * pos.getX(i),
          z = Math.abs(pos.getZ(i));
        if (z > m.width * 0.78) edge = Math.max(edge, x);
        if (z < m.width * 0.12) mid = Math.max(mid, x);
      }
      expect(mid).toBeCloseTo(m.half, 2);
      expect(mid - edge).toBeGreaterThan(0.068);
    }
    const triangles =
      (body.index!.count +
        batch(m.name + " trim").geometry.index!.count +
        4 * batch("Street tyres").geometry.index!.count) /
      3;
    expect(triangles).toBeLessThan(3200);
  }
});

test("traffic brakes before a waiting pedestrian, releases and culls at range", () => {
  const { fleet, car, check, batch } = picture();
  const ahead = sample(car.track, car.s + 30);
  const blocker = playerBody({ ...ahead, yaw: 0 }, ahead.y, false);
  const rear = batch("Brake lamps");
  let firstBrake = 0;
  for (let i = 0; i < 120; i++) {
    const before = car.speed;
    fleet.advance(0.1, [blocker]);
    check();
    if (!firstBrake && car.speed < before && car.speed > 1) {
      firstBrake = car.speed;
      expect(rear.count).toBe(2);
    }
  }
  expect(firstBrake).toBeGreaterThan(1);
  expect(car.speed).toBeLessThan(0.1);
  expect(rear.count).toBe(2);
  fleet.advance(4, []);
  check();
  expect(car.speed).toBeGreaterThan(1);
  expect(rear.count).toBe(0);
  expect(batch(car.motor.name).count).toBe(1);
  check(720);
  for (const name of [car.motor.name, car.motor.name + " trim", "Street tyres", "Brake lamps"]) {
    expect(batch(name).count).toBe(0);
    expect(batch(name).visible).toBe(false);
  }
});
