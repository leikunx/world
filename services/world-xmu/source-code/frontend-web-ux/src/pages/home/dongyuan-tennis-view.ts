import * as T from "three";
import { Form, portrait } from "./pedestrian-shapes";
import { disposeRig } from "./rig-mesh";
import {
  rallyBallRadius,
  type RallyFrame,
  type RallyPoint,
  type RallySide,
} from "./dongyuan-rally";

export type DongyuanTennisCourtPose = {
  point(u: number, v: number): { x: number; z: number };
  floor(u: number, v: number): number;
};

export type DongyuanTennisLocalPose = { x: number; z: number; y?: number; yaw?: number };

const up = new T.Vector3(0, 1, 0);
const forward = new T.Vector3(0, 0, 1);
const faceHeight = 0.473;
const rimWidth = 0.139;
const rimHeight = 0.176;
const settle = 0.48;
const upperArm = 0.272;
const forearm = 0.25;
const armReach = upperArm + forearm - 0.002;
const strideLength = 0.94;

type Palette = { shirt: number; trim: number; shorts: number; skin: number; shoe: number };
const near: Palette = {
  shirt: 0x2c7784,
  trim: 0xcbe4db,
  shorts: 0xe8ddc0,
  skin: 0xd6a281,
  shoe: 0x9bd5cf,
};
const far: Palette = {
  shirt: 0xcb644b,
  trim: 0xf4ccad,
  shorts: 0x28384e,
  skin: 0xe5b095,
  shoe: 0xeab098,
};

function mesh(parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material) {
  const object = new T.Mesh(geometry, material);
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}

function racket(parent: T.Group, palette: Palette, cloth: T.Material) {
  const group = new T.Group();
  group.name = "Tennis racket";
  parent.add(group);
  const frame = new Form();
  frame.loft(
    0x282b39,
    [
      [-0.061, 0.023, 0.021],
      [-0.045, 0.019, 0.018],
      [0.13, 0.017, 0.017],
    ],
    8,
  );
  for (let y = -0.031; y < 0.13; y += 0.024)
    frame.loft(
      0x424857,
      [
        [y, 0.019, 0.019],
        [y + 0.005, 0.019, 0.019],
      ],
      8,
    );
  for (const side of [-1, 1]) {
    frame.loft(
      palette.trim,
      [
        [0.117, 0.017, 0.014],
        [0.174, 0.015, 0.012, 0, side * 0.021],
        [0.263, 0.012, 0.011, 0, side * 0.066],
        [0.328, 0.01, 0.009, 0, side * 0.083],
      ],
      8,
    );
  }
  frame.loft(
    palette.shirt,
    [
      [0.286, 0.065, 0.011],
      [0.304, 0.073, 0.01],
    ],
    8,
    true,
  );
  mesh(group, frame.shape(), cloth);
  mesh(
    group,
    new T.TorusGeometry(rimWidth, 0.009, 8, 32)
      .scale(1, rimHeight / rimWidth, 1)
      .translate(0, faceHeight, 0),
    new T.MeshStandardMaterial({ color: palette.trim, roughness: 0.35, metalness: 0.16 }),
  );
  const strings: number[] = [];
  for (let i = -5; i <= 5; i++) {
    const n = i / 6;
    const half = Math.sqrt(1 - n * n);
    const x = n * rimWidth,
      y = faceHeight + n * rimHeight;
    strings.push(x, faceHeight - half * rimHeight, 0, x, faceHeight + half * rimHeight, 0);
    strings.push(-half * rimWidth, y, 0, half * rimWidth, y, 0);
  }
  const stringGeometry = new T.BufferGeometry();
  stringGeometry.setAttribute("position", new T.Float32BufferAttribute(strings, 3));
  group.add(
    new T.LineSegments(
      stringGeometry,
      new T.LineBasicMaterial({
        color: 0xe1e8cf,
        transparent: true,
        opacity: 0.65,
      }),
    ),
  );
  const face = new T.Object3D();
  face.name = "Tennis racket strings";
  face.position.y = faceHeight;
  group.add(face);
}

