import * as T from "three";
import {
  coloredGeometry,
  group,
  luminous,
  mesh,
  metal,
  quad,
  ribbons,
  sweep,
  type FlightProp,
} from "./roster-flight-shapes";

const halfTurn = Math.PI / 2;
const mix = T.MathUtils.lerp;
const smooth = T.MathUtils.smoothstep;
const clamp = T.MathUtils.clamp;

const swordSections = [
  [0.45, 0.106],
  [0.33, 0.162],
  [0.015, 0.204],
  [-0.38, 0.191],
  [-0.82, 0.151],
  [-1.17, 0.088],
  [-1.42, 0.001],
] as const;

function swordBlade() {
  const position: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  // Independent bevels keep the spine crisp while the sides taper into the tip.
  const edge = new T.Color(0xc3fcff);
  const spine = new T.Color(0x3d8da0);
  const color = new T.Color();
  for (let face = 0; face < 4; face++) {
    const start = position.length / 3;
    for (const [row, [z, width]] of swordSections.entries()) {
      const profile = [
        [-width, -0.028],
        [0, -0.065],
        [width, -0.028],
        [0, 0.006],
      ];
      for (const corner of [face, (face + 1) % 4]) {
        const [x, y] = profile[corner]!;
        position.push(x!, y! * mix(1, 0.38, row / (swordSections.length - 1)), z);
        color.copy(corner % 2 ? spine : edge);
        if (corner === 3) color.lerp(edge, 0.86);
        colors.push(color.r, color.g, color.b);
      }
      if (row) {
        const i = start + row * 2;
        quad(indices, i - 2, i, i + 1, i - 1);
      }
    }
  }
  return coloredGeometry(position, colors, indices);
}

