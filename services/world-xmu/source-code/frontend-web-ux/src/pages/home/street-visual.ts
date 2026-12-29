import * as T from "three";
import { Surface, type Point3, ink, steel, rubber, mix, sides } from "./garage-panels";
import { terrainHeight } from "./relief";
import { fillsStill } from "./still-framing";
import { coachGap } from "./transit-camera";
import { sample } from "./transit-path";
import type { Fleet } from "./transit-fleet";
import { motors, streetPose, type Motor } from "./street-traffic";

// A street car points along +X like a coach. White surfaces receive the
// per-instance paint. Windows, lighting, bumpers and tyres keep their colour.
const tyreRadius = 0.315;
function shell(m: Motor) {
  const paint = new Surface(),
    trim = new Surface();
  const { half: l, width: w, height: h, axle } = m;
  const van = m.name === "van",
    sedan = m.name === "sedan",
    wagon = m.name === "wagon";
  const belt = van ? 0.994 : wagon ? 0.92 : 0.87,
    nose = van ? 0.878 : 0.683,
    tail = sedan ? 0.816 : belt + 0.024;
  const start = van ? 0.879 : 0.601,
    end = sedan ? -0.78 : van ? -1.896 : wagon ? -1.686 : -1.294;
  const screen = van ? 1.568 : 1.244,
    back = sedan ? -1.576 : -l + 0.224;
  const flank = (x: number) => w * (1 - 0.127 * (Math.abs(x) / l) ** 8);
  const crest = (x: number) =>
    belt - (belt - nose) * Math.max(0, x / l) ** 3 + (tail - belt) * Math.max(0, -x / l) ** 3;
  const cut = (x: number) => {
    const delta = Math.abs(Math.abs(x) - axle);
    return delta > 0.35 ? 0.168 : tyreRadius + Math.sqrt(Math.max(0, 0.35 ** 2 - delta ** 2));
  };
  const xs = [-l, -l + 0.255, 0, l - 0.255, l];
  for (const side of sides) {
    for (const dx of [-0.358, -0.35, -0.296, -0.17, 0, 0.17, 0.296, 0.35, 0.358])
      xs.push(side * axle + dx);
  }
  xs.sort((a, b) => a - b);
  // Carry each end station around the bumper, including the lamps.
  // The roof, bonnet, arch return and sides meet the same outer contour.
  const outer = flank(l) * 0.952;
  const depth = (t: number, v: number) => l - 0.138 * t ** 4 - 0.031 * (2 * v - 1) ** 4;
  const endX = (x: number, t: number, v: number) =>
    Math.abs(x) === l ? Math.sign(x) * depth(t, v) : x;
  paint.grid(0xffffff, xs.length - 1, 8, (_, v, i) => {
    const x = xs[i]!;
    return [
      endX(x, 2 * v - 1, 1),
      crest(x) + 0.021 * Math.sin(v * Math.PI),
      flank(x) * (2 * v - 1) * 0.952,
    ];
  });
  for (const side of sides) {
    paint.grid(0xffffff, xs.length - 1, 4, (_, v, i) => {
      const x = xs[i]!;
      return [
        endX(x, side, v),
        mix(cut(x), crest(x), v),
        side * flank(x) * (0.952 + 0.05 * Math.sin(v * Math.PI) * (1 - (x / l) ** 8)),
      ];
    });
    paint.grid(0xffffff, 8, 4, (u, v) => [
      side * depth(2 * u - 1, v),
      mix(0.168, crest(side * l) + 0.021 * Math.sin(u * Math.PI), v),
      (u * 2 - 1) * outer,
    ]);
    trim.grid(ink, xs.length - 1, 1, (_, v, i) => {
      const x = xs[i]!;
      return [endX(x, side, 0), cut(x), side * flank(x) * (0.952 - 0.5 * v)];
    });
    trim.beam(
      rubber,
      [-axle + 0.354, 0.19, side * w * 0.93],
      [axle - 0.354, 0.19, side * w * 0.93],
      0.06,
      0.071,
    );
    const lamp = crest(side * l) - 0.157;
    function insert(
      color: number,
      start: number,
      end: number,
      y: number,
      height: number,
      lift = 0,
      offset = 0.012,
    ) {
      trim.grid(color, 8, 1, (u, v) => {
        const t = mix(start, end, u);
        const h = y + (v - 0.5) * height + lift * u;
        const k = (h - 0.168) / (crest(side * l) - 0.168);
        return [side * (depth(t, k) + offset), h, t * outer];
      });
    }
    for (const edge of sides) {
      insert(ink, edge * 0.481, edge * 0.973, lamp, 0.139, 0.026, 0.005);
      insert(
        side > 0 ? 0xfff4d7 : 0xb51d20,
        edge * 0.515,
        edge * 0.948,
        lamp + 0.006,
        0.094,
        0.026,
      );
      insert(
        side > 0 ? 0xffaf4c : 0xe3b9ac,
        edge * 0.873,
        edge * 0.95,
        lamp - 0.037,
        0.038,
        0.01,
        0.018,
      );
    }
    insert(ink, -0.86, 0.86, 0.286, 0.119);
    insert(steel, -0.81, 0.81, 0.217, 0.019);
    if (side > 0) insert(rubber, -0.462, 0.462, nose - 0.153, 0.13);
    trim.beam(
      0x3865a2,
      [side * (l + 0.022), 0.425, -0.188],
      [side * (l + 0.022), 0.425, 0.188],
      0.02,
      0.112,
    );
    trim.beam(
      rubber,
      [screen - 0.214, belt + 0.056, 0.857 * w * side],
      [screen - 0.264, belt + 0.113, 1.095 * w * side],
      0.117,
      0.081,
    );
  }
  // A sloped screen, roof pillars and separate side glass keep the four
  // silhouettes recognisable without a full player-car assembly.
  const top = (x: number, side: number): Point3 => [x, h - 0.034, 0.781 * w * side];
  const sill = (x: number, side: number): Point3 => [x, crest(x), 0.916 * flank(x) * side];
  const windowColor = 0x263e52;
  for (const sign of sides) {
    const a = sign > 0 ? start : end,
      b = sign > 0 ? screen : back;
    trim.quad(windowColor, sill(b, -1), sill(b, 1), top(a, 1), top(a, -1));
    trim.quad(windowColor, sill(back, sign), sill(screen, sign), top(start, sign), top(end, sign));
    paint.beam(0xffffff, sill(back, sign), top(end, sign), sedan ? 0.126 : 0.106, 0.076);
    paint.beam(0xffffff, sill(screen, sign), top(start, sign), 0.06, 0.068);
    const post = van ? 0.204 : -0.095;
    trim.beam(ink, sill(post, sign), top(post, sign), 0.068, 0.067);
    if (van || wagon) trim.beam(rubber, sill(-1.084, sign), top(-1.084, sign), 0.071, 0.072);
    trim.beam(ink, [-0.102, 0.243, w * sign], [post, belt - 0.072, w * sign], 0.009, 0.013);
    for (const p of [-0.897, 0.112])
      trim.beam(
        steel,
        [p, belt - 0.134, w * sign],
        [p + 0.142, belt - 0.134, w * sign],
        0.023,
        0.026,
      );
    if (wagon)
      trim.beam(
        rubber,
        [end + 0.098, h + 0.025, w * 0.669 * sign],
        [start - 0.126, h + 0.025, w * 0.669 * sign],
        0.045,
        0.044,
      );
  }
  paint.grid(0xffffff, 3, 6, (u, v) => [
    mix(end, start, u),
    h - 0.034 + 0.034 * Math.sin(v * Math.PI),
    w * 0.781 * (2 * v - 1),
  ]);
  trim.quad(
    ink,
    [-l + 0.171, 0.172, -w * 0.6],
    [l - 0.171, 0.172, -w * 0.6],
    [l - 0.171, 0.172, w * 0.6],
    [-l + 0.171, 0.172, w * 0.6],
  );
  return {
    paint: paint.geometry(),
    trim: trim.geometry(),
    brakeDepth: depth(0.718, 0.797),
    brakes: tail - 0.142,
  };
}