function bodyParts(group: T.Group, palette: Palette, side: RallySide) {
  const cloth = new T.MeshLambertMaterial({ vertexColors: true });
  const torso = new T.Group();
  group.add(torso);
  const shirt = new Form();
  shirt.loft(
    palette.shirt,
    [
      [-0.026, 0.172, 0.1],
      [0.015, 0.169, 0.103],
      [0.091, 0.155, 0.101],
      [0.245, 0.174, 0.114, 0.012],
      [0.365, 0.195, 0.109, 0.013],
      [0.411, 0.159, 0.085, 0.012],
      [0.449, 0.069, 0.062, 0.007],
    ],
    14,
  );
  shirt.loft(
    palette.trim,
    [
      [0.426, 0.114, 0.08, 0.009],
      [0.452, 0.068, 0.064, 0.007],
    ],
    12,
  );
  shirt.loft(
    palette.trim,
    [
      [-0.021, 0.174, 0.103],
      [-0.006, 0.172, 0.104],
    ],
    14,
  );
  shirt.oval(palette.trim, 0.079, 0.316, 0.123, 0.024, 0.009, 0.003);
  mesh(torso, shirt.shape(), cloth);
  const head = mesh(torso, portrait(side === -1 ? 2 : 3), cloth);
  head.position.set(0, 0.51, 0.027);
  head.rotation.y = Math.PI;
  const hips = new Form();
  hips.loft(
    palette.shorts,
    [
      [-0.104, 0.171, 0.112],
      [-0.04, 0.174, 0.113],
      [0.013, 0.167, 0.104],
    ],
    14,
  );
  mesh(torso, hips.shape(), cloth);

  const sleeve = new Form(),
    forearm = new Form(),
    handForm = new Form();
  sleeve.loft(
    palette.shirt,
    [
      [0, 0.057, 0.061],
      [0.22, 0.065, 0.066],
      [0.64, 0.057, 0.059],
    ],
    12,
  );
  sleeve.loft(
    palette.trim,
    [
      [0.55, 0.059, 0.06],
      [0.66, 0.058, 0.06],
    ],
    12,
  );
  sleeve.loft(
    palette.skin,
    [
      [0.54, 0.051, 0.054],
      [0.8, 0.046, 0.049],
      [1.08, 0.041, 0.04],
    ],
    10,
  );
  forearm.loft(
    palette.skin,
    [
      [-0.12, 0.041, 0.04],
      [0.23, 0.046, 0.044],
      [0.6, 0.035, 0.036],
      [1, 0.026, 0.029],
    ],
    10,
  );
  forearm.loft(
    palette.trim,
    [
      [0.8, 0.033, 0.035],
      [0.96, 0.031, 0.033],
    ],
    10,
  );
  handForm.oval(palette.skin, 0, 0, 0, 0.034, 0.045, 0.03, 0, 10);
  const sleeveGeometry = sleeve.shape(),
    forearmGeometry = forearm.shape(),
    handGeometry = handForm.shape();
  const arms = [-1, 1].map((sign) => {
    const hand = new T.Group();
    hand.name = sign === -1 ? "Tennis right hand" : "Tennis left hand";
    group.add(hand);
    mesh(hand, handGeometry, cloth);
    return {
      sign,
      hand,
      upper: mesh(group, sleeveGeometry, cloth),
      lower: mesh(group, forearmGeometry, cloth),
    };
  });
  const right = arms[0]!;
  racket(right.hand, palette, cloth);

  const thigh = new Form(),
    calf = new Form(),
    shoe = new Form();
  thigh.loft(
    palette.shorts,
    [
      [-0.07, 0.084, 0.092],
      [0.31, 0.093, 0.103],
      [0.64, 0.078, 0.081],
    ],
    12,
  );
  thigh.loft(
    palette.trim,
    [
      [0.59, 0.081, 0.083],
      [0.64, 0.079, 0.082],
    ],
    12,
  );
  thigh.loft(
    palette.skin,
    [
      [0.61, 0.071, 0.073],
      [0.83, 0.055, 0.057],
      [1.05, 0.048, 0.05],
    ],
    10,
  );
  calf.loft(
    palette.skin,
    [
      [-0.07, 0.047, 0.049],
      [0.22, 0.057, 0.062],
      [0.52, 0.049, 0.058],
      [0.79, 0.033, 0.037],
    ],
    10,
  );
  calf.loft(
    0xf0eee3,
    [
      [0.69, 0.042, 0.045],
      [0.77, 0.039, 0.044],
      [1.04, 0.037, 0.038],
    ],
    10,
  );
  calf.loft(
    palette.shoe,
    [
      [0.75, 0.042, 0.045],
      [0.8, 0.042, 0.045],
    ],
    10,
  );
  shoe.loft(
    0xeceaeb,
    [
      [-0.075, 0.057, 0.13, 0.051],
      [-0.058, 0.065, 0.143, 0.052],
    ],
    12,
    true,
  );
  shoe.loft(
    palette.shoe,
    [
      [-0.057, 0.065, 0.143, 0.052],
      [-0.029, 0.06, 0.126, 0.048],
      [0.015, 0.047, 0.075, 0.01],
      [0.029, 0.044, 0.045],
    ],
    12,
  );
  for (let z = 0.036; z < 0.102; z += 0.025)
    shoe.oval(0xf5ece4, 0, 0.021 - z * 0.26, z, 0.028, 0.004, 0.008);
  const thighGeometry = thigh.shape(),
    calfGeometry = calf.shape(),
    shoeGeometry = shoe.shape();
  const legs = [-1, 1].map((sign) => ({
    sign,
    top: mesh(group, thighGeometry, cloth),
    calf: mesh(group, calfGeometry, cloth),
    shoe: mesh(group, shoeGeometry, cloth),
  }));
  return { torso, head, arms, legs, right };
}