export function makeSword(parent: T.Group): FlightProp {
  const sword = group(parent, "Sword · jade and steel");
  mesh(
    sword,
    "Steel · four bevels",
    swordBlade(),
    new T.MeshPhysicalMaterial({
      vertexColors: true,
      emissive: 0x16323b,
      emissiveIntensity: 0.37,
      metalness: 0.66,
      roughness: 0.26,
      clearcoat: 0.52,
    }),
  );
  const silver = metal(0x92bfc0);
  const bronze = metal(0xc5a870, 0.3);
  const leather = metal(0x233947, 0.51, 0.17);
  const jade = metal(0x81d6cc, 0.21, 0.4);
  const breath = luminous(0xb4fbff, 0.83);
  for (const side of [-1, 1]) {
    mesh(
      sword,
      "Lit blade edge",
      sweep(
        swordSections.map(([z, w]) => [w * side, -0.024, z]),
        0.008,
        5,
        25,
      ),
      breath,
    );
    mesh(
      sword,
      "Curled bronze quillon",
      sweep(
        [
          [0, -0.019, 0.455],
          [side * 0.147, -0.008, 0.423],
          [side * 0.237, 0.002, 0.371],
          [side * 0.264, 0.01, 0.42],
          [side * 0.225, 0.014, 0.455],
        ],
        0.027,
        7,
        16,
      ),
      bronze,
    );
    mesh(
      sword,
      "Engraved blade fuller",
      sweep(
        [
          [side * 0.031, 0.002, 0.394],
          [side * 0.047, 0.001, 0.11],
          [side * 0.042, -0.001, -0.27],
          [side * 0.026, -0.005, -0.7],
          [side * 0.004, -0.011, -1.17],
        ],
        0.0038,
        4,
        19,
      ),
      jade,
    );
  }
  const guard = mesh(sword, "Jade blade collar", new T.OctahedronGeometry(0.11), jade);
  guard.position.set(0, -0.012, 0.45);
  guard.scale.set(0.8, 0.36, 0.68);
  const grip = mesh(
    sword,
    "Wrapped sword grip",
    new T.CylinderGeometry(0.032, 0.036, 0.34, 10),
    leather,
  );
  grip.rotation.x = halfTurn;
  grip.position.set(0, -0.012, 0.657);
  const spiral: [number, number, number][] = [];
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const angle = t * Math.PI * 14;
    spiral.push([Math.sin(angle) * 0.035, Math.cos(angle) * 0.035 - 0.012, 0.49 + t * 0.35]);
  }
  mesh(sword, "Cross-woven silver braid", sweep(spiral, 0.0055, 4, 56), silver);
  const pommel = mesh(
    sword,
    "Open bronze pommel",
    new T.TorusGeometry(0.044, 0.011, 5, 16),
    bronze,
  );
  pommel.rotation.y = halfTurn;
  pommel.position.set(0, -0.017, 0.875);
  const jewel = mesh(sword, "Jade tassel bead", new T.OctahedronGeometry(0.047), jade);
  jewel.scale.set(0.65, 1.13, 0.65);
  const tassel = ribbons(sword, "Silk tassel", [0x95ded4, 0xf3e0aa, 0x426b69], 13, 0.012);
  const wake = ribbons(
    parent,
    "Sword · silk windlines",
    [0xc8fbff, 0x4ecbe3, 0xeefdfa, 0x7df5ed],
    19,
    0.031,
  );
  const pocket = new T.Vector3();
  const wakeStart = new T.Vector3();
  const glint = mesh(sword, "Moving blade reflection", new T.OctahedronGeometry(0.05), breath);
  glint.scale.set(0.36, 0.37, 2.4);

  return ({ open, airborne, launch, landing, descent, turn, speed, boost, time, anchors }) => {
    const deploy = smooth(launch, 0, 0.5);
    const stow = smooth(landing, 0, 0.83);
    pocket.copy(anchors.head);
    pocket.x += 0.128;
    pocket.y += 0.115;
    pocket.z += 0.025;
    if (airborne) {
      sword.position.lerpVectors(pocket, anchors.deck, deploy);
      sword.position.x += 0.6 * Math.sin(deploy * Math.PI);
      sword.position.z += 0.24 * Math.sin(deploy * Math.PI);
    } else {
      sword.position.lerpVectors(anchors.deck, pocket, stow);
      sword.position.x += 0.51 * Math.sin(stow * Math.PI);
      sword.position.y += 0.035;
    }
    sword.position.y -= 0.18 * descent * deploy * (1 - stow);
    const stance = clamp(Math.atan2(anchors.stance.x, Math.abs(anchors.stance.z)), -0.85, 0.85);
    sword.rotation.set(
      -0.12 * descent + 0.115 * boost - 1.5 * (airborne ? 1 - deploy : stow),
      stance * 0.68 - turn * 0.33 + 0.46 * Math.sin(Math.PI * (airborne ? deploy : stow)),
      -turn * 0.16,
      "YXZ",
    );
    sword.scale.setScalar(0.09 + 0.91 * (airborne ? deploy : 1 - stow));
    sword.visible = airborne || stow < 0.995;
    breath.opacity = 0.66 + 0.24 * boost;
    const shine = (time * (0.59 + speed * 0.1)) % 1;
    glint.position.set(-0.145 * Math.sin(Math.PI * shine), -0.01, 0.18 - shine * 1.56);
    glint.scale.set(0.17 + 0.53 * Math.sin(Math.PI * shine), 0.37, 2.4);
    const length = 0.245 + speed * 0.39;
    jewel.position.set(0.025 + 0.025 * Math.sin(time * 5.5), -0.086, 0.925 + speed * 0.075);
    tassel.update(0.91, 1, (point, path, u) => {
      point.set(
        path * 0.014 + (0.05 * Math.sin(time * 7 - u * 5 + path * 0.35) + turn * 0.18) * u,
        -0.038 - u * (0.26 - 0.19 * speed) - 0.021 * Math.sin(time * 6 - u * 4) * u,
        0.9 + length * u,
      );
    });
    sword.updateMatrix();
    wakeStart.set(0, -0.045, 0.67).applyMatrix4(sword.matrix);
    const wakeLength = 0.78 + speed * 5.8 + boost * 2.1;
    wake.update(
      open * (0.19 + speed * 0.56 + boost * 0.24),
      0.63 + 0.5 * speed,
      (point, path, u) => {
        const phase = time * 6.3 - u * 9.5 + path * 1.6;
        point.set(
          wakeStart.x + (path - 1.5) * 0.053 + (turn * 0.83 + Math.cos(phase) * 0.11) * (u * u),
          wakeStart.y + Math.sin(phase) * 0.08 * u - (0.1 + speed * 0.12) * u,
          wakeStart.z + u * wakeLength,
        );
      },
    );
  };
}

