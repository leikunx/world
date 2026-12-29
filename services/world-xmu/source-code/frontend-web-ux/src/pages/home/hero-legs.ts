import * as T from "three";
import { groundLevel, type Game } from "./game";
import type { HeroGait } from "./hero-gait";
import { legIK } from "./hero-leg-ik";
import type { Support } from "./walk-surfaces";

export type FootGround = ((x: number, z: number) => number) & { stair?: Support["deck"] };

export function heroFootGround(game: Game): FootGround {
  const support = game.footSupport;
  const height = support?.y ?? game.height;
  const floor = support?.floor ?? 0;
  const walks = game.walks;
  if (game.underground) return () => height;
  if (game.onRoof) return (x, z) => game.roofSurface?.(x, z) ?? height;
  if (game.onFootbridge) return (x, z) => game.footbridge?.deck(x, z)?.y ?? height;
  const ground: FootGround = (x, z) => {
    const surface = walks?.sample(x, z, floor);
    if (surface && Math.abs(surface.y - height) < 0.73) return surface.y;
    const connected = support && walks?.sample(x, z, floor, height);
    if (connected) return connected.y;
    if (floor > 1) return height;
    const terrain = game.pavementHeight(x, z) ?? groundLevel(x, z);
    return Math.abs(terrain - height) < 0.76 ? terrain : height;
  };
  if (support?.deck.count) ground.stair = support.deck;
  return ground;
}

const { clamp, damp, lerp, smoothstep } = T.MathUtils;
const cycle = Math.PI * 2;
const wrap = (n: number) => n - Math.floor(n);
const signedAngle = (n: number) => Math.atan2(Math.sin(n), Math.cos(n));
const mixYaw = (a: number, b: number, weight: number) => a + signedAngle(b - a) * weight;
const xAxis = new T.Vector3(1, 0, 0);
const soleClearance = 0.008;
const stairProbeDistances = [0.075, 0.15, 0.24];
const treadOffsets = [0.055, 0.1, 0.145, 0.19];

function steadySweep(progress: number, ease: number) {
  // Spend most of the swing at a steady world speed and ease at contact.
  if (progress < ease) return progress ** 2 / (2 * ease * (1 - ease));
  if (progress > 1 - ease) return 1 - (1 - progress) ** 2 / (2 * ease * (1 - ease));
  return (progress - ease / 2) / (1 - ease);
}

function legBones(hero: T.Group, side: "L" | "R") {
  const thigh = hero.getObjectByName("Thigh_" + side);
  const shin = hero.getObjectByName("Shin_" + side);
  const boot = hero.getObjectByName("Boot_" + side);
  if (thigh && shin?.parent === thigh && boot?.parent === shin) return { thigh, shin, boot };
}

// Use bind-pose boot vertices to catch a long forefoot without changing
// the contact of soles that already fit the nominal footprint.
function forefootReach(hero: T.Group, boot: T.Object3D, inverse: T.Matrix4, centreZ: number) {
  let reach = 0;
  const transform = new T.Matrix4();
  const point = new T.Vector3();
  hero.traverse((node) => {
    if (!(node instanceof T.SkinnedMesh)) return;
    const joint = node.skeleton.bones.findIndex((bone) => bone === boot);
    const vertices = node.geometry.getAttribute("position");
    const joints = node.geometry.getAttribute("skinIndex");
    const weights = node.geometry.getAttribute("skinWeight");
    if (joint < 0 || !vertices || !joints || !weights) return;
    transform.multiplyMatrices(inverse, node.matrixWorld);
    for (let i = 0; i < vertices.count; i++) {
      let weight = 0;
      for (let c = 0; c < 4; c++) {
        if (joints.getComponent(i, c) === joint) weight += weights.getComponent(i, c);
      }
      if (weight < 0.8) continue;
      point.fromBufferAttribute(vertices, i).applyMatrix4(transform);
      if (point.y < 0.025) reach = Math.max(reach, point.z - centreZ);
    }
  });
  return reach;
}