function softShadow(radius: number, opacity: number) {
  const geometry = new T.CircleGeometry(radius, 20).rotateX(-Math.PI / 2);
  const colors: number[] = [];
  for (let i = 0; i < geometry.getAttribute("position").count; i++)
    colors.push(1, 1, 1, Number(i === 0));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  return new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: 0x182b2a,
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
    }),
  );
}

function makeBall(root: T.Group) {
  const ball = new T.Group();
  ball.name = "Tennis ball";
  mesh(
    ball,
    new T.SphereGeometry(rallyBallRadius, 16, 12),
    new T.MeshStandardMaterial({
      color: 0xe3f652,
      roughness: 0.94,
      emissive: 0x394c10,
      emissiveIntensity: 0.42,
    }),
  );
  const seam = Array.from({ length: 42 }, (_, i) => {
    const a = (i * Math.PI) / 21;
    return new T.Vector3(Math.cos(a), 0.43 * Math.sin(2 * a), Math.sin(a)).setLength(
      rallyBallRadius,
    );
  });
  mesh(
    ball,
    new T.TubeGeometry(new T.CatmullRomCurve3(seam, true), 48, 0.00095, 5, true),
    new T.MeshLambertMaterial({ color: 0xf7f9d5 }),
  );
  const shadow = softShadow(0.16, 0.47);
  root.add(ball, shadow);
  return { ball, shadow };
}