function tyre() {
  const s = new Surface();
  for (const [color, a, b, c, d] of [
    [0x191d23, -0.103, 1, 0.082, 1],
    [0x191d23, 0.082, 1, 0.104, 0.85],
    [rubber, 0.104, 0.85, 0.104, 0.68],
    [steel, 0.104, 0.68, 0.105, 0.615],
    [rubber, 0.105, 0.615, 0.043, 0.584],
    [0x56606e, 0.043, 0.584, 0.043, 0.001],
    [steel, 0.102, 0.164, 0.105, 0.001],
    [ink, -0.103, 1, -0.103, 0.001],
  ] as const) {
    s.grid(color, 16, 1, (u, v) => [
      Math.cos(u * 2 * Math.PI) * mix(b, d, v),
      Math.sin(u * 2 * Math.PI) * mix(b, d, v),
      mix(a, c, v),
    ]);
  }
  for (let i = 0; i < 5; i++) {
    const angle = (i * 2 * Math.PI) / 5;
    // XY is in tyre radii but Z is in metres. Keep the spokes inset
    // between the disc and lip instead of scaling a square beam in Z.
    s.grid(steel, 2, 1, (u, v) => {
      const a = angle + (u - 0.5) * mix(0.72, 0.222, v);
      const r = mix(0.114, 0.639, v);
      return [r * Math.cos(a), r * Math.sin(a), 0.09 + 0.011 * Math.sin(u * Math.PI)];
    });
  }
  return s.geometry();
}