function footRig(
  hero: T.Group,
  bones: NonNullable<ReturnType<typeof legBones>>,
  inverse: T.Matrix4,
  basis: T.Quaternion,
  side: number,
) {
  const { thigh, shin, boot } = bones;
  const ankle = boot.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
  const flat = boot.getWorldQuaternion(new T.Quaternion()).premultiply(basis);
  // Both soles sit at y=0 in bind pose. Their measured length and the
  // distance from the ankle to the sole centre scale with the boot height.
  const longBoot = ankle.y > 0.12;
  const nominalToe = longBoot ? 0.127 : 0.101;
  const forefoot = longBoot ? 0.043 : 0.041;
  const measuredToe = forefootReach(hero, boot, inverse, ankle.z + forefoot);
  const toe = clamp(measuredToe + 0.004, nominalToe, 0.15);
  const heel = longBoot ? 0.117 : 0.095;
  const width = longBoot ? 0.079 : 0.064;
  const ankleToSole = new T.Vector3(0.004 * side, -ankle.y, forefoot);
  const toeCorner = (toe > nominalToe ? 0.94 : 0.82) * toe;
  const outline = [
    [0, -heel],
    [-0.64 * width, -0.76 * heel],
    [0.64 * width, -0.76 * heel],
    [-width, 0],
    [width, 0],
    [-0.65 * width, toeCorner],
    [0.65 * width, toeCorner],
    [0, toe],
  ] as const;
  return {
    thigh,
    ik: legIK(thigh, shin, boot),
    bones: [thigh, shin, boot].map((bone) => ({ bone, base: bone.quaternion.clone() })),
    side,
    spread: Math.abs(ankle.x) + 0.004,
    toe,
    heel,
    width,
    outline: outline.map(([u, v]) => ({ u, v, at: new T.Vector3() })),
    flat,
    ankleToSole,
    anchor: new T.Vector3(),
    from: new T.Vector3(),
    landing: new T.Vector3(),
    sole: new T.Vector3(),
    goal: new T.Vector3(),
    rotation: new T.Quaternion(),
    yaw: 0,
    takeoffYaw: 0,
    landingYaw: 0,
    rock: 0,
    takeoffRock: 0,
    takeoffPhase: 0,
    progress: 0,
    stair: 0,
    landingFixed: false,
    swing: false,
    settle: 0,
    settleDuration: 0,
    last: 0,
  };
}

type Foot = ReturnType<typeof footRig>;

function fitsTread(
  ground: FootGround,
  foot: Foot,
  x: number,
  z: number,
  sx: number,
  sz: number,
  tolerance: number,
) {
  const toe = ground(x + sx * foot.toe, z + sz * foot.toe);
  const heel = ground(x - sx * foot.heel, z - sz * foot.heel);
  if (Math.abs(toe - heel) >= tolerance) return false;
  if (!ground.stair) return true;
  const left = ground(x + sz * foot.width, z - sx * foot.width);
  const right = ground(x - sz * foot.width, z + sx * foot.width);
  return Math.max(toe, heel, left, right) - Math.min(toe, heel, left, right) < tolerance;
}