function athlete(root: T.Group, court: DongyuanTennisCourtPose, side: RallySide, palette: Palette) {
  const group = new T.Group();
  group.name = `Tennis athlete ${side}`;
  const centre = court.point(0, 0);
  const a = court.point(0, side),
    b = court.point(0, -side);
  const courtYaw = Math.atan2(b.x - a.x, b.z - a.z);
  const east = Math.cos(courtYaw) * -side;
  const north = Math.sin(courtYaw) * -side;
  group.rotation.y = courtYaw;
  root.add(group);
  const shadow = softShadow(0.42, 0.46);
  shadow.position.y = 0.004;
  shadow.scale.z = 0.65;
  group.add(shadow);
  const { torso, head, arms, legs, right } = bodyParts(group, palette, side);
  const from = new T.Vector3(),
    end = new T.Vector3(),
    middle = new T.Vector3();
  const direction = new T.Vector3(),
    bend = new T.Vector3(),
    segmentAxis = new T.Vector3();
  const contact = new T.Vector3(),
    readyGrip = new T.Vector3(),
    hitGrip = new T.Vector3();
  const racketAxis = new T.Vector3(),
    racketX = new T.Vector3(),
    racketZ = new T.Vector3();
  const racketRotation = new T.Matrix4();
  const facingNet = new T.Vector3(),
    travel = new T.Vector3(),
    lunge = new T.Vector3();
  let u = 0,
    v = side * 7,
    first = true,
    distance = 0,
    motion = 0;
  let age = settle;
  let lastPoint = -1,
    lastStroke = -1;
  let strike: RallyPoint | undefined;

  function aimPart(part: T.Mesh, start: T.Vector3, finish: T.Vector3) {
    segmentAxis.subVectors(finish, start);
    part.position.copy(start);
    part.scale.y = segmentAxis.length();
    part.quaternion.setFromUnitVectors(up, segmentAxis.normalize());
  }

  function joint(
    start: T.Vector3,
    finish: T.Vector3,
    top: number,
    bottom: number,
    poleX: number,
    poleY: number,
    poleZ: number,
  ) {
    direction.subVectors(finish, start);
    const reach = T.MathUtils.clamp(direction.length(), 0.035, top + bottom - 0.002);
    direction.normalize();
    finish.copy(start).addScaledVector(direction, reach);
    bend
      .set(poleX, poleY, poleZ)
      .addScaledVector(
        direction,
        -(poleX * direction.x + poleY * direction.y + poleZ * direction.z),
      );
    if (bend.lengthSq() < 0.001) bend.set(1, 0, 0).addScaledVector(direction, -direction.x);
    bend.normalize();
    const along = (top * top - bottom * bottom + reach * reach) / (2 * reach);
    middle
      .copy(start)
      .addScaledVector(direction, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, top * top - along * along)));
  }

  function local(point: RallyPoint) {
    const flat = court.point(point.u, point.v);
    return contact
      .set(flat.x, point.y, flat.z)
      .sub(group.position)
      .applyAxisAngle(up, -group.rotation.y);
  }

  function shoulder(sign: number) {
    return from
      .set(sign * 0.165, 0.347, 0.009)
      .applyQuaternion(torso.quaternion)
      .add(torso.position);
  }

  function aimRacketFace() {
    racketZ.copy(facingNet).addScaledVector(racketAxis, -facingNet.dot(racketAxis));
    if (racketZ.lengthSq() < 0.01) racketZ.copy(up).addScaledVector(racketAxis, -racketAxis.y);
    racketZ.normalize();
  }

  return (frame: RallyFrame, dt: number, controlled: boolean, player?: DongyuanTennisLocalPose) => {
    const hitter = frame.hitter?.side === side ? frame.hitter : undefined;
    const receiver = frame.receiver?.side === side ? frame.receiver : undefined;
    const server = frame.serving?.side === side ? frame.serving : undefined;
    const event = frame.stroke;
    const swing =
      frame.timing !== "serve" &&
      hitter &&
      event &&
      event.side === side &&
      (event.point > lastPoint || (event.point === lastPoint && event.index > lastStroke));
    if (swing) {
      lastPoint = event.point;
      lastStroke = event.index;
      age = 0;
      strike = hitter.contact;
    } else age = Math.min(settle, age + dt);
    const target = server && age === settle ? server : (hitter ?? receiver ?? server);
    const brace = receiver && frame.timing === "swing" ? 1 : 0;
    let courtPaint = 0;
    if (player) {
      // Only the pose turns and blends. Keep the player root on the game position.
      const dx = player.x - group.position.x,
        dz = player.z - group.position.z;
      const travelDistance = Math.hypot(dx, dz);
      const moving = !first && travelDistance > 0.001 && travelDistance < 2;
      const pace = moving && dt > 0 ? T.MathUtils.smoothstep(travelDistance / dt, 0.14, 1.5) : 0;
      motion = T.MathUtils.damp(motion, pace, 15, dt);
      if (moving) distance += travelDistance;
      const yaw = group.rotation.y;
      const walkingYaw = player.yaw === undefined ? Math.atan2(dx, dz) : Math.PI - player.yaw;
      const walkWeight = (1 - brace) * motion * T.MathUtils.smoothstep(age, 0.24, settle);
      const walkTurn = walkingYaw - courtYaw;
      const desiredYaw = courtYaw + Math.atan2(Math.sin(walkTurn), Math.cos(walkTurn)) * walkWeight;
      const turn = desiredYaw - yaw;
      group.rotation.y =
        yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-12 * dt));
      if (moving) travel.set(dx, 0, dz).normalize().applyAxisAngle(up, -group.rotation.y);
      const x = player.x - centre.x,
        z = player.z - centre.z;
      const floor = court.floor(x * east - z * north, x * north + z * east);
      const y = player.y ?? floor;
      // The court paint sits slightly above the terrain used by walking.
      courtPaint = Math.max(0, floor - y);
      group.position.set(player.x, y, player.z);
    } else {
      const du = (target?.u ?? 0) - u;
      const dv = (target?.v ?? side * 7) - v;
      const span = Math.hypot(du, dv);
      const step = first || swing ? span : Math.min(span, 5.5 * dt);
      const fraction = span > 0 ? step / span : 0;
      u += fraction * du;
      v += fraction * dv;
      distance += first || swing ? 0 : step;
      motion = T.MathUtils.damp(motion, span > 0.03 && !swing ? 1 : 0, 15, dt);
      travel.set(-side * du, 0, -side * dv).multiplyScalar(1 / Math.max(span, 0.001));
      const point = court.point(u, v);
      group.position.set(point.x, court.floor(u, v), point.z);
      group.rotation.y = courtYaw;
    }
    first = false;
    shadow.position.y = courtPaint + 0.004;

    const sweep = T.MathUtils.smoothstep(age, 0, 0.24);
    const contactWeight = 1 - T.MathUtils.smoothstep(age, 0.2, settle);
    const stridePhase = distance / strideLength;
    const phase = stridePhase * 2 * Math.PI;
    torso.position.set(
      -0.026 * motion * Math.sin(phase),
      0.885 + courtPaint - 0.055 * brace - 0.035 * motion,
      0.01,
    );
    torso.rotation.set(
      0.135 + 0.115 * motion + 0.07 * brace,
      (0.21 - sweep * 0.75) * contactWeight + 0.25 * brace,
      0,
    );
    head.rotation.y = Math.PI - torso.rotation.y * 0.77;

    readyGrip.set(-0.31 - brace * 0.13, 0.993 - brace * 0.055, 0.275 - brace * 0.23);
    racketAxis.set(0.35 - brace * 0.87, 0.92, 0.14).normalize();
    facingNet.copy(forward).applyAxisAngle(up, courtYaw - group.rotation.y);
    lunge.set(0, 0, 0);
    if (strike && contactWeight > 0) {
      local(strike);
      hitGrip.set(-0.315, T.MathUtils.clamp(contact.y + 0.03, 0.85, 1.13), 0.27);
      direction.copy(contact).sub(hitGrip).normalize();
      if (player) {
        // Extend toward a wide ball before stepping into it. The feet and
        // torso take up the reach while the player's position stays fixed.
        const rightShoulder = shoulder(-1);
        end.copy(contact).addScaledVector(direction, -faceHeight);
        const extra = T.MathUtils.smoothstep(
          end.distanceTo(rightShoulder),
          armReach - 0.04,
          armReach + 0.11,
        );
        direction.lerp(bend.copy(contact).sub(rightShoulder).normalize(), extra).normalize();
      }
      hitGrip.set(0.14, 1.29, 0.3);
      direction.lerp(bend.set(0.23, 0.91, -0.12).normalize(), sweep).normalize();
      racketAxis.lerp(direction, contactWeight).normalize();
      aimRacketFace();
      contact.addScaledVector(racketZ, -rallyBallRadius).addScaledVector(racketAxis, -faceHeight);
      readyGrip.lerp(contact.lerp(hitGrip, sweep), contactWeight);
      if (player) {
        shoulder(-1);
        const reach = readyGrip.distanceTo(from);
        if (reach > armReach) {
          torso.position.y -= T.MathUtils.clamp((reach - armReach) * 0.12, 0, 0.11);
          lunge.copy(readyGrip).sub(shoulder(-1));
          lunge.setLength(T.MathUtils.clamp(lunge.length() - armReach, 0, 1.25));
          torso.position.add(lunge);
        }
      }
    }
    for (const leg of legs) {
      const footPhase = (stridePhase + (leg.sign > 0 ? 0.5 : 0)) % 1;
      const cycle = Math.sin(footPhase * 2 * Math.PI);
      const swingStep = T.MathUtils.clamp((footPhase - 0.59) / 0.41, 0, 1);
      // Cancel the root's travel through the supporting part of the local step.
      const footTravel =
        strideLength * (0.29 - footPhase + T.MathUtils.smoothstep(swingStep, 0, 1));
      const advance = player ? footTravel : cycle * 0.27;
      const lift = player ? Math.sin(swingStep * Math.PI) : Math.max(0, cycle);
      const lead = leg.sign * (Math.abs(lunge.x) > Math.abs(lunge.z) ? lunge.x : lunge.z) >= 0;
      const stretch = lead ? 0.96 : 0.43;
      end.set(
        leg.sign * (0.168 + 0.028 * brace) + travel.x * advance * motion + lunge.x * stretch,
        0.075 + courtPaint + lift * 0.09 * motion,
        travel.z * advance * (player ? 1 : 0.25 / 0.27) * motion +
          0.055 * leg.sign +
          lunge.z * stretch,
      );
      from.set(torso.position.x + leg.sign * 0.087, torso.position.y - 0.035, torso.position.z);
      joint(from, end, 0.41, 0.435, leg.sign * 0.18, 0, 1);
      aimPart(leg.top, from, middle);
      aimPart(leg.calf, middle, end);
      leg.shoe.position.copy(end);
      leg.shoe.rotation.y = 0.15 * leg.sign;
    }

    for (const arm of arms) {
      shoulder(arm.sign);
      if (arm === right) end.copy(readyGrip);
      else if (frame.timing === "serve" && server)
        end.copy(local(frame.ball)).add(bend.set(0.016, -0.03, -0.023));
      else end.set(0.27 + 0.17 * contactWeight, 1.007, 0.25 - 0.22 * contactWeight);
      joint(from, end, upperArm, forearm, arm.sign * 0.55, -1, -0.42);
      aimPart(arm.upper, from, middle);
      aimPart(arm.lower, middle, end);
      arm.hand.position.copy(end);
    }
    aimRacketFace();
    racketX.crossVectors(racketAxis, racketZ);
    right.hand.quaternion.setFromRotationMatrix(
      racketRotation.makeBasis(racketX, racketAxis, racketZ),
    );
    return controlled && age < settle;
  };
}