const boardStations = [
  [-1.06, 0.001, 0.108],
  [-0.94, 0.145, 0.077],
  [-0.74, 0.241, 0.031],
  [-0.46, 0.279, 0.008],
  [-0.06, 0.286, 0.0],
  [0.34, 0.251, 0.0],
  [0.63, 0.192, 0.015],
  [0.79, 0.154, 0.034],
] as const;

function tideDeck() {
  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const slices = 12;
  const pale = new T.Color(0xb1eee2);
  const deep = new T.Color(0x137a9b);
  const edge = new T.Color(0xd3fff1);
  const tint = new T.Color();
  for (const [row, [z, width, rocker]] of boardStations.entries()) {
    for (let j = 0; j < slices; j++) {
      const angle = (j * 2 * Math.PI) / slices;
      const x = Math.sin(angle);
      const y = Math.cos(angle);
      const notch = row === boardStations.length - 1 ? (1 - Math.abs(x)) ** 2 * 0.055 : 0;
      positions.push(x * width, rocker + y * 0.035 - 0.034, z - notch);
      tint
        .copy(deep)
        .lerp(pale, (y + 1) / 2)
        .lerp(edge, Math.abs(x) ** 8 * 0.69);
      colors.push(tint.r, tint.g, tint.b);
      if (row) {
        const a = (row - 1) * slices;
        const b = row * slices;
        const next = (j + 1) % slices;
        quad(index, a + j, b + j, b + next, a + next);
      }
    }
  }
  const last = (boardStations.length - 1) * slices;
  for (let j = 1; j < slices - 1; j++) {
    index.push(0, j, j + 1, last, last + j + 1, last + j);
  }
  return coloredGeometry(positions, colors, index);
}