export function heroLegs(hero: T.Group) {
  const pelvis = hero.getObjectByName("Pelvis");
  const left = legBones(hero, "L");
  const right = legBones(hero, "R");
  if (!pelvis || left?.thigh.parent !== pelvis || right?.thigh.parent !== pelvis) return;
  hero.updateWorldMatrix(true, true);
  const inverse = hero.matrixWorld.clone().invert();
  const inverseRotation = hero.getWorldQuaternion(new T.Quaternion()).invert();
  const feet = [
    footRig(hero, left, inverse, inverseRotation, 1),
    footRig(hero, right, inverse, inverseRotation, -1),
  ];
  const pelvisRest = pelvis.position.clone();
  const pelvisBase = pelvisRest.clone();
  const origin = new T.Vector3();
  const previous = new T.Vector3();
  const direction = new T.Vector3();
  const lateral = new T.Vector3();
  const knee = new T.Vector3();
  const offset = new T.Vector3();
  const candidate = new T.Vector3();
  const basis = new T.Matrix4();
  const horizontal = new T.Vector3();
  const normal = new T.Vector3();
  const sideways = new T.Vector3();
  const slope = new T.Quaternion();
  const roll = new T.Quaternion();
  let adjusted = false;
  let planted = false;
  let level = 0;
  let hipOffset = 0;
  let stairLoad = 0;
  let lastPhase = 0;
  let idle = 0;

  function reset() {
    if (!adjusted) {
      planted = false;
      return;
    }
    pelvis!.position.copy(pelvisBase);
    for (const foot of feet) for (const { bone, base } of foot.bones) bone.quaternion.copy(base);
    adjusted = false;
  }
  function fitTread(foot: Foot, target: T.Vector3, heading: number, ground: FootGround) {
    target.y = ground(target.x, target.z);
    const sx = Math.sin(heading);
    const sz = Math.cos(heading);
    const deck = ground.stair;
    // Registered straight stairs give the search direction even when the
    // boot is across a nosing. Test the sides as well as heel and toe.
    const dx = deck && !deck.arc ? deck.s : sx;
    const dz = deck && !deck.arc ? deck.c : sz;
    if (fitsTread(ground, foot, target.x, target.z, sx, sz, 0.092)) return;
    const toe = ground(target.x + sx * foot.toe, target.z + sz * foot.toe);
    const heel = ground(target.x - sx * foot.heel, target.z - sz * foot.heel);
    const sign = Math.sign(toe - heel) || 1;
    for (const distance of treadOffsets) {
      for (const side of [sign, -sign]) {
        const x = target.x + dx * distance * side;
        const z = target.z + dz * distance * side;
        if (!fitsTread(ground, foot, x, z, sx, sz, 0.065)) continue;
        target.set(x, ground(x, z), z);
        return;
      }
    }
  }

  function placeFoot(
    foot: Foot,
    target: T.Vector3,
    heading: number,
    ahead: number,
    ground: FootGround,
  ) {
    const width = foot.spread + 0.018;
    target.copy(origin).addScaledVector(lateral, foot.side * width);
    target.x += direction.x * ahead;
    target.z += direction.z * ahead;
    fitTread(foot, target, heading, ground);
  }
  function frameFoot(
    foot: Foot,
    frame: HeroGait,
    phase: number,
    stance: number,
    heading: number,
    fresh: boolean,
    active: boolean,
    gradeAhead: number,
    ground: FootGround,
  ) {
    const { dt, weight, speed, cadence, walk, jog, sprint, turn, brake, support } = frame;
    const lead =
      Math.min(
        foot.ik.reach * (0.51 + sprint * 0.16),
        (speed * stance * 0.5) / Math.max(cadence, 0.5),
        ground.stair ? Math.max(foot.toe + 0.08, ground.stair.run * 1.2) : Infinity,
      ) * (frame.strideScale ?? 1);
    const forwardAlignment = Math.sin(heading) * direction.x + Math.cos(heading) * direction.z;
    const redirect = Math.max(
      smoothstep(Math.abs(turn), 0.28, 0.76),
      1 - smoothstep(forwardAlignment, 0.45, 0.92),
    );
    const reversal = frame.reversal ?? 0;
    const turning = Math.max(redirect * smoothstep(speed, 2.5, 6), reversal);
    const forwardYaw = Math.atan2(direction.x, direction.z);
    const stepYaw = mixYaw(heading, forwardYaw, 0.65 * turning) - foot.side * 0.047;
    if (fresh) {
      const stanceOffset = active ? lead * (1 - 2 * Math.min(phase / stance, 1)) : 0;
      placeFoot(foot, foot.anchor, stepYaw, stanceOffset, ground);
      foot.from.copy(foot.anchor);
      foot.landing.copy(foot.anchor);
      foot.yaw = foot.takeoffYaw = foot.landingYaw = stepYaw;
      foot.rock = 0;
      foot.swing = false;
      foot.settle = 0;
    }
    // Keep an existing swing through a gait blend. When resuming in the
    // final part of a frozen cycle, this foot waits for the next toe-off.
    const standing = !active || (foot.swing ? phase < foot.last : phase < stance || phase > 0.86);
    if (standing) {
      if (foot.swing) {
        foot.anchor.copy(active ? foot.landing : foot.sole);
        if (active) foot.yaw = foot.landingYaw;
      }
      const landing = foot.swing && !active;
      foot.swing = false;
      // At a stop the free foot finishes the step and the other one stays
      // under the load. Pivot in place before the hips have faced fully.
      const turning = Math.abs(turn) * (1 - Math.max(0, foot.side * support));
      foot.yaw = mixYaw(foot.yaw, stepYaw, (1 - Math.exp(-dt * 8)) * (0.25 + 0.75 * turning));
      if (!active) {
        const free = !feet.some((other) => other !== foot && (other.swing || other.settle > 0));
        if (foot.settle === 0 && free && (landing || idle > 0.05)) {
          placeFoot(foot, candidate, stepYaw, foot.side * 0.027, ground);
          const correction = foot.anchor.distanceTo(candidate);
          if (landing || correction > 0.11) {
            foot.from.copy(foot.anchor);
            foot.landing.copy(candidate);
            foot.settleDuration = clamp(0.11 + correction * 0.15, 0.14, 0.24);
            foot.settle = dt;
          }
        }
        if (foot.settle > 0) {
          const p = smoothstep(foot.settle, 0, foot.settleDuration);
          foot.sole.lerpVectors(foot.from, foot.landing, p);
          foot.sole.y += Math.sin(Math.PI * p) * Math.min(0.063, foot.settleDuration * 0.26);
          foot.settle = p === 1 ? 0 : foot.settle + dt;
          if (p === 1) foot.anchor.copy(foot.landing);
        } else foot.sole.copy(foot.anchor);
      } else {
        if (foot.settle > 0) foot.anchor.copy(foot.sole);
        foot.settle = 0;
        foot.sole.copy(foot.anchor);
      }
    } else {
      if (!foot.swing) {
        foot.from.copy(foot.settle > 0 ? foot.sole : foot.anchor);
        foot.takeoffYaw = foot.yaw;
        foot.takeoffRock = foot.rock;
        foot.takeoffPhase = Math.max(stance, phase - 0.024);
        foot.stair = 0;
        foot.landingFixed = false;
      }
      const progress = (phase - foot.takeoffPhase) / (1 - foot.takeoffPhase);
      foot.progress = progress;
      foot.settle = 0;
      if (reversal > 0.32 && progress < 0.82) foot.landingFixed = false;
      if (!foot.landingFixed) {
        const remaining = (1 - phase) / Math.max(cadence, 0.5);
        // Predict the ground contact at the end of the swing. At a sprint
        // the landing can still be more than one leg-length ahead of the hip.
        // The free foot may still be aimed at the old direction when the
        // player cuts across it. Shorten and update that landing in swing.
        const prediction = (lead + speed * remaining) * (1 - 0.25 * turning);
        const advance = lerp(Math.min(foot.ik.reach * 1.72, prediction), prediction, sprint);
        placeFoot(foot, candidate, stepYaw, advance * (1 - brake * 0.24), ground);
        const adjust = foot.swing
          ? (1 - Math.exp(-dt * (20 + 26 * turning))) *
            Math.max(1 - smoothstep(progress, 0.59, 0.87), 0.92 * turning)
          : 1;
        foot.landing.lerp(candidate, adjust);
        foot.landingYaw = mixYaw(foot.landingYaw, stepYaw, adjust);
      }
      const rise = foot.landing.y - foot.from.y;
      const advanceX = foot.landing.x - foot.from.x;
      const advanceZ = foot.landing.z - foot.from.z;
      const stair =
        Math.abs(rise - (advanceX * direction.x + advanceZ * direction.z) * gradeAhead) > 0.11;
      foot.stair = foot.swing ? damp(foot.stair, Number(stair), 18, dt) : Number(stair);
      if (foot.stair > 0.55 && !foot.landingFixed && progress >= 0.55) {
        // Interpolating two valid landing points can place the heel across
        // their nosing. Fit the blended target once before transferring weight.
        fitTread(foot, foot.landing, foot.landingYaw, ground);
        foot.landingFixed = true;
      }
      foot.swing = true;
      const sweep = lerp(
        lerp(smoothstep(progress, 0, 1), steadySweep(progress, 0.1), sprint),
        steadySweep(progress, 0.1 + 0.13 * stairLoad),
        Math.max(foot.stair, stairLoad),
      );
      foot.sole.lerpVectors(foot.from, foot.landing, sweep);
      foot.yaw = mixYaw(foot.takeoffYaw, foot.landingYaw, sweep);
      // Advance the swing along the flight before lifting it over the next
      // nosing. Most of the rise already comes from the change in tread.
      const height = lerp(walk * 0.105 + jog * 0.21 + sprint * 0.322, 0.083, foot.stair);
      const arc =
        Math.sin(Math.PI * progress) * Math.sin(Math.PI * progress ** (1.2 - sprint * 0.33));
      // Fold the trailing knee during push-off and ease it into touchdown.
      const recovery = Math.sin(Math.PI * progress * (1 + 0.58 * (1 - progress)));
      const lift = height * lerp(arc, recovery, sprint * (1 - foot.stair));
      foot.sole.y += lift * (0.63 + 0.37 * weight);
    }
    foot.last = phase;

    // The sampled sole normal is shared by the ankle and the contact
    // geometry. A stair riser is a discontinuity, so keep its tread flat.
    const sx = Math.sin(foot.yaw),
      sz = Math.cos(foot.yaw);
    const { x, z } = foot.sole;
    const front = ground(x + sx * foot.toe, z + sz * foot.toe);
    const back = ground(x - sx * foot.heel, z - sz * foot.heel);
    const left = ground(x + sz * foot.width, z - sx * foot.width);
    const right = ground(x - sz * foot.width, z + sx * foot.width);
    const center = ground(x, z);
    const grade = front - back;
    const camber = left - right;
    const brokenGrade = Math.abs((front - center) / foot.toe - (center - back) / foot.heel);
    const brokenCamber = Math.abs(left + right - 2 * center) / foot.width;
    const tread =
      Math.abs(grade) > 0.092 ||
      Math.abs(camber) > 0.068 ||
      (Math.abs(grade) > 0.045 && brokenGrade > 0.36) ||
      (Math.abs(camber) > 0.04 && brokenCamber > 0.36);
    const tilt = tread ? 0 : foot.swing ? 1 - foot.stair : 1;
    horizontal.set(sx, (tilt * grade) / (foot.toe + foot.heel), sz).normalize();
    sideways.set(sz, (tilt * camber) / (2 * foot.width), -sx).normalize();
    normal.crossVectors(horizontal, sideways).normalize();
    sideways.crossVectors(normal, horizontal).normalize();
    slope.setFromRotationMatrix(basis.makeBasis(sideways, normal, horizontal));
    const heelStrike = (1 - smoothstep(phase / stance, 0.02, 0.22)) * (0.18 - 0.09 * sprint);
    const toeOff = smoothstep(phase / stance, 0.56, 1) * (0.24 + 0.16 * sprint);
    const rollWeight = weight * Math.min(tread ? 0.7 : 1, 1 - stairLoad * 0.32);
    const rock = foot.swing
      ? lerp(
          foot.takeoffRock,
          rollWeight * (-0.18 + 0.09 * sprint),
          smoothstep(foot.progress, 0, 1),
        )
      : active
        ? rollWeight * (toeOff - heelStrike)
        : damp(foot.rock, 0, 30, dt);
    foot.rock = rock;
    roll.setFromAxisAngle(xAxis, rock);
    foot.rotation.copy(slope).multiply(roll).multiply(foot.flat);
    // Keep the heel or toe on its world contact while the ankle rolls.
    const pivot = rock > 0 ? foot.toe : -foot.heel;
    let base = center;
    for (const { u, v, at } of foot.outline) {
      at.set(u, 0, v - pivot).applyQuaternion(roll);
      at.z += pivot;
      at.applyQuaternion(slope);
      base = Math.max(base, ground(x + at.x, z + at.z) - at.y);
    }
    if (foot.swing && foot.stair > 0.05) {
      // A sole already in the air can clear a nosing before its leading
      // edge reaches it and lower gradually once its trailing edge leaves.
      const dx = foot.landing.x - foot.from.x;
      const dz = foot.landing.z - foot.from.z;
      const pathLength = Math.hypot(dx, dz);
      if (pathLength > 0.06) {
        const ux = dx / pathLength;
        const uz = dz / pathLength;
        const towardToe = ux * sx + uz * sz > 0;
        const a = foot.outline[towardToe ? foot.outline.length - 1 : 0]!.at;
        const b = foot.outline[towardToe ? 0 : foot.outline.length - 1]!.at;
        const ahead = Math.hypot(foot.landing.x - x, foot.landing.z - z);
        const behind = Math.hypot(foot.from.x - x, foot.from.z - z);
        let anticipated = base;
        for (const probe of stairProbeDistances) {
          const up = Math.min(probe, ahead);
          const down = Math.min(probe, behind);
          anticipated = Math.max(
            anticipated,
            ground(x + a.x + ux * up, z + a.z + uz * up) - a.y - 0.64 * up,
            ground(x + b.x - ux * down, z + b.z - uz * down) - b.y - 0.64 * down,
          );
        }
        foot.sole.y = Math.max(foot.sole.y, lerp(base, anticipated + 0.004, foot.stair));
      }
    }
    // Keep the swing sole clear of the real tread until its horizontal
    // speed dissipates. Landing removes this clearance smoothly.
    const swingClearance =
      foot.swing && stairLoad > 0.05
        ? 0.046 *
          stairLoad *
          smoothstep(foot.progress, 0.04, 0.26) *
          (1 - smoothstep(foot.progress, 0.76, 0.99))
        : 0;
    foot.sole.y =
      foot.swing || foot.settle > 0 ? Math.max(foot.sole.y, base + swingClearance) : base;
    offset.copy(foot.ankleToSole).multiplyScalar(-1);
    offset.z -= pivot;
    offset.applyQuaternion(roll);
    offset.z += pivot;
    offset.applyQuaternion(slope);
    foot.goal.copy(foot.sole).add(offset);
    foot.goal.y += soleClearance;
  }
  function pose(frame: HeroGait, ground: FootGround) {
    pelvisBase.copy(pelvis!.position);
    for (const foot of feet) for (const { bone, base } of foot.bones) base.copy(bone.quaternion);
    adjusted = true;
    hero.getWorldPosition(origin);
    horizontal.set(0, 0, 1).transformDirection(hero.matrixWorld);
    const heading = Math.atan2(horizontal.x, horizontal.z);
    lateral.set(Math.cos(heading), 0, -Math.sin(heading));
    direction.set(frame.velocityX, 0, frame.velocityZ);
    if (direction.lengthSq() < 0.014) direction.set(Math.sin(heading), 0, Math.cos(heading));
    direction.normalize();
    const pelvisY = ground(origin.x, origin.z);
    const discontinuity =
      Math.abs(origin.y - previous.y) > 0.75 ||
      Math.hypot(origin.x - previous.x, origin.z - previous.z) > 1.3 ||
      (Math.abs(frame.phase - lastPhase) > 0.72 && Math.abs(frame.phase - lastPhase) < 4095);
    const fresh = !planted || discontinuity || frame.dt === 0;
    planted = true;
    lastPhase = frame.phase;
    previous.copy(origin);
    const active = frame.weight > 0.04 && (frame.speed > 0.16 || Math.abs(frame.turn) > 0.17);
    idle = active || fresh ? 0 : idle + frame.dt;
    const front = ground(origin.x + direction.x * 0.12, origin.z + direction.z * 0.12);
    const rear = ground(origin.x - direction.x * 0.12, origin.z - direction.z * 0.12);
    const rise = Math.abs(front - rear) < 0.085 ? (front - rear) / 0.24 : 0;
    const followSlope = clamp((rise * frame.speed) / 18, -0.1, 0.1);
    const stairs = Number(!!ground.stair);
    stairLoad = fresh ? stairs : damp(stairLoad, stairs, 14, frame.dt);
    const usualStance = 0.62 * frame.walk + 0.43 * frame.jog + 0.32 * frame.sprint;
    const stance = lerp(usualStance, Math.max(0.61, usualStance), stairLoad);
    for (const foot of feet)
      frameFoot(
        foot,
        frame,
        wrap(frame.phase + (foot.side === 1 ? 0 : 0.5)),
        stance,
        heading,
        fresh,
        active,
        rise,
        ground,
      );
    // On ascent, the player centre reaches the next tread before body
    // weight transfers. Let the loaded shoe carry the hips until touchdown.
    let targetLevel = pelvisY + followSlope;
    if (ground.stair && active) {
      let supported = -Infinity;
      for (const foot of feet) {
        if (!foot.swing && !foot.settle) supported = Math.max(supported, foot.anchor.y);
      }
      if (supported > -Infinity)
        targetLevel -= clamp(targetLevel - supported - 0.72 * ground.stair.rise, 0, 0.055);
    }
    level = fresh ? pelvisY : damp(level, targetLevel, 18, frame.dt);
    const pulse = 0.5 - 0.5 * Math.cos(frame.phase * cycle * 2 - 0.6);
    const bounce = (0.012 * frame.walk + 0.037 * frame.jog + 0.059 * frame.sprint) * pulse;
    const crouch =
      0.017 +
      frame.weight * (0.018 * frame.walk + 0.054 * frame.jog + 0.091 * frame.sprint) +
      0.105 * frame.impact +
      0.022 * frame.launch +
      0.033 * frame.brake;
    pelvis!.position.copy(pelvisRest);
    pelvis!.position.x += lerp(pelvisBase.x - pelvisRest.x, frame.support * 0.018, frame.weight);
    pelvis!.position.y += level + soleClearance - origin.y + bounce * frame.weight - crouch;
    pelvis!.position.z += 0.073 * frame.launch - 0.042 * frame.brake;

    let lower = 0;
    let midstanceLower = 0;
    for (const foot of feet) {
      foot.thigh.getWorldPosition(knee);
      const h = Math.hypot(knee.x - foot.goal.x, knee.z - foot.goal.z);
      const reach = foot.ik.reach - 0.014 * stairLoad;
      const extension = Math.sqrt(Math.max(0.16, reach ** 2 - h ** 2));
      const excess = knee.y - foot.goal.y - extension;
      const support = foot.swing ? smoothstep(foot.progress, 0.52, 0.88) : foot.settle ? 0 : 1;
      lower = Math.max(lower, excess * support);
      if (!foot.swing && !foot.settle) {
        const loaded = 1 - smoothstep(foot.last / stance, 0.56, 0.82);
        midstanceLower = Math.max(midstanceLower, excess * loaded);
      }
    }
    lower = Math.min(0.23, lower);
    // Keep the loaded foot within reach. Near toe-off and in flight the
    // knees may extend briefly without pulling the hips down in one frame.
    hipOffset = fresh
      ? lower
      : Math.max(
          Math.min(0.23, midstanceLower) - 0.018,
          damp(hipOffset, lower, lower > hipOffset ? 28 : 15, frame.dt),
        );
    pelvis!.position.y -= hipOffset;
    for (const foot of feet) {
      const outward = foot.side * (0.13 + 0.05 * frame.brake);
      // Ease the free knee near full extension. Restore exact reach before landing.
      const softness = foot.swing
        ? 0.105 * foot.stair * (1 - smoothstep(foot.progress, 0.72, 0.98))
        : 0;
      const ankle = foot.ik.solve(foot.goal, foot.rotation, lateral, outward, softness);
      if (ankle.distanceToSquared(foot.goal) < 0.008 ** 2) continue;
      // A reach limit can pull the toe across a nosing. Re-evaluate the
      // same sole at the displaced contact before drawing the boot.
      offset.subVectors(ankle, foot.goal);
      const { x, y, z } = foot.sole;
      let lift = 0;
      for (const { at } of foot.outline) {
        lift = Math.max(
          lift,
          ground(x + offset.x + at.x, z + offset.z + at.z) - y - offset.y - at.y,
        );
      }
      if (lift > 0.004) {
        foot.goal.copy(ankle);
        foot.goal.y += lift + soleClearance;
        foot.ik.solve(foot.goal, foot.rotation, lateral, outward);
      }
    }
  }
  return { reset, pose };
}