export function createDongyuanTennisView(scene: T.Scene, court: DongyuanTennisCourtPose) {
  const root = new T.Group();
  root.name = "Dongyuan tennis match";
  root.visible = false;
  const sides = [athlete(root, court, -1, near), athlete(root, court, 1, far)] as const;
  const { ball, shadow } = makeBall(root);
  scene.add(root);
  scene.userData.lightAddedMeshes?.(root);
  let disposed = false;

  return {
    update(
      frame: RallyFrame,
      dt: number,
      localSide?: RallySide,
      localPose?: DongyuanTennisLocalPose,
    ) {
      if (disposed) return false;
      dt = Number.isFinite(dt) ? T.MathUtils.clamp(dt, 0, 0.25) : 0;
      root.visible = true;
      const nearLocal = localSide === -1,
        farLocal = localSide === 1;
      const nearSwing = sides[0](frame, dt, nearLocal, nearLocal ? localPose : undefined);
      const farSwing = sides[1](frame, dt, farLocal, farLocal ? localPose : undefined);
      const { u, v, y } = frame.ball;
      const { x, z } = court.point(u, v);
      const floor = court.floor(u, v);
      ball.position.set(x, y, z);
      if (frame.phase === "flight") {
        ball.rotation.x += dt * 13;
        ball.rotation.z += dt * 3.4;
      }
      const altitude = Math.max(0, y - floor - rallyBallRadius);
      shadow.position.set(x, floor + 0.005, z);
      shadow.scale.setScalar(0.8 + altitude * 0.32);
      shadow.material.opacity = 0.49 / (1 + altitude * 1.5);
      return nearSwing || farSwing;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.removeFromParent();
      disposeRig(root);
    },
  };
}