export function streetVisuals(parent: T.Group, fleet: Fleet, high: boolean) {
  const root = new T.Group();
  root.name = "道路车辆";
  parent.add(root);
  const batches: T.InstancedMesh[] = [];
  const finish = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 36,
    specular: 0x454852,
  });
  const details = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  function batch(name: string, g: T.BufferGeometry, mat: T.Material, capacity: number) {
    const mesh = new T.InstancedMesh(g, mat, capacity);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.receiveShadow = true;
    root.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  const paints = motors.map((m) => {
    const parts = shell(m);
    const count = fleet.cars.filter((c) => c.motor === m).length;
    const body = batch(m.name, parts.paint, finish, count);
    body.castShadow = high;
    return {
      m,
      body,
      trim: batch(m.name + " trim", parts.trim, details, count),
      brakes: parts.brakes,
      brakeDepth: parts.brakeDepth,
    };
  });
  const wheels = batch("Street tyres", tyre(), details, fleet.cars.length * 4);
  const stop = batch(
    "Brake lamps",
    new T.BoxGeometry(0.012, 0.066, 0.25),
    new T.MeshBasicMaterial({ color: 0xff4132, toneMapped: false }),
    fleet.cars.length * 2,
  );
  const rootPose = new T.Object3D(),
    part = new T.Object3D(),
    shade = new T.Color();
  const range = high ? 650 : 365;
  return (camera: T.Camera, photograph: boolean) => {
    for (const mesh of batches) mesh.count = 0;
    const eye = camera.position;
    for (const car of fleet.cars) {
      if (car.away) continue;
      const dist = (car.pose.x - eye.x) ** 2 + (car.pose.z - eye.z) ** 2;
      if (dist > range * range) continue;
      if (photograph && dist < 49 && coachGap(car, eye.x, eye.y, eye.z, 0.312, true) < 0) continue;
      const { motor: m, track } = car;
      const s = mix(car.previous, car.s, fleet.fraction);
      const a = sample(track, s + m.axle),
        b = sample(track, s - m.axle);
      const pose = streetPose(track, s, m, a, b);
      if (
        photograph &&
        fillsStill(
          camera,
          pose.x,
          pose.y + m.height / 2,
          pose.z,
          m.height,
          m.half,
          m.width,
          pose.dx,
          pose.dz,
        )
      )
        continue;
      // The signed change of heading across two wheelbase-length chords
      // remains continuous between polyline vertices. At a clipped lane
      // end a zero-length chord must not turn the wheels to full lock.
      const front = sample(track, s + 2 * m.axle),
        rear = sample(track, s - 2 * m.axle);
      const ax = front.x - pose.x,
        az = front.z - pose.z,
        bx = pose.x - rear.x,
        bz = pose.z - rear.z;
      const steer = T.MathUtils.clamp(
        Math.atan2(ax * bz - az * bx, Math.max(0.02, ax * bx + az * bz)),
        -0.38,
        0.38,
      );
      const pitch = Math.atan2(a.y - b.y, 2 * m.axle);
      rootPose.position.set(pose.x, pose.y, pose.z);
      rootPose.rotation.set(0, -Math.atan2(pose.dz, pose.dx), pitch, "YXZ");
      rootPose.updateMatrix();
      const row = paints.find((item) => item.m === m)!;
      row.body.setColorAt(row.body.count, shade.setHex(car.color));
      row.body.setMatrixAt(row.body.count++, rootPose.matrix);
      row.trim.setMatrixAt(row.trim.count++, rootPose.matrix);
      for (const sign of sides) {
        if (car.braking || car.speed < 0.24) {
          part.position.set(-row.brakeDepth - 0.021, row.brakes, sign * m.width * 0.597);
          part.rotation.set(0, sign * 0.268, 0);
          part.scale.setScalar(1);
          part.updateMatrix();
          stop.setMatrixAt(stop.count++, part.matrix.premultiply(rootPose.matrix));
        }
        for (const axle of sides) {
          const x = axle * m.axle,
            z = sign * (m.width - 0.107);
          let y = tyreRadius;
          if (dist < 160 ** 2 && !a.raised && !b.raised) {
            const pavement =
              terrainHeight(
                pose.x + x * pose.dx - z * pose.dz,
                pose.z + x * pose.dz + z * pose.dx,
              ) + 0.006;
            y += T.MathUtils.clamp(pavement - (pose.y + x * Math.sin(pitch)), -0.115, 0.115);
          }
          part.position.set(x, y, z);
          const yaw = (sign < 0 ? Math.PI : 0) + (axle > 0 ? steer : 0);
          part.rotation.set(0, yaw, (-s * sign) / tyreRadius, "YXZ");
          part.scale.set(tyreRadius, tyreRadius, 1);
          part.updateMatrix();
          wheels.setMatrixAt(wheels.count++, part.matrix.premultiply(rootPose.matrix));
        }
      }
    }
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