export function makeTide(parent: T.Group): FlightProp {
  const board = group(parent, "Sea · transparent board");
  const glass = new T.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.61,
    depthWrite: false,
    clearcoat: 0.67,
    roughness: 0.2,
    metalness: 0.16,
    emissive: 0x167b87,
    emissiveIntensity: 0.23,
  });
  mesh(board, "Sea glass · shaped rails", tideDeck(), glass);
  const rails = luminous(0xa1fce6, 0.78);
  const soft = metal(0x6aa99e, 0.66, 0.04);
  const coral = metal(0xdfc593, 0.5, 0.21);
  for (const side of [-1, 1]) {
    mesh(
      board,
      "Sea-glass rail inlay",
      sweep(
        boardStations.map(([z, w, h]) => [side * w * 0.976, h - 0.024, z]),
        0.009,
        5,
        22,
      ),
      rails,
    );
    const pad = mesh(
      board,
      "Translucent traction pad",
      new T.CylinderGeometry(0.123, 0.118, 0.006, 12),
      soft,
    );
    pad.position.set(0, 0.003, 0.23 * side);
    pad.scale.set(1.65, 1, 0.83);
    for (let index = -1; index <= 1; index++) {
      const ridge = mesh(
        board,
        "Traction ridge",
        new T.BoxGeometry(0.32, 0.005, index === 0 ? 0.028 : 0.006),
        coral,
      );
      ridge.position.set(0, 0.008, 0.23 * side + index * 0.03);
    }
    const skeg = mesh(board, "Rail fin", new T.OctahedronGeometry(0.103), soft);
    skeg.position.set(0.123 * side, -0.075, 0.53);
    skeg.scale.set(0.13, 0.71, 1.63);
    skeg.rotation.y = side * 0.12;
  }
  const wake = ribbons(parent, "Sea · breakers", [0xd9ffee, 0x7fffef, 0xe7fff7], 20, 0.055);
  const foam = new T.InstancedMesh(new T.OctahedronGeometry(1, 0), luminous(0xb9fff5, 0.79), 28);
  foam.name = "Sea · airborne spray";
  foam.frustumCulled = false;
  foam.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(foam);
  const node = new T.Object3D();
  const wakeStart = new T.Vector3();
  const wakeHeading = new T.Quaternion();
  const worldUp = new T.Vector3(0, 1, 0);
  const worldHeading = new T.Quaternion();

  return ({
    open,
    airborne,
    launch,
    landing,
    descent,
    speed: poseSpeed,
    boost,
    turn: poseTurn,
    time,
    anchors,
    seaDeck,
    boardFlight,
  }) => {
    if (seaDeck) {
      seaDeck.decompose(board.position, board.quaternion, board.scale);
    } else {
      const deploy = smooth(launch, 0.05, 0.51);
      board.position.copy(anchors.deck);
      board.position.y += 0.16 * (airborne ? 1 - deploy : landing);
      board.position.y -= 0.095 * descent * (1 - landing);
      board.rotation.set(
        0.14 * (1 - deploy) + 0.064 * boost - 0.054 * descent,
        -poseTurn * 0.16,
        -poseTurn * 0.13 + 0.52 * landing,
      );
      board.scale.setScalar(0.06 + 0.94 * open);
    }
    board.visible = open > 0.018;
    glass.opacity = open * 0.58;
    rails.opacity = open * (0.68 + 0.17 * boost);

    board.updateMatrix();
    wakeStart.set(0, -0.063, 0.6).applyMatrix4(board.matrix);
    let speed = poseSpeed;
    let turn = poseTurn;
    let wakeMotion = 1;
    wakeHeading.identity();
    if (boardFlight) {
      const { vx, vz } = boardFlight;
      const travelSpeed = Math.hypot(vx, vz);
      speed = smooth(travelSpeed, 0, 29);
      wakeMotion = smooth(travelSpeed, 0.8, 8);
      turn = 0;
      // Orient both batches against world travel, then express the same tail
      // point in their rotated frame so the attachment stays put as yaw changes.
      worldHeading.setFromAxisAngle(worldUp, Math.atan2(-vx, -vz));
      parent.getWorldQuaternion(wakeHeading).invert().multiply(worldHeading);
    }
    wake.mesh.quaternion.copy(wakeHeading);
    foam.quaternion.copy(wakeHeading);
    wakeStart.applyQuaternion(wakeHeading.invert());
    const wakeSpeed = wakeMotion * (0.27 + 0.64 * speed + 0.15 * boost);
    const breaking = airborne ? 0 : Math.sin(Math.PI * smooth(landing, 0, 0.48));
    wake.update(open * wakeSpeed + breaking * 0.18, 0.65 + 0.49 * speed, (point, path, u) => {
      const phase = time * 6 - u * 12 + path * 2;
      point.set(
        wakeStart.x +
          (path - 1) * (0.11 + 0.42 * u) +
          turn * 0.89 * u * u +
          0.08 * Math.sin(phase) * u,
        Math.max(
          wakeStart.y - 0.13 * u + 0.075 * Math.cos(phase) * u,
          airborne ? -Infinity : 0.015,
        ),
        wakeStart.z + (0.58 + 4.35 * speed + 1.18 * boost) * u,
      );
    });
    foam.visible = open * wakeMotion > 0.025 || breaking > 0.025;
    for (let index = 0; index < foam.count && foam.visible; index++) {
      const phase = index * 2.39996;
      const u = airborne ? (time * (0.72 + 0.33 * speed) + index * 0.1237) % 1 : landing;
      const spread = 0.07 + u * (0.18 + 0.41 * speed + breaking * 0.5);
      node.position.set(
        wakeStart.x + Math.cos(phase) * spread + turn * u * 0.5,
        Math.max(wakeStart.y + Math.sin(phase + u) * spread * 0.47, airborne ? -Infinity : 0.018) +
          breaking * (0.07 + (index % 5) * 0.035),
        wakeStart.z + u * (0.43 + speed * 2.88),
      );
      const size =
        (0.018 + (0.018 * (index % 6)) / 5) *
        Math.sin(Math.PI * u) *
        (0.78 * open * wakeMotion + 0.4 * breaking);
      node.scale.set(size * 0.58, size, size * (1 + speed * 1.65));
      node.rotation.set(phase * 0.4, time * 3 + phase, 0);
      node.updateMatrix();
      foam.setMatrixAt(index, node.matrix);
    }
    if (foam.visible) foam.instanceMatrix.needsUpdate = true;
  };
}
