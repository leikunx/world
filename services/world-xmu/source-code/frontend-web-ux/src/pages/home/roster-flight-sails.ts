import * as T from "three";
import {
  coloredGeometry,
  group,
  mesh,
  metal,
  quad,
  ribbons,
  wireBatch,
  type FlightProp,
} from "./roster-flight-shapes";

const smooth = T.MathUtils.smoothstep;
const clamp = T.MathUtils.clamp;
const tau = 2 * Math.PI;

const ribs = 13;
const ribSegments = 3;
const rows = [0.29, 0.36, 0.48, 0.58, 0.67, 0.76, 0.86, 0.925, 0.949, 0.973, 1];
const pleats = (ribs - 1) * 5;

function fanSail() {
  const coordinates: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const silk = new T.Color(0x932d51);
  const red = new T.Color(0xc74956);
  const apricot = new T.Color(0xf3af8d);
  const gold = new T.Color(0xffcc87);
  const maroon = new T.Color(0x5e253f);
  const ink = new T.Color();
  for (const [row, r] of rows.entries()) {
    for (let j = 0; j <= pleats; j++) {
      const u = (j / pleats) * 2 - 1;
      const fold = 0.5 - 0.5 * Math.cos((Math.PI * 2 * j) / 5);
      coordinates.push(u, r, fold);
      ink
        .copy(silk)
        .lerp(red, smooth(r, 0.31, 0.77))
        .lerp(apricot, smooth(r, 0.77, 0.99) * 0.75);
      ink.multiplyScalar(0.81 + fold * 0.23);
      // Dye blossoms into the outer silk, leaving folded seams and the
      // old gold border distinct from the silk's bright highlights.
      for (const [center, radius] of [
        [-0.67, 0.61],
        [-0.38, 0.77],
        [0.02, 0.69],
        [0.55, 0.76],
        [0.71, 0.61],
      ]) {
        const dx = (u - center!) / 0.099;
        const dy = (r - radius!) / 0.099;
        const angle = Math.atan2(dy, dx);
        const flower = 1 - smooth(Math.hypot(dx, dy), 0.56 + 0.21 * Math.sin(angle * 5), 0.83);
        ink.lerp(apricot, flower * 0.8).lerp(gold, Math.max(0, 1 - 3 * Math.hypot(dx, dy)));
      }
      if (r > 0.94) ink.lerp(r > 0.98 ? maroon : gold, 0.78);
      colors.push(ink.r, ink.g, ink.b);
      if (row && j) {
        const a = (row - 1) * (pleats + 1) + j - 1;
        const b = row * (pleats + 1) + j - 1;
        quad(indices, a, a + 1, b + 1, b);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  const position = new T.BufferAttribute(new Float32Array(coordinates.length), 3);
  position.setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return { geometry, position, coordinates };
}

function petalGeometry() {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const samples = 8;
  for (let j = 0; j <= samples; j++) {
    const u = j / samples;
    const w = Math.max(0.018, Math.sin(Math.PI * u) ** 0.82 * (0.32 + u * 0.32));
    for (const v of [-1, 0, 1]) {
      const tip = v * v * u ** 4 * 0.09;
      positions.push(
        w * v + u * u * 0.19,
        u - tip,
        u * u * 0.26 + (1 - v * v) * 0.15 * Math.sin(Math.PI * u),
      );
      const light = 0.57 + u * 0.32 + (1 - Math.abs(v)) * 0.12;
      colors.push(light, Math.max(0.1, light - 0.05), Math.max(0.1, light - 0.04));
    }
    if (j) {
      quad(indices, (j - 1) * 3, j * 3, j * 3 + 1, (j - 1) * 3 + 1);
      quad(indices, (j - 1) * 3 + 1, j * 3 + 1, j * 3 + 2, (j - 1) * 3 + 2);
    }
  }
  return coloredGeometry(positions, colors, indices);
}

export function makeFan(parent: T.Group): FlightProp {
  const fan = group(parent, "Fox · folding silk sail");
  const { geometry, position, coordinates } = fanSail();
  const sailMaterial = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.76,
    emissive: 0x673330,
    emissiveIntensity: 0.28,
  });
  const sail = mesh(fan, "Phoenix blossom silk", geometry, sailMaterial);
  sail.frustumCulled = false;
  const ribsBatch = wireBatch(
    fan,
    "Bamboo fan ribs",
    ribSegments * ribs,
    metal(0xe1b47a, 0.64, 0.21),
  );
  const rosewood = metal(0x532637, 0.33, 0.23);
  const brass = metal(0xf2cd84, 0.33, 0.57);
  const grip = mesh(
    fan,
    "Lacquered fan handle",
    new T.CylinderGeometry(0.033, 0.024, 0.24, 10),
    rosewood,
  );
  grip.position.y = -0.035;
  for (const y of [-0.147, 0.067]) {
    const collar = mesh(fan, "Gold hinge sleeve", new T.TorusGeometry(0.034, 0.007, 5, 12), brass);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = y;
  }
  const pin = mesh(fan, "Carved flower rivet", new T.OctahedronGeometry(0.048), brass);
  pin.position.set(0, 0.093, 0.031);
  pin.scale.set(0.8, 0.8, 0.61);
  const knot = ribbons(fan, "Fox · fan knot", [0xe57e72, 0xffd48d], 10, 0.012);
  const tail = new T.InstancedMesh(
    petalGeometry(),
    new T.MeshStandardMaterial({
      vertexColors: true,
      emissive: 0x804237,
      emissiveIntensity: 0.22,
      roughness: 0.86,
      side: T.DoubleSide,
    }),
    62,
  );
  tail.name = "Fox · phoenix petal tail";
  tail.instanceMatrix.setUsage(T.DynamicDrawUsage);
  tail.frustumCulled = false;
  parent.add(tail);
  const colors = [0xff886b, 0xe45862, 0xffcf90, 0xbf434b, 0xffbc9c, 0xf28167, 0xf8ab69].map(
    (hex) => new T.Color(hex),
  );
  for (let i = 0; i < tail.count; i++) tail.setColorAt(i, colors[i % colors.length]!);
  const trail = ribbons(parent, "Fox · rose-gold air threads", [0xe57477, 0xf3b387], 21, 0.024);
  const node = new T.Object3D();
  const point = new T.Vector3();
  const last = new T.Vector3();
  const next = new T.Vector3();
  let angle = 0;
  let bow = 0;
  let flutter = 0;
  let span = 0;

  function surface(target: T.Vector3, u: number, r: number, pleat: number) {
    const scallop = Math.cos(ribs * Math.PI * (u + 1)) * 0.017 * r ** 4;
    const theta = angle * u;
    const radius = (r + scallop) * span;
    return target.set(
      Math.sin(theta) * radius,
      Math.cos(theta) * radius,
      (Math.cos(theta * 0.94) - 0.23) * bow * r +
        pleat * 0.026 * r +
        flutter * Math.sin(u * 8.7 + r * 12) * r ** 2,
    );
  }

  function plume(
    target: T.Vector3,
    u: number,
    time: number,
    speed: number,
    turn: number,
    boost: number,
    h: number,
  ) {
    target.set(
      Math.sin(u * 4.8 + time * 1.65) * (0.085 + 0.29 * u) + turn * 0.89 * u ** 2,
      h * 0.46 - 0.43 * Math.sin(Math.PI * u) + u ** 2 * (0.63 + 0.17 * Math.sin(time * 2.4)),
      0.2 + u * (1.6 + speed * 3.25 + boost * 0.95),
    );
  }

  return ({ open, launch, landing, descent, turn, speed, boost, time, anchors }) => {
    const unfurl = smooth(open, 0.035, 0.9);
    angle = 0.067 + 1.26 * unfurl;
    span = 0.41 + 0.72 * unfurl;
    bow = 0.36 * unfurl + 0.04 * speed;
    flutter = 0.026 * unfurl * Math.sin(time * 5.5);
    fan.visible = open > 0.015 || launch < 0.3;
    fan.position.copy(anchors.rightHand);
    fan.rotation.set(
      0.18 - 0.42 * speed + 0.13 * descent + 1.22 * landing,
      -0.22 + 0.64 * turn + 0.12 * Math.sin(time * 3.3),
      -0.44 - 0.24 * boost + 0.18 * Math.sin(time * 2.9) * unfurl - 0.61 * (1 - unfurl),
      "YXZ",
    );
    sail.visible = angle > 0.1;
    if (sail.visible) {
      for (let index = 0; index < position.count; index++) {
        const i = 3 * index;
        surface(point, coordinates[i]!, coordinates[i + 1]!, coordinates[i + 2]!);
        position.setXYZ(index, point.x, point.y, point.z);
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    }
    ribsBatch.begin();
    for (let rib = 0; rib < ribs; rib++) {
      const u = (rib / (ribs - 1)) * 2 - 1;
      last.set(0, 0.015, 0);
      for (let k = 1; k <= ribSegments; k++) {
        surface(next, u, k / ribSegments, 0);
        ribsBatch.segment(last, next, rib === 0 || rib === ribs - 1 ? 0.012 : 0.0075);
        last.copy(next);
      }
    }
    ribsBatch.end();
    knot.update(0.87, 0.75 + 0.25 * unfurl, (point, path, u) => {
      point.set(
        path * 0.016 + Math.sin(time * 7 - u * 7) * u * 0.055,
        -0.15 - u * (0.26 - 0.1 * speed),
        u * (0.085 + 0.23 * speed),
      );
    });
    const flourish = smooth(open, 0.01, 0.58) * (1 - 0.45 * landing);
    tail.visible = flourish > 0.02;
    if (tail.visible) {
      for (let i = 0; i < tail.count; i++) {
        const p = i * 2.399963;
        const u = (time * (0.41 + 0.18 * speed) + i * 0.381963) % 1;
        plume(node.position, u, time, speed, turn, boost, anchors.height);
        const diameter = Math.sin(Math.PI * u) ** 0.79 * (0.21 + 0.21 * u);
        const wisps = i % 10 === 0 ? 1.65 : 1;
        node.position.x += Math.cos(p + time) * diameter * wisps;
        node.position.y += Math.sin(p + time) * diameter * wisps;
        node.position.z += 0.08 * Math.sin(p + u);
        const size = flourish * (0.06 + (0.043 * (i % 5)) / 4) * Math.sin(Math.PI * u) ** 0.66;
        node.scale.set(size, size * 1.17, size);
        node.rotation.set(p + time * 1.2, p * 0.45 + time * 1.6, p * 1.7 - time * 0.4);
        node.updateMatrix();
        tail.setMatrixAt(i, node.matrix);
      }
      tail.instanceMatrix.needsUpdate = true;
    }
    trail.update(flourish * (0.29 + 0.24 * boost), 0.82 + 0.36 * speed, (point, path, u) => {
      plume(point, u, time, speed, turn, boost, anchors.height);
      const phase = time * 5.6 + u * 10.7 + path * Math.PI;
      point.x += 0.13 * Math.cos(phase) * Math.sin(Math.PI * u);
      point.y += 0.17 * Math.sin(phase) * Math.sin(Math.PI * u);
    });
  };
}

function featherGeometry() {
  const position: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const cuts = [-1, -0.67, -0.28, -0.065, 0, 0.07, 0.34, 0.72, 1];
  const levels = 14;
  for (let i = 0; i <= levels; i++) {
    const u = i / levels;
    const vane = Math.max(0.004, Math.sin(Math.PI * u ** 0.74) ** 0.75);
    const rachis = 0.13 * u * u;
    for (const [j, v] of cuts.entries()) {
      const outside = Math.abs(v);
      // Offset the outer barbs along the feather to accent each vane.
      const notch = i % 3 === 1 && i > 3 ? 0.089 * outside ** 5 : 0;
      const width = (v < 0 ? 0.5 : 0.39) * vane;
      position.push(
        rachis + v * width * (1 - notch),
        u - 0.045 * outside * vane,
        Math.sin(Math.PI * u) * (0.019 + (1 - outside ** 1.4) * 0.068) - u ** 3 * 0.078,
      );
      const shaft = j === 4 ? 0.34 * (1 - u) : 0;
      const light = clamp(
        0.49 + 0.22 * (1 - outside) + 0.085 * (i % 2) + 0.19 * vane + shaft,
        0,
        1,
      );
      colors.push(light * 0.95, light * 0.94, light);
      if (i && j) {
        const a = (i - 1) * cuts.length + j - 1;
        const b = i * cuts.length + j - 1;
        quad(indices, a, a + 1, b + 1, b);
      }
    }
  }
  return coloredGeometry(position, colors, indices);
}

function wingFeathers(
  parent: T.Group,
  side: number,
  geometry: T.BufferGeometry,
  material: T.Material,
  stage: "arm" | "tip",
) {
  const count = stage === "arm" ? 24 : 19;
  const feathers = new T.InstancedMesh(geometry, material, count);
  feathers.name =
    stage === "arm" ? "Wing · covert and secondary feathers" : "Wing · long primary feathers";
  parent.add(feathers);
  const from = new T.Vector3();
  const to = new T.Vector3();
  const y = new T.Vector3();
  const x = new T.Vector3();
  const z = new T.Vector3();
  const up = new T.Vector3(0, 1, 0);
  const matrix = new T.Matrix4();
  const scale = new T.Vector3();
  const shade = new T.Color();
  const ash = new T.Color(0x615773);
  const obsidian = new T.Color(0x211d32);
  const slate = new T.Color(0x41435c);
  let index = 0;
  function plume(
    at: [number, number, number],
    tip: [number, number, number],
    width: number,
    tone: number,
  ) {
    from.set(side * at[0], at[1], at[2]);
    to.set(side * tip[0], tip[1], tip[2]);
    y.subVectors(to, from);
    const length = y.length();
    y.divideScalar(length);
    x.crossVectors(y, up).normalize();
    z.crossVectors(x, y);
    matrix
      .makeBasis(x, y, z)
      .scale(scale.set(width, length, width))
      .setPosition(from);
    feathers.setMatrixAt(index, matrix);
    shade.copy(tone > 0.55 ? ash : obsidian).lerp(slate, 0.34 + tone * 0.5);
    feathers.setColorAt(index++, shade);
  }

  if (stage === "arm") {
    for (let j = 0; j < 9; j++) {
      const u = j / 8;
      plume(
        [0.035 + 0.73 * u, 0.03 + 0.09 * u, 0.015 + u * 0.17],
        [0.1 + 0.98 * u, -0.22 + 0.25 * u, 0.41 + u * 0.35],
        0.181 + 0.079 * Math.sin(Math.PI * u),
        (j % 3) * 0.3,
      );
    }
    for (let j = 0; j < 8; j++) {
      const u = j / 7;
      plume(
        [0.006 + 0.72 * u, 0.06 + 0.075 * u, -0.038 + u * 0.133],
        [0.105 + 0.89 * u, -0.042 + u * 0.1, 0.267 + u * 0.3],
        0.205,
        0.48 + (j % 3) * 0.16,
      );
    }
    for (let j = 0; j < 7; j++) {
      const u = j / 6;
      plume(
        [0.002 + 0.74 * u, 0.075 + u * 0.085, -0.103 + u * 0.166],
        [0.11 + 0.85 * u, 0.013 + u * 0.12, 0.172 + u * 0.19],
        0.164,
        0.57 + (j % 2) * 0.22,
      );
    }
  } else {
    for (let j = 0; j < 11; j++) {
      const u = j / 10;
      plume(
        [0.03 + 0.62 * u, 0.005 + u * 0.162, 0.059 + 0.28 * u],
        [0.22 + 1.23 * u, -0.116 + u * u * 0.53, 0.78 + Math.sin(Math.PI * u) * 0.26 - 0.28 * u],
        0.184 + 0.125 * Math.sin(Math.PI * u),
        0.24 + (j % 4) * 0.2,
      );
    }
    for (let j = 0; j < 8; j++) {
      const u = j / 7;
      plume(
        [0.032 + 0.69 * u, 0.05 + 0.224 * u, -0.005 + 0.27 * u],
        [0.226 + 0.79 * u, 0.011 + u * 0.25, 0.477 + 0.14 * Math.sin(Math.PI * u) - 0.19 * u],
        0.16 + 0.09 * Math.sin(Math.PI * u),
        0.43 + (j % 4) * 0.13,
      );
    }
  }
  feathers.computeBoundingSphere();
}

export function makeWings(parent: T.Group): FlightProp {
  const harness = group(parent, "Night · shoulder mantle");
  const geometry = featherGeometry();
  const ink = new T.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    side: T.DoubleSide,
    roughness: 0.46,
    metalness: 0.16,
    clearcoat: 0.49,
    clearcoatRoughness: 0.48,
    emissive: 0x2a2844,
    emissiveIntensity: 0.33,
  });
  const wings = [-1, 1].map((side) => {
    const humerus = group(harness, side === -1 ? "Night · left wing" : "Night · right wing");
    humerus.position.set(0.114 * side, 0, 0.008);
    wingFeathers(humerus, side, geometry, ink, "arm");
    const outer = group(humerus, "Wing · articulated outer fan");
    outer.position.set(0.765 * side, 0.09, 0.11);
    wingFeathers(outer, side, geometry, ink, "tip");
    return { side, humerus, outer, stream: new T.Vector3() };
  });
  const eddies = ribbons(parent, "Night · twilight eddies", [0xa0a7ce, 0x8279bd], 17, 0.027);
  const backwards = new T.Vector3(0, -0.044, 0.152);
  const shoulderShift = new T.Vector3();
  const tip = new T.Vector3();
  return ({ open, launch, landing, descent, turn, speed, boost, time, anchors }) => {
    const spread = smooth(open, 0.025, 0.83);
    harness.position
      .copy(anchors.back)
      .add(shoulderShift.copy(backwards).applyQuaternion(anchors.backRotation));
    harness.quaternion.copy(anchors.backRotation);
    harness.scale.setScalar(0.24 + 0.76 * spread);
    // Take one full stroke, then trim the inside wing as the rider turns.
    const hit = smooth(launch, 0.06, 0.76);
    const stroke = Math.sin(hit * tau) * Math.sin(Math.PI * hit) * 0.59;
    const gust = Math.sin(time * 2.6) * (0.047 + 0.037 * speed);
    harness.updateMatrix();
    for (const wing of wings) {
      const { side, humerus, outer, stream } = wing;
      const inside = Math.max(0, side * turn);
      const outside = Math.max(0, -side * turn);
      humerus.rotation.set(
        0.1 * descent - 0.12 * speed,
        side * (-0.96 * (1 - spread) - inside * 0.36 + outside * 0.13),
        side * (-1.48 * (1 - spread) + spread * (stroke + gust + outside * 0.18 - inside * 0.19)),
        "YXZ",
      );
      outer.rotation.set(
        -0.12 * descent + 0.11 * Math.sin(time * 3.15) * spread,
        side * (-0.55 * (1 - spread) - inside * 0.47),
        side * (0.21 * spread + gust * 0.72 + stroke * 0.49 - 0.37 * landing),
        "YXZ",
      );
      humerus.updateMatrix();
      outer.updateMatrix();
      stream.copy(
        tip
          .set(side * 1.35, 0.32, 0.49)
          .applyMatrix4(outer.matrix)
          .applyMatrix4(humerus.matrix)
          .applyMatrix4(harness.matrix),
      );
    }
    eddies.update(
      spread * (0.26 * speed + 0.18 * boost) * (1 - landing),
      0.56 + 0.39 * boost,
      (point, path, u) => {
        point.copy(wings[path]!.stream);
        point.x += (path ? -1 : 1) * (0.14 * u + 0.22 * u * u) + turn * 0.78 * u * u;
        point.y += 0.065 * Math.sin(time * 5.3 - u * 10 + path * 2) * u - 0.12 * u;
        point.z += (1.3 + 3.9 * speed + 0.85 * boost) * u;
      },
    );
  };
}
