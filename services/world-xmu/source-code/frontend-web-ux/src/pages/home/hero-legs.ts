import * as T from "three";
import { groundLevel, type Game } from "./game";
import type { HeroGait } from "./hero-gait";
import { legIK } from "./hero-leg-ik";
import { libraryLocal, libraryPoint } from "./library-frame";
import { library, libraryHeight, libraryProfile } from "./library-steps";
import { terrainHeight } from "./relief";
import type { Support } from "./walk-surfaces";

// The metal strips on the library steps extend 26.5 mm past the stone.
// Include their full width when choosing a support for either walker.
const outwardX = Math.sin(library.yaw);
const outwardZ = Math.cos(library.yaw);
const overhang = 0.0265;
// On the shorter treads the heel should land within one step of the hips
// before the rear toe rolls over the projecting strip.
const lowerRun = (library.lower.first - library.upper.first) / library.lower.count;

export function libraryTreadAt(x: number, z: number, offset = 0) {
  const step = libraryHeight(
    x + (offset - overhang) * outwardX,
    z + (offset - overhang) * outwardZ,
  );
  // The last step stands proud of the landing. Keep its back edge in place.
  if (step !== undefined && step === library.base + 2)
    return max(step, libraryHeight(x + offset * outwardX, z + offset * outwardZ) ?? step);
  return step;
}

// Long greaves can meet the next riser even after both soles have cleared
// it. Only walkers on this flight need these rigid contact points. Cache
// them in joint space, independent of the pose when the stairs stream in.
function stairClearance(model: T.Group) {
  type Vertex = {
    point: T.Vector3;
    sole: boolean;
    links: Vertex[];
    y: number;
    v: number;
    floor: number;
  };
  const parts: { bone: T.Object3D; points: Vertex[] }[] = [];
  const { steps, base } = libraryProfile();
  // Rendering stores each metal strip's world position in a Float32
  // instance matrix. Clear both its rounded front and the analytic edge.
  const fronts = new Map(
    steps.map(({ front, top }) => {
      const { x, z } = libraryPoint(0, front);
      const packed = libraryLocal(Math.fround(x), Math.fround(z)).v;
      return [
        base + top,
        { edge: front + overhang, outer: max(front, packed) + overhang },
      ] as const;
    }),
  );
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh)) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) return;
    const { bones, boneInverses } = mesh.skeleton;
    const joints = bones.map((bone, i) =>
      /^(Boot|Shin)_[LR]$/.test(bone.name)
        ? {
            bone,
            local: boneInverses[i]!,
            unique: new Map<string, Vertex>(),
          }
        : undefined,
    );
    const vertices: Vertex[] = [];
    for (let i = 0; i < position.count; i++) {
      for (let c = 0; c < 4; c++) {
        const joint = joints[skinIndex.getComponent(i, c)];
        if (!joint || skinWeight.getComponent(i, c) < 0.8) continue;
        const p = new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix);
        // Classify soles in bind space, before the heel starts rolling.
        const sole = joint.bone.name.startsWith("Boot") && p.y < toeCapHeight;
        p.applyMatrix4(joint.local);
        const key = p.x + "," + p.y + "," + p.z;
        let vertex = joint.unique.get(key);
        if (!vertex) {
          vertex = { point: p, sole, y: 0, v: 0, floor: 0, links: [] };
          joint.unique.set(key, vertex);
        }
        vertices[i] = vertex;
      }
    }
    // A sloping plate can straddle the strip even when every vertex is clear.
    // Cache its edges along with the contact points, including open borders.
    const index = mesh.geometry.index;
    const vertex = (i: number) => vertices[index ? index.getX(i) : i];
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = vertex(i + j),
          b = vertex(i + ((j + 1) % 3));
        if (a && b) {
          if (!a.links.includes(b)) a.links.push(b);
          if (!b.links.includes(a)) b.links.push(a);
        }
      }
    }
    for (const joint of joints) {
      if (joint?.unique.size) parts.push({ bone: joint.bone, points: [...joint.unique.values()] });
    }
  });
  const p = new T.Vector3();
  return (offset: number, adjustment?: number, rim = false) => {
    let onEdge = false;
    let supported = false;
    let gap = Infinity;
    let boot = Infinity;
    for (const { bone, points } of parts) {
      // Refresh after the final IK trial as well as at the start of a search.
      if (!offset || rim) bone.updateWorldMatrix(true, false);
      for (const sample of points) {
        const { point, sole } = sample;
        p.copy(point).applyMatrix4(bone.matrixWorld);
        const y =
          libraryTreadAt(p.x, p.z, offset) ??
          terrainHeight(p.x + offset * outwardX, p.z + offset * outwardZ);
        if (rim) {
          sample.floor = y;
          sample.y = p.y;
          sample.v = libraryLocal(p.x, p.z).v + offset;
        }
        const clearance = p.y - y;
        gap = min(gap, clearance);
        if (!sole) continue;
        boot = min(boot, clearance);
        if (rim) continue;
        // A heel beside the vertical face cannot bear weight there.
        // Check for a surface below it, including the raised 4 mm strip.
        if (adjustment !== undefined && !supported) {
          const height = clearance + adjustment;
          if (height < 0.025) supported = true;
          else if (height < 0.025 + 0.004) {
            const v = libraryLocal(p.x, p.z).v + offset;
            supported = libraryProfile().steps.some((s) => abs(v - s.front) <= overhang);
          }
        }
        if (adjustment !== undefined && !onEdge && clearance > stepHeight && clearance < 0.22) {
          // The strip rises 4 mm. A shoe 18 mm past its edge and at
          // most 12 mm above or below its top is within 22 mm of it.
          const edge = libraryTreadAt(p.x, p.z, offset - 0.018);
          onEdge = edge !== undefined && abs(p.y + adjustment - edge - 0.004) <= 0.012;
        }
      }
    }
    // At the chosen contact, intersect each crossing edge with the top and
    // front planes of the strip. Allow half a millimetre above the metal.
    let retreat = 0;
    let raise = 0;
    if (rim && adjustment !== undefined) {
      for (const { points } of parts) {
        for (const a of points) {
          const top = a.floor + 0.0045 - adjustment;
          if (a.y <= top) continue;
          for (const b of a.links) {
            if (b.floor >= a.floor || b.y >= top) continue;
            // The lower endpoint may be past the analytic tread but still
            // inside the rounded strip. Test the crossing at the tread,
            // then clear the farther of the two edges.
            const strip = fronts.get(a.floor);
            if (!strip || a.v > strip.outer || b.v <= strip.edge) continue;
            const front = strip.outer;
            retreat = max(retreat, front - lerp(a.v, b.v, (a.y - top) / (a.y - b.y)));
            raise = max(raise, top - lerp(a.y, b.y, min(1, (front - a.v) / (b.v - a.v))));
          }
        }
      }
    }
    return { gap, boot, onEdge, supported, retreat, raise };
  };
}

// A trailing boot may still need support after the hips reach the road.
export function onLibraryFlight(x: number, z: number, level: number) {
  const { u, v } = libraryLocal(x, z);
  if (v < -library.door || v > library.start) return false;
  if (v > library.lower.first) {
    // Finish the stride on the sloping apron between the first step
    // and the directory stop, even when packet heights are smoothed.
    return abs(u) < library.lower.halfWidth + 0.75 && abs(terrainHeight(x, z) - level) < 0.36;
  }
  const step = libraryHeight(x, z);
  return step !== undefined && abs(step - level) < 0.36;
}

export type FootGround = ((x: number, z: number) => number) & {
  stair?: Support["deck"];
  decline?: boolean;
  library?: boolean;
  walks?: Game["walks"];
};

export function heroFootGround(game: Game): FootGround {
  const support = game.footSupport;
  const height = support?.y ?? game.height;
  const floor = support?.floor ?? 0;
  const walks = game.walks;
  if (game.underground) return () => height;
  if (game.onRoof)
    return (x, z) => {
      const y = game.roofSurface?.(x, z) ?? height;
      return abs(y - height) <= 0.34 ? y : height;
    };
  if (game.onFootbridge) return (x, z) => game.footbridge?.deck(x, z)?.y ?? height;
  // At a crossing stay on the walked level, including the lower span.
  if (game.onBridge) return (x, z) => game.bridges?.sample(x, z, height)?.y ?? height;
  const flight = !support && onLibraryFlight(game.player.x, game.player.z, height);
  const ground: FootGround = (x, z) => {
    // On descent a trailing heel pivots on the overhanging strip.
    // Uphill, aim the swing at the stone before checking the whole boot.
    if (ground.decline) {
      const step = libraryTreadAt(x, z);
      if (step !== undefined && abs(step - height) < 0.76) return step;
    }
    const surface = walks?.sample(x, z, floor);
    if (surface && abs(surface.y - height) < 0.73) return surface.y;
    const connected = support && walks?.sample(x, z, floor, height);
    if (connected) return connected.y;
    if (floor > 1) return height;
    const terrain = game.pavementHeight(x, z) ?? groundLevel(x, z);
    return abs(terrain - height) < 0.76 ? terrain : height;
  };
  if (support?.deck.count) ground.stair = support.deck;
  ground.library = flight;
  ground.decline = flight && cos(game.player.yaw + library.yaw) < -0.85;
  ground.walks = walks;
  return ground;
}

const { clamp, damp, lerp, smoothstep } = T.MathUtils;
const { max, min, abs, hypot, sin, cos, atan2, exp, sqrt, PI } = Math;
const cycle = PI * 2;
const wrap = (n: number) => n - Math.floor(n);
const signedAngle = (n: number) => atan2(sin(n), cos(n));
const mixYaw = (a: number, b: number, weight: number) => a + signedAngle(b - a) * weight;
const xAxis = new T.Vector3(1, 0, 0);
const soleClearance = 0.008;
const soleThickness = 0.025;
const landingRun = 0.56;
const stepHeight = 0.085;
const heelLiftSpeed = 3.1;
const sillDrop = 0.245;
const toeCapHeight = 0.06;
const maxToeYaw = 0.33;
const pivotLanding = 0.1;
const lockLanding = 0.87;
const stairProbeDistances = [0.075, 0.15, 0.24];
const treadOffsets = [0.055, 0.1, 0.145, 0.19];
const restartOffsets = [0.035, -0.035, 0.07, -0.07, 0.105, -0.105, 0.14, -0.14];

function steadySweep(progress: number, ease: number) {
  // Spend most of the swing at a steady world speed and ease at contact.
  if (progress < ease) return progress ** 2 / (2 * ease * (1 - ease));
  if (progress > 1 - ease) return 1 - (1 - progress) ** 2 / (2 * ease * (1 - ease));
  return (progress - ease / 2) / (1 - ease);
}

function approachContact(sole: T.Vector3, x: number, z: number, limit: number) {
  const travel = hypot(sole.x - x, sole.z - z);
  if (travel <= limit) return;
  sole.x = lerp(x, sole.x, limit / travel);
  sole.z = lerp(z, sole.z, limit / travel);
}

function legBones(hero: T.Group, side: "L" | "R") {
  const thigh = hero.getObjectByName("Thigh_" + side);
  const shin = hero.getObjectByName("Shin_" + side);
  const boot = hero.getObjectByName("Boot_" + side);
  if (thigh && shin?.parent === thigh && boot?.parent === shin) return { thigh, shin, boot };
}

// Armour can extend past both ends of the nominal sole. Measure once
// while the skinned boots are still in bind pose.
function bootBounds(
  hero: T.Group,
  boot: T.Object3D,
  shin: T.Object3D,
  inverse: T.Matrix4,
  centre: T.Vector3,
  side: number,
) {
  // Use only the inward edge of the greave. Large fins and plates on
  // the outside of a shin do not require a wider stance.
  const ankle = boot.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
  const knee = shin.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
  let guard = 0;
  let guardHeight = 0.6;
  // The raised shell can hit a step, but it does not move the sole's
  // pivot on flat ground. Keep the two sets of extents separate.
  let front = 0,
    back = 0,
    halfWidth = 0,
    capFront = 0,
    capBack = 0,
    capWidth = 0;
  const transform = new T.Matrix4();
  const point = new T.Vector3();
  hero.traverse((node) => {
    if (!(node instanceof T.SkinnedMesh)) return;
    const joint = node.skeleton.bones.findIndex((bone) => bone === boot);
    const calf = node.skeleton.bones.findIndex((bone) => bone === shin);
    const vertices = node.geometry.getAttribute("position");
    const joints = node.geometry.getAttribute("skinIndex");
    const weights = node.geometry.getAttribute("skinWeight");
    if (joint < 0 || !vertices || !joints || !weights) return;
    transform.multiplyMatrices(inverse, node.matrixWorld);
    for (let i = 0; i < vertices.count; i++) {
      let weight = 0,
        shinWeight = 0;
      for (let c = 0; c < 4; c++) {
        const index = joints.getComponent(i, c);
        if (index === joint) weight += weights.getComponent(i, c);
        else if (index === calf) shinWeight += weights.getComponent(i, c);
      }
      if (weight < 0.8 && shinWeight < 0.8) continue;
      point.fromBufferAttribute(vertices, i).applyMatrix4(transform);
      if (shinWeight >= 0.8) {
        const t = clamp((point.y - ankle.y) / max(0.001, knee.y - ankle.y), 0, 1);
        const inward = side * (lerp(ankle.x, knee.x, t) - point.x);
        if (inward > guard) {
          guard = inward;
          guardHeight = t;
        }
        continue;
      }
      if (point.y >= toeCapHeight) continue;
      capFront = max(capFront, point.z - centre.z);
      capBack = max(capBack, centre.z - point.z);
      capWidth = max(capWidth, abs(point.x - centre.x));
      if (point.y >= soleThickness) continue;
      front = max(front, point.z - centre.z);
      back = max(back, centre.z - point.z);
      halfWidth = max(halfWidth, abs(point.x - centre.x));
    }
  });
  return { front, back, halfWidth, capFront, capBack, capWidth, guard, guardHeight };
}

function footRig(
  hero: T.Group,
  bones: NonNullable<ReturnType<typeof legBones>>,
  inverse: T.Matrix4,
  basis: T.Quaternion,
  side: number,
) {
  const { thigh, shin, boot } = bones;
  const hip = thigh.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
  const ankle = boot.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
  const flat = boot.getWorldQuaternion(new T.Quaternion()).premultiply(basis);
  // Both soles sit at y=0 in bind pose. Their measured length and the
  // distance from the ankle to the sole centre scale with the boot height.
  const longBoot = ankle.y > 0.12;
  const nominalToe = longBoot ? 0.127 : 0.101;
  const forefoot = longBoot ? 0.043 : 0.041;
  const ankleToSole = new T.Vector3(0.004 * side, -ankle.y, forefoot);
  const measured = bootBounds(hero, boot, shin, inverse, ankle.add(ankleToSole), side);
  const toe = max(nominalToe, measured.front + 0.004);
  const heel = max(longBoot ? 0.117 : 0.095, measured.back + 0.004);
  const width = max(longBoot ? 0.079 : 0.064, measured.halfWidth);
  const heelCorner = max(0.76 * heel, measured.capBack);
  // Keep the larger footprint for choosing a tread. A short shoe rolls
  // on its own forefoot, with a small allowance for the rounded toe.
  const rollToe = measured.front ? min(toe, measured.front + 0.012) : toe;
  const toeCorner = max((toe > nominalToe ? 0.94 : 0.82) * rollToe, measured.capFront);
  const cornerWidth = max(0.65 * width, measured.capWidth);
  const outline = [
    [0, -heel],
    [-cornerWidth, -heelCorner],
    [cornerWidth, -heelCorner],
    [-width, 0],
    [width, 0],
    [-cornerWidth, toeCorner],
    [cornerWidth, toeCorner],
    [0, rollToe],
  ] as const;
  return {
    thigh,
    ik: legIK(thigh, shin, boot),
    guard: measured.guard,
    guardHeight: measured.guardHeight,
    bones: [thigh, shin, boot].map((bone) => ({ bone, base: bone.quaternion.clone() })),
    side,
    // Some suits are exported in a broad A-pose. A moving shoe tracks the
    // hip, not the outstretched ankle of that pose.
    spread: max(width + 0.012, abs(hip.x) + 0.008),
    toe,
    rollToe,
    contactToe: measured.front ? min(rollToe, measured.front + 0.006) : rollToe,
    toeAxis: rollToe,
    downhill: false,
    heel,
    width,
    radius: hypot(max(heel, toe, heelCorner, toeCorner), cornerWidth) + 0.018,
    outline: outline.map(([u, v]) => ({ u, v, at: new T.Vector3(), ground: 0 })),
    flat,
    ankleToSole,
    anchor: new T.Vector3(),
    from: new T.Vector3(),
    landing: new T.Vector3(),
    sole: new T.Vector3(),
    goal: new T.Vector3(),
    lastAnkle: new T.Vector3(),
    lastKneeY: 0,
    lastCentre: new T.Vector3(),
    centreDelta: new T.Vector3(),
    rotation: new T.Quaternion(),
    slope: new T.Quaternion(),
    yaw: 0,
    takeoffYaw: 0,
    landingYaw: 0,
    rock: 0,
    priorRock: 0,
    takeoffRock: 0,
    takeoffPhase: 0,
    progress: 0,
    stair: 0,
    climb: 0,
    locked: false, // Keep the chosen landing until the next swing or reversal.
    swing: false,
    atRest: true,
    fromRest: false,
    settle: 0,
    climbingToRest: false,
    lowering: false,
    settleDuration: 0,
    last: 0,
  };
}

type Foot = ReturnType<typeof footRig>;

// On a steep flight the forefoot acts as a lever. A long toe raises
// the ankle farther as the heel rolls up, leaving less room to bend the knee.
function highStep(foot: Foot, speed: number, deck: FootGround["stair"]) {
  if (!deck || deck.rise <= 0 || speed <= 1.5) return 0;
  const rise = (foot.landing.y - foot.from.y) / deck.rise;
  const lever = smoothstep(foot.rollToe / foot.ik.reach, 0.17, 0.19);
  return lever * smoothstep(rise, 1.8, 2.2) * smoothstep(speed, 1.5, 1.8);
}

function uphillReach(foot: Foot, heading: number, s: number, c: number, reach = 0) {
  const sx = sin(heading),
    sz = cos(heading);
  const along = s * sx + c * sz;
  const side = c * sx - s * sz;
  for (const { u, v } of foot.outline) reach = max(reach, u * side - v * along);
  return reach;
}

// A planted boot may overhang the lower step, but no corner can
// rest on the riser. Project its full span onto the uphill direction.
function clearsRiser(
  foot: Foot,
  p: T.Vector3,
  heading: number,
  ground: FootGround,
  d = ground.stair,
  allowance = 0.06,
  margin = soleThickness,
  reach = 0,
) {
  if (!d || d.arc) return true;
  reach = uphillReach(foot, heading, d.s, d.c, reach);
  return (
    ground(p.x - d.s * (reach + margin), p.z - d.c * (reach + margin)) <=
    ground(p.x, p.z) + allowance
  );
}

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
  const rise = abs(toe - heel);
  if (rise >= tolerance) return false;
  if (rise > 0.04 && abs(toe + heel - 2 * ground(x, z)) > 0.035) return false;
  if (!ground.stair) return true;
  const left = ground(x + sz * foot.width, z - sx * foot.width);
  const right = ground(x - sz * foot.width, z + sx * foot.width);
  return max(toe, heel, left, right) - min(toe, heel, left, right) < tolerance;
}

export function heroLegs(hero: T.Group, { interpolated = false } = {}) {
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
  let onSteps = false;
  let braced = false;
  let lastLift = 0,
    lastRetreat = 0,
    lastRaise = 0,
    lastShift = 0;
  let bootClearance: ReturnType<typeof stairClearance> | undefined;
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
  const roll = new T.Quaternion();
  const inverseSlope = new T.Quaternion();
  const clearance = max(...feet.map((f) => f.spread + f.width)) + 0.035;
  const border = new T.Vector3();
  let edge: Support["deck"] | undefined;
  let adjusted = false;
  let planted = false;
  let level = 0;
  let hipOffset = 0;
  let setback = 0;
  let stairLoad = 0;
  let lastPhase = 0;
  let advanced = false;
  let idle = 0;
  let pivotSide = 0;
  let delayed: Foot | undefined;
  const plant = new T.Vector3();

  function reset() {
    if (!adjusted) {
      planted = false;
      return;
    }
    pelvis!.position.copy(pelvisBase);
    for (const foot of feet) for (const { bone, base } of foot.bones) bone.quaternion.copy(base);
    adjusted = false;
  }
  function fitTread(
    foot: Foot,
    target: T.Vector3,
    heading: number,
    ground: FootGround,
    walking = false,
  ) {
    target.y = ground(target.x, target.z);
    const sx = sin(heading);
    const sz = cos(heading);
    const deck = ground.stair;
    // The terrain behind a doorway can be much lower than the landing.
    // Keep the predicted boot on the sill when the back wall cuts the stride short.
    if (!deck && ground.walks && origin.y - target.y > sillDrop) {
      const sill = ground.walks.sample(origin.x, origin.z, 0, origin.y)?.deck;
      if (
        sill?.floor === 0 &&
        !sill.roof &&
        !sill.count &&
        !sill.gradient &&
        !sill.outline &&
        !sill.arc &&
        !sill.oval
      ) {
        const x = target.x - sill.x,
          z = target.z - sill.z;
        const back = x * sill.s + z * sill.c + sill.depth;
        const across = x * sill.c - z * sill.s;
        if (back < 0 && abs(across) < sill.half && !ground.walks.sample(target.x, target.z)) {
          const step = min(sill.depth, foot.toe) - back;
          target.x += step * sill.s;
          target.z += step * sill.c;
          target.y = ground(target.x, target.z);
        }
      }
    }
    // A walker starting at the foot of the library stairs can already
    // reach the first tread. Rest the forefoot there instead of moving
    // both boots back on the sloping pavement.
    if (!interpolated && ground.library && sx * outwardX + sz * outwardZ < -0.85) {
      const edge = libraryLocal(target.x, target.z).v - library.lower.first;
      if (edge >= 0 && edge < foot.toe) {
        target.x -= (edge + overhang) * outwardX;
        target.z -= (edge + overhang) * outwardZ;
        target.y = ground(target.x, target.z);
        return;
      }
    }
    // Registered straight stairs give the search direction even when the
    // boot is across a nosing. Test the sides as well as heel and toe.
    const dx = deck && !deck.arc ? deck.s : sx;
    const dz = deck && !deck.arc ? deck.c : sz;
    if (!fitsTread(ground, foot, target.x, target.z, sx, sz, 0.092)) {
      const toe = ground(target.x + sx * foot.toe, target.z + sz * foot.toe);
      const heel = ground(target.x - sx * foot.heel, target.z - sz * foot.heel);
      const sign = Math.sign(toe - heel) || 1;
      search: for (const distance of treadOffsets) {
        for (const side of [sign, -sign]) {
          const x = target.x + dx * distance * side;
          const z = target.z + dz * distance * side;
          if (!fitsTread(ground, foot, x, z, sx, sz, 0.065)) continue;
          // A long toe can hang off the back of a landing. Do not trade
          // this tread for terrain below the doorway when fitting the heel.
          const y = ground(x, z);
          if (target.y - y > sillDrop) continue;
          target.set(x, y, z);
          break search;
        }
      }
    }
    // The airborne heel can reach the next step before the body
    // enters the flight. Check the actual tread when committing the plant.
    const landing =
      deck ??
      (target === foot.landing
        ? ground.walks?.sample(target.x, target.z, 0, target.y)?.deck
        : undefined);
    if (landing?.count && !landing.arc) {
      // A descending boot can be longer than the step. Allow the toe
      // to overhang and make room for the heel on the lower tread.
      const { run } = landing;
      const rise = target === foot.landing ? target.y - foot.from.y : 0;
      // While the hips are still on the takeoff tread, a slow step
      // cannot reach two risers down. Land on the intervening tread and
      // fit the heel there. Once the hips descend, allow the full stride.
      const fromUpper =
        walking && rise < 0 && ground(origin.x, origin.z) >= foot.from.y - stepHeight;
      if (fromUpper && rise < -1.5 * landing.rise) {
        target.x -= landing.s * run;
        target.z -= landing.c * run;
        target.y = ground(target.x, target.z);
      }
      // A long boot may need more than half the tread to clear the next
      // riser. Keep the heel on this step while making room for the toe.
      const room = min(foot.radius + soleThickness, run * 0.75);
      // The sloping approach can make the first rise look shorter or
      // taller than one step. Leave room for the whole shoe either way.
      const reach =
        rise < -stepHeight || (walking && interpolated && !deck)
          ? room
          : rise > stepHeight
            ? max(run * 0.4, walking && !interpolated ? room : 0)
            : 0;
      // Leave room for the shin above the toe on ascent.
      const margin =
        walking && !interpolated && rise > stepHeight
          ? max(soleThickness, foot.rollToe * 0.18, foot.rollToe - foot.ik.reach * 0.15)
          : soleThickness;
      const increment = 0.028;
      // The shin can still turn over the heel after the landing locks.
      // Reserve the boot's turning radius without stepping past the tread.
      const radius = fromUpper && foot.fromRest ? min(foot.radius, run - margin - increment) : 0;
      for (let moved = 0; moved <= reach; moved += increment) {
        if (clearsRiser(foot, target, heading, ground, landing, 0.06, margin, radius)) break;
        target.x += landing.s * increment;
        target.z += landing.c * increment;
        target.y = ground(target.x, target.z);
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
    target.copy(origin).addScaledVector(lateral, foot.side * foot.spread);
    target.x += direction.x * ahead;
    target.z += direction.z * ahead;
    fitTread(foot, target, heading, ground);
  }

  function fitRestingFoot(
    foot: Foot,
    target: T.Vector3,
    heading: number,
    ground: FootGround,
    nearest = false,
  ) {
    // A long toe can reach the first riser from the pavement.
    const ahead = foot.toe + toeCapHeight;
    const deck =
      ground.stair ??
      ground.walks?.sample(
        target.x + sin(heading) * ahead,
        target.z + cos(heading) * ahead,
        0,
        target.y,
      )?.deck;
    if (!deck?.count || deck.arc) return;
    // When a foot is about to take the load, use the nearest support
    // on either side of the lip. A resting foot can settle downhill.
    const allowance = nearest ? 0.035 : 0.06;
    if (!clearsRiser(foot, target, heading, ground, deck, allowance)) {
      for (const distance of nearest ? restartOffsets : treadOffsets) {
        offset.set(target.x + deck.s * distance, 0, target.z + deck.c * distance);
        if (!clearsRiser(foot, offset, heading, ground, deck, allowance)) continue;
        target.set(offset.x, ground(offset.x, offset.z), offset.z);
        break;
      }
    }
    return deck;
  }

  function toePivot(
    foot: Foot,
    ground: FootGround,
    base: number,
    back: number,
    dx: number,
    dz: number,
  ) {
    const toe = foot.rollToe;
    if (foot.swing || !foot.downhill) return toe;
    // Facing downhill, the toe may already extend over the lower tread.
    // Rock about the last supported part of the sole, allowing for the lip.
    const { x, z } = foot.sole;
    // The paving can slope up to within a few centimetres of the
    // final tread. Keep the pivot on the tread until the sole clears it.
    // A late position update can put the sole centre over the edge
    // while the heel still bears weight on the upper tread.
    const lip = max(base, back) - soleThickness;
    if (ground(x + dx * toe, z + dz * toe) >= lip) return toe;
    let near = base < lip ? -foot.heel : 0,
      far = toe;
    for (let i = 0; i < 5; i++) {
      const mid = (near + far) / 2;
      if (ground(x + dx * mid, z + dz * mid) >= lip) near = mid;
      else far = mid;
    }
    // Roll about the supported side on the first short step so
    // that the heel can unload without the toe tipping off the strip.
    if (
      !interpolated &&
      ground.decline &&
      foot.atRest &&
      !idle &&
      libraryLocal(x, z).v > library.upper.first
    )
      return near;
    // When a visitor rolls onto the toe cap, keep the pivot inside
    // the tread. Ease it back out as support retreats to the heel.
    const edge = min(toe, far + 0.012);
    return interpolated && ground.stair
      ? lerp(edge, near - soleClearance, smoothstep(near, 0, toe - toeCapHeight))
      : edge;
  }

  // The sole, the ankle and the outline have to roll about the same point.
  function rollBoot(
    foot: Foot,
    rock: number,
    ground: FootGround,
    base = ground(foot.sole.x, foot.sole.z),
  ) {
    const { slope, outline, rollToe, yaw } = foot;
    foot.rock = rock;
    roll.setFromAxisAngle(xAxis, rock);
    foot.rotation.copy(slope).multiply(roll).multiply(foot.flat);
    // The toe cap probes the riser. When the heel is high the rounded
    // tip bears weight on the forefoot, inside the cap's longer outline.
    // On a slope the rear boot may still support the walker on its
    // rounded toe while the other boot finishes its swing. The library
    // checks the local boot mesh against its nosings separately.
    const contactToe =
      foot.downhill || (!ground.stair && foot.atRest && (interpolated || !ground.library))
        ? lerp(rollToe, foot.contactToe, smoothstep(rock, 0.42, 0.75))
        : rollToe;
    const pivot = rock > 0 ? min(foot.toeAxis, contactToe) : -foot.heel;
    // The front trim on a stone tread protrudes past its walkable
    // plane. Probe uphill by the lip before the boot can overlap it.
    const step = ground.stair;
    const rimDepth = step && !step.arc ? 0.005 : 0;
    const x = foot.sole.x - (step?.s ?? 0) * rimDepth;
    const z = foot.sole.z - (step?.c ?? 0) * rimDepth;
    // The upper rim of a tilted sole reaches a riser before its bottom edge.
    const rim = rock > 0 && pivot < contactToe ? 0 : toeCapHeight * sin(rock);
    // When the cap is against a riser, keep its front edge still as
    // the heel rises. Otherwise the ankle snaps up onto the next step.
    const probe = foot.toe + toeCapHeight;
    // Keep the toe tucked between risers during a long uphill swing.
    // On a restart the first tread can come under the body before
    // the raised toe clears it. Keep the tuck through that transfer.
    const spanning =
      (interpolated || (foot.fromRest && base - foot.from.y < stepHeight)) &&
      foot.swing &&
      step &&
      foot.landing.y - foot.from.y > 2 * step.rise &&
      foot.landing.y > base + stepHeight;
    const tuck =
      rim > 0 &&
      (step ||
        foot.stair > 0.05 ||
        (!interpolated && foot.atRest) ||
        stairLoad > 0.05 ||
        (foot.swing && foot.landing.y - foot.from.y > stepHeight)) &&
      (foot.climb > 0 ||
        spanning ||
        ground(x + sin(yaw) * probe, z + cos(yaw) * probe) > base + 0.06)
        ? rim
        : 0;
    let low = base,
      high = base;
    for (const point of outline) {
      const { u, v, at } = point;
      at.set(u, 0, (v === rollToe ? contactToe : v) - pivot).applyQuaternion(roll);
      at.z += pivot + (v * rim > 0 ? rim : 0) - tuck;
      at.applyQuaternion(slope);
      point.ground = ground(x + at.x, z + at.z);
      low = min(low, point.ground);
      high = max(high, point.ground);
      base = max(base, point.ground - at.y);
    }
    // The lowest point over an upper tread can lie between two probes
    // when the shoe rolls across the nosing. Find that contact on either side.
    // Near the foot of a flight the sloping pavement can come within
    // a few centimetres of the last tread, especially across a wide toe.
    const minDrop = foot.downhill || (step && !step.arc) ? soleThickness : 0.06;
    if (high - low > minDrop) {
      for (let i = 1; i <= 4; i++) {
        const a = outline[i]!;
        const b = outline[i + 2]!;
        const top = max(a.ground, b.ground);
        if (abs(a.ground - b.ground) < minDrop || top - min(a.at.y, b.at.y) <= base) continue;
        let up = a.ground > b.ground ? 0 : 1;
        let down = 1 - up;
        for (let j = 0; j < 4; j++) {
          const t = (up + down) / 2;
          const height = ground(x + lerp(a.at.x, b.at.x, t), z + lerp(a.at.z, b.at.z, t));
          if (height >= top - 0.01) up = t;
          else down = t;
        }
        base = max(base, top - lerp(a.at.y, b.at.y, down));
      }
    }
    const goal = foot.goal.copy(foot.ankleToSole).multiplyScalar(-1);
    goal.z -= pivot;
    goal.applyQuaternion(roll);
    goal.z += pivot - tuck;
    goal.applyQuaternion(slope);
    // When rolling around a heel the outer sole already clears the lip.
    // Leave a smaller gap so the heel still bears weight over the trim.
    const heelPivot =
      step && !interpolated && foot.atRest && foot.downhill && pivot < 0 && rock > 0;
    goal.y += heelPivot ? 0.003 : soleClearance;
    return base;
  }
  function constrainStep(
    foot: Foot,
    { dt, speed, walk }: HeroGait,
    ground: FootGround,
    heading: number,
    turning: number,
    fresh: boolean,
    previousX: number,
    previousZ: number,
  ) {
    const { sole, atRest, side: footSide, width } = foot;
    // Travel can reverse in one tick while the body is still turning.
    // Retire a contact on the wrong side of the hips, and keep the recovery
    // leg close until the new heading catches up with the velocity.
    const travel = turning && !fresh ? hypot(sole.x - previousX, sole.z - previousZ) : 0;
    // A final approach limited by turn rate can strand the heel over
    // the previous tread just as the foot starts to support the hips.
    const steppingDown =
      foot.locked && !atRest && ground.stair && foot.from.y - foot.landing.y > stepHeight;
    const limit = (2 * speed + 1) * dt + (steppingDown ? min(width, 2.5 * dt) : 0);
    const redirecting = turning * travel > limit;
    if (redirecting) {
      sole.x = lerp(previousX, sole.x, limit / (turning * travel));
      sole.z = lerp(previousZ, sole.z, limit / (turning * travel));
    }
    const dx = sole.x - origin.x;
    const dz = sole.z - origin.z;
    const side = footSide * (dx * lateral.x + dz * lateral.z);
    const along = dz * lateral.x - dx * lateral.z;
    // Leave room to pivot around the planted heel, but do not let the
    // hips turn past either foot when setting off in the opposite direction.
    const pivoting = footSide === pivotSide;
    // A boot pointing across the other leg needs room to pass on a
    // downhill turn. Widen only the swing, tapering back to the landing.
    const arc =
      interpolated && walk === 1 && steppingDown && foot.swing
        ? sin(PI * foot.progress) *
          smoothstep(turning, 0.12, 0.5) *
          (feet.some((f) => f.atRest) ? 1.5 : 1)
        : 0;
    const across = clamp(
      side,
      atRest ? width * 0.55 : width * (1 + 0.9 * arc),
      pivoting ? 0.235 : foot.spread + 0.082,
    );
    const range = foot.ik.reach * (1 - (pivoting || steppingDown ? 0.34 : 0.54) * turning);
    const pivot = atRest ? smoothstep(abs(signedAngle(foot.yaw - heading)), 0.55, 1.22) : 0;
    const stride = clamp(along, -0.83 * range, 0.65 * range) * (1 - 0.75 * pivot);
    if (redirecting || across !== side || stride !== along) {
      sole.x = origin.x + footSide * across * lateral.x - stride * lateral.z;
      sole.z = origin.z + footSide * across * lateral.z + stride * lateral.x;
      // Keep approaching the landing instead of pinning the heel halfway over the riser.
      const atRiser = steppingDown && redirecting && !clearsRiser(foot, sole, foot.yaw, ground);
      if (!foot.swing && !foot.settle && !atRiser) {
        foot.anchor.copy(sole);
        foot.anchor.y = ground(sole.x, sole.z);
      }
    }
    foot.yaw = heading + clamp(signedAngle(foot.yaw - heading), -maxToeYaw, maxToeYaw);
  }

  function frameFoot(
    foot: Foot,
    frame: HeroGait,
    phase: number,
    stance: number,
    heading: number,
    fresh: boolean,
    active: boolean,
    resuming: boolean,
    gradeAhead: number,
    pelvisY: number,
    ground: FootGround,
  ) {
    const { dt, weight, speed, cadence, walk, jog, sprint, turn, brake, support } = frame;
    const deck = ground.stair;
    foot.climbingToRest = false;
    const {
      sole,
      anchor,
      landing: target,
      from,
      width,
      heel,
      toe: toeLength,
      rollToe,
      goal,
      last,
      ik,
      side: footSide,
      outline,
    } = foot;
    // Count the heel when testing whether the late swing can land this
    // frame. Hold only this foot at heel strike until its phase wraps.
    const catchUp = interpolated && !deck && sprint < 0.5;
    if (!catchUp || fresh || (delayed === foot && phase < 0.5)) delayed = undefined;
    else if (
      delayed === foot &&
      (!foot.swing || (walk === 1 && sole.distanceTo(target) < 5.5 * dt + heel))
    )
      phase = 0;
    const wasPlanted = !foot.swing && !foot.settle;
    const pausedSwing = interpolated && foot.swing && phase === last;
    foot.priorRock = foot.rock;
    const previousYaw = foot.yaw;
    const previousX = sole.x;
    const previousZ = sole.z;
    const previousY = sole.y;
    const lead =
      min(
        ik.reach * (0.51 + sprint * 0.05),
        (speed * stance * 0.5) / max(cadence, 0.5),
        // Approaching the next riser too far ahead of the hips can leave
        // the trailing toe unloaded before the forward heel touches down.
        deck
          ? max(toeLength + 0.08, deck.run * 1.2)
          : !interpolated && ground.decline && walk > 0.5
            ? libraryLocal(origin.x, origin.z).v > library.upper.first
              ? lowerRun + soleClearance
              : library.upper.run * 0.5
            : Infinity,
      ) * (frame.strideScale ?? 1);
    const forwardAlignment = sin(heading) * direction.x + cos(heading) * direction.z;
    const redirect = max(
      smoothstep(abs(turn), 0.28, 0.76),
      1 - smoothstep(forwardAlignment, 0.45, 0.92),
    );
    const reversal = frame.reversal ?? 0;
    const steering = foot.atRest ? smoothstep(speed, 2.5, 6) : smoothstep(speed, 0.15, 1.05);
    const turning = max(redirect * steering, reversal);
    const forwardYaw = atan2(direction.x, direction.z);
    const stepYaw =
      heading +
      clamp(signedAngle(forwardYaw - heading), -maxToeYaw, maxToeYaw) * turning +
      footSide * 0.035;
    if (fresh) {
      const stanceOffset = active ? lead * (1 - 2 * min(phase / stance, 1)) : 0;
      placeFoot(foot, anchor, stepYaw, stanceOffset, ground);
      if (interpolated && deck && !active) fitRestingFoot(foot, anchor, stepYaw, ground, true);
      from.copy(anchor);
      target.copy(anchor);
      foot.yaw = foot.takeoffYaw = foot.landingYaw = stepYaw;
      foot.rock = 0;
      foot.swing = false;
      foot.atRest = !active;
      foot.stair = 0;
      foot.settle = 0;
    }
    // Keep an existing swing through a gait blend. When resuming in the
    // final part of a frozen cycle, this foot waits for the next toe-off.
    const behind = (origin.x - anchor.x) * direction.x + (origin.z - anchor.z) * direction.z;
    // At launch both feet start under the hips. Do not pin the trailing
    // boot for another complete stance as the first step accelerates.
    const lastTakeoff = 0.86;
    const pushOff =
      foot.atRest &&
      behind > ik.reach * 0.5 &&
      phase > stance * 0.48 &&
      // A late walking packet can briefly put a visitor into the jog blend.
      // Wait for the other boot to land before releasing the idle anchor.
      ((walk < 0.5 && (!catchUp || walk === 0) && !delayed?.swing) ||
        !feet.some((other) => {
          if (other.swing) return true;
          // A returning shoe above the tread cannot take the load yet.
          if (other === foot || !other.atRest) return false;
          // The other foot is half a cycle ahead. A late update can
          // start its swing in this very frame instead of planting it.
          if (interpolated) return other.settle > 0 && phase + 0.5 <= lastTakeoff;
          return other.settle > 0 || other.sole.y - other.anchor.y > soleThickness;
        }));
    const pivoting = footSide === pivotSide;
    const elapsed = frame.pivotTime ?? 0;
    const swinging = foot.swing;
    const standing =
      pivoting ||
      !active ||
      // When walking resumes, keep the leading shoe loaded until the hips reach its heel.
      (interpolated && walk === 1 && foot.atRest && wasPlanted && behind < -heel) ||
      (swinging ? phase < last : (phase < stance && !pushOff) || phase > lastTakeoff);
    // The hips can turn past the old stance and descend a tread before
    // the next pose. Land in the new direction instead of lifting twice.
    const replant =
      resuming &&
      walk === 1 &&
      deck &&
      !deck.arc &&
      phase < 0.5 &&
      foot.atRest &&
      wasPlanted &&
      anchor.y - pelvisY > stepHeight &&
      cos(previousYaw - heading) < 0;
    if (standing) {
      if (swinging) {
        if (active && !foot.locked && deck && abs(from.y - target.y) > stepHeight) {
          fitTread(foot, target, foot.landingYaw, ground, walk === 1);
          foot.locked = true;
        }
        anchor.copy(active ? target : sole);
        if (active) foot.yaw = foot.landingYaw;
      }
      const landing = swinging && !active;
      foot.swing = false;
      if (!active) foot.atRest = true;
      // At a stop the free foot finishes the step and the other one stays
      // under the load. Pivot in place before the hips have faced fully.
      const turning = abs(turn) * (1 - max(0, footSide * support));
      foot.yaw = mixYaw(foot.yaw, stepYaw, (1 - exp(-dt * 8)) * (0.25 + 0.75 * turning));
      if (!active) {
        const other = feet[0] === foot ? feet[1]! : feet[0]!;
        // When a visitor stops across two risers, leave the leading boot
        // on its tread. The trailing foot can step up under the hips first.
        const ascending = interpolated && !!ground.library && !ground.decline;
        const bearing =
          ascending &&
          walk === 1 &&
          !landing &&
          anchor.y > pelvisY + stepHeight &&
          other.anchor.y < anchor.y - stepHeight;
        // On a long step down the ankle can still be approaching the
        // tread after the requested foot motion has finished.
        const lowering =
          interpolated &&
          ground.library &&
          !landing &&
          other.atRest &&
          other.from.y > other.anchor.y + stepHeight &&
          other.lastAnkle.distanceToSquared(other.goal) > soleClearance ** 2;
        const free = !bearing && !lowering && !other.swing && !other.settle && !other.lowering;
        let settling = foot.settle > 0;
        let correction = 0;
        if (!settling && free && (landing || idle > 0.05)) {
          // A full boot length need not fit on a narrow tread. When
          // facing uphill, allow heel overhang and find the nearest
          // clear place for the forefoot before transferring weight.
          const reach = toeLength + soleThickness;
          const stair =
            deck ??
            ground.walks?.sample(
              origin.x + direction.x * reach,
              origin.z + direction.z * reach,
              0,
              origin.y,
            )?.deck;
          const uphill =
            !interpolated &&
            !!stair?.count &&
            !stair.arc &&
            stair.s * direction.x + stair.c * direction.z < -0.86;
          if (uphill) {
            // On the last riser leave half a forefoot ahead of the hip.
            // A rear anchor one tread too low pulls off before touchdown.
            const ahead =
              stair.top - ground(origin.x, origin.z) < stair.rise * 1.5
                ? rollToe * 0.5
                : min(0.15, stair.run * 0.5);
            candidate
              .copy(origin)
              .addScaledVector(lateral, footSide * foot.spread)
              .addScaledVector(direction, ahead);
            candidate.y = ground(candidate.x, candidate.z);
          } else placeFoot(foot, candidate, stepYaw, footSide * 0.027, ground);
          // The last packet can leave the free boot behind the hips.
          // Catch it on the nearest tread before bringing both feet up.
          const arrival = interpolated && landing && !foot.downhill && deck;
          const lowerFoot = arrival && pelvisY - other.anchor.y > arrival.rise * 1.1;
          if (lowerFoot && offset.subVectors(origin, anchor).dot(direction) > 0.18) {
            candidate.copy(anchor);
            candidate.y = ground(candidate.x, candidate.z);
          }
          // On the library landing the stone starts behind the nosing.
          // Let a returning toe clear both before it takes the load.
          if (ground.library && !ground.decline) {
            // A visitor already samples the projecting strip. Check the
            // toe corners too, or a single probe can catch on the next
            // step and leave the whole boot suspended above this one.
            const probe = interpolated
              ? uphillReach(foot, foot.yaw, outwardX, outwardZ) + soleClearance
              : foot.radius + overhang;
            for (let i = 0; i < 3; i++) {
              const next = ground(candidate.x - outwardX * probe, candidate.z - outwardZ * probe);
              if (next <= candidate.y + stepHeight) break;
              candidate.x += 0.028 * outwardX;
              candidate.z += 0.028 * outwardZ;
              candidate.y = ground(candidate.x, candidate.z);
            }
          }
          const d = fitRestingFoot(foot, candidate, stepYaw, ground, interpolated || uphill);
          correction = anchor.distanceTo(candidate);
          const uneven = correction > 0.008 && d && !clearsRiser(foot, anchor, stepYaw, ground, d);
          // If the front boot is carrying weight on a higher tread, bring
          // the rear foot under the hips first. An interpolated visitor
          // can still be on the approach when the front boot lands.
          const loaded =
            (interpolated &&
              !deck &&
              landing &&
              !foot.downhill &&
              foot.progress > 0.72 &&
              stair?.count &&
              anchor.y - candidate.y > stair.rise &&
              other.anchor.y < candidate.y &&
              offset.subVectors(origin, other.anchor).dot(direction) > ik.reach * 0.6) ||
            (!interpolated &&
              deck &&
              !deck.arc &&
              idle < 0.1 &&
              (anchor.y - candidate.y > stepHeight ||
                correction < soleThickness ||
                (uphill && !uneven && correction <= 0.11)) &&
              previousY - ground(anchor.x - deck.s * width, anchor.z - deck.c * width) <
                stepHeight);
          // A toe over the next riser can already support the rear leg
          // one step above its anchor. Check the actual sole as well.
          const landed = arrival && foot.progress > 0.72 ? ground(anchor.x, anchor.z) : candidate.y;
          const leading =
            arrival &&
            ((lowerFoot &&
              target.y - from.y > stepHeight &&
              candidate.y - other.anchor.y > arrival.rise * 1.1) ||
              (landed - candidate.y > stepHeight &&
                landed - max(other.sole.y, other.anchor.y) > arrival.rise * 1.1));
          // The previous ankle solve may have carried the toe over the lip.
          // Keep that horizontal contact until the other foot catches up.
          if (leading) {
            if (ground(goal.x, goal.z) > pelvisY + stepHeight) {
              anchor.x = goal.x;
              anchor.z = goal.z;
            } else if (anchor.y > max(pelvisY, ground(anchor.x, anchor.z)) + stepHeight) {
              // The heel can hang over the lower tread. Bring the forefoot
              // onto the step before transferring weight to this boot.
              anchor.addScaledVector(direction, toeLength);
            }
          }
          // A reversal in place can leave both heels under the pelvis.
          // Finish the lateral replant at rest, before either foot lifts.
          const narrow =
            !deck &&
            !ground.library &&
            !edge &&
            idle > 0.15 &&
            footSide * offset.subVectors(anchor, origin).dot(lateral) < width &&
            footSide * offset.subVectors(candidate, anchor).dot(lateral) > soleClearance;
          if (!leading && !loaded && (landing || correction > 0.11 || uneven || narrow)) {
            from.copy(anchor);
            target.copy(candidate);
            settling = true;
          }
        }
        if (settling) {
          const climb = target.y - from.y;
          // Give the trailing heel time to clear both risers when the
          // leading boot is already above the hips' supporting tread.
          const stairs = interpolated && deck;
          const above = stairs ? target.y - pelvisY : 0;
          const doubleStep = stairs && above > stepHeight && abs(climb / stairs.rise - 2) < 0.2;
          if (!foot.settle) {
            const crossing =
              doubleStep ||
              (stairs &&
                stairs.top - target.y > stepHeight &&
                above < stepHeight &&
                climb > stairs.rise * 1.1);
            foot.settleDuration = clamp(0.11 + correction * (crossing ? 0.22 : 0.15), 0.14, 0.24);
          }
          // Integrate this frame once. A slow idle frame must not skip
          // the lift or add its time to the next, faster display frame.
          const { settleDuration } = foot;
          // On the sloping pavement a long foot correction can gain
          // height without crossing a riser. Do not pause for a toe lift.
          const onApron =
            interpolated &&
            ground.decline &&
            libraryLocal(target.x, target.z).v > library.lower.first;
          const climbing = climb > 0.055 && !onApron;
          foot.settle += min(dt, settleDuration / 3, climbing ? 1 / 45 : dt);
          // The heel can start just below a higher tread. Lift it before
          // moving it back across the edge to the resting position.
          const liftTime = max(0.052, climb / (doubleStep ? 2.6 : heelLiftSpeed));
          // Clear the edge before swinging forward to the middle tread.
          foot.climbingToRest =
            ascending && climb > stepHeight && other.anchor.y > target.y + stepHeight;
          const start = foot.climbingToRest ? liftTime : climbing ? liftTime * 0.62 : 0;
          const p = smoothstep(foot.settle, start, settleDuration);
          sole.lerpVectors(from, target, p);
          if (climbing) sole.y = lerp(from.y, target.y, min(1, foot.settle / liftTime));
          sole.y += sin(PI * p) * min(0.063, settleDuration * 0.26);
          if (p === 1) {
            foot.settle = 0;
            anchor.copy(target);
          }
        } else sole.copy(anchor);
      } else {
        if (foot.settle > 0) {
          // Movement resumed mid-landing. Find support for the heel,
          // without treating a point in mid-air as a new takeoff.
          anchor.copy(sole);
          if (!interpolated) anchor.y = ground(anchor.x, anchor.z);
          if (interpolated && (foot.stair > 0.05 || deck || stairLoad > 0.05)) {
            placeFoot(foot, candidate, stepYaw, min(lead * 0.4, heel), ground);
            // If a visitor resumes while drawing the trailing foot up,
            // keep the intervening tread. Refitting ahead of the hips
            // could move the heel two steps in a single update.
            if (
              deck &&
              walk === 1 &&
              target.y > from.y + stepHeight &&
              candidate.y > target.y + stepHeight &&
              sole.distanceToSquared(target) < sole.distanceToSquared(candidate)
            )
              candidate.copy(target);
            anchor.lerp(candidate, min(1, dt / 0.08));
            anchor.y = ground(anchor.x, anchor.z);
            // A packet can interrupt the transfer across a nosing.
            if (deck && !clearsRiser(foot, anchor, stepYaw, ground)) {
              // Stay within a toe's reach of the upper contact only until
              // the returning boot has started to drop below that tread.
              if (
                walk === 1 &&
                !foot.downhill &&
                from.y - anchor.y > stepHeight &&
                previousY >= from.y
              ) {
                approachContact(anchor, from.x, from.z, toeLength);
                anchor.y = ground(anchor.x, anchor.z);
              } else fitTread(foot, anchor, stepYaw, ground);
            }
            foot.atRest = false;
          }
        }
        if (replant) {
          placeFoot(foot, anchor, forwardYaw, min(lead * 0.4, heel), ground);
          foot.yaw = forwardYaw;
          foot.fromRest = true;
          foot.atRest = false;
        } else if ((resuming && foot.atRest) || (!deck && !wasPlanted && walk === 1))
          fitRestingFoot(foot, anchor, stepYaw, ground, true);
        foot.settle = 0;
        sole.copy(anchor);
      }
    } else {
      const approach = interpolated && !deck && walk > 0.5;
      const straight = approach && !ground.library && !turning && !fresh;
      if (!swinging) {
        from.copy(foot.settle > 0 ? sole : anchor);
        foot.takeoffYaw = foot.yaw;
        foot.takeoffRock = foot.rock;
        foot.fromRest = foot.atRest;
        // A late packet can skip past toe-off as walking blends into
        // jogging. Count the part of the swing already covered this tick.
        const earliest = straight && jog > 0 && phase > last ? last : phase - 0.024;
        foot.takeoffPhase = clamp(stance, earliest, phase);
        // After a slow start the free leg can miss its usual toe-off before
        // the carrier catches up. Keep the other toe loaded for this swing.
        if (
          catchUp &&
          walk < 0.5 &&
          last > 0.5 &&
          foot.takeoffPhase >= 0.62 &&
          feet.every((other) => other.atRest)
        )
          delayed = foot;
        foot.stair = 0;
        foot.locked = false;
      }
      const { takeoffPhase, takeoffYaw, fromRest } = foot;
      const progress = (phase - takeoffPhase) / (1 - takeoffPhase);
      foot.progress = progress;
      foot.settle = 0;
      if (reversal > 0.32) foot.locked = false;
      if (!foot.locked && (!interpolated || !swinging || phase !== last)) {
        const remaining = (1 - phase) / max(cadence, 0.5);
        // A long first step can reach the pavement while the rear boot
        // is still on a high tread. Land under the hip on the lower flight.
        const first =
          fromRest &&
          !interpolated &&
          ground.decline &&
          walk === 1 &&
          feet.some((other) => other !== foot && other.atRest);
        const start = first ? libraryLocal(from.x, from.z).v : 0;
        const ahead =
          start > library.upper.first && start <= library.lower.first
            ? min(lead, lowerRun * 0.2)
            : lead;
        // Predict contact at the end of the swing. Shorten a turning
        // stride while the free foot still aims in the old direction.
        const prediction = (ahead + speed * remaining) * (1 - 0.25 * turning * (1 - sprint));
        const advance = lerp(min(ik.reach * 1.72, prediction), prediction, sprint);
        // Reserve one forefoot of travel. A target under the hips alone
        // can leave the planted boot out of reach on the following step.
        placeFoot(
          foot,
          candidate,
          stepYaw,
          foot === delayed ? toeLength : advance * (1 - brake * 0.24),
          ground,
        );
        const adjust = swinging
          ? (1 - exp(-dt * (20 + 26 * turning))) *
            max(1 - smoothstep(progress, 0.59, lockLanding), 0.92 * turning)
          : 1;
        target.lerp(candidate, adjust);
        foot.landingYaw = mixYaw(foot.landingYaw, stepYaw, adjust);
      }
      const rise = target.y - from.y;
      const advanceX = target.x - from.x;
      const advanceZ = target.z - from.z;
      const step = Number(
        abs(rise - (advanceX * direction.x + advanceZ * direction.z) * gradeAhead) > 0.11,
      );
      const stair = swinging ? damp(foot.stair, step, 18, dt) : step;
      foot.stair = stair;
      // The visitor can reach the first step while the hips are still
      // on a slope. Fit the whole boot before it brushes the next riser,
      // even when a jog is still blending into a walk.
      const fit =
        stair > 0.55 ||
        (approach &&
          !foot.locked &&
          progress >= 0.55 &&
          ground.walks?.sample(target.x, target.z, 0, target.y)?.deck.count) ||
        (walk === 1 &&
          stairLoad > 0.55 &&
          rise > stepHeight &&
          (interpolated
            ? fromRest && deck && !deck.arc && (foot.locked || rise < deck.rise)
            : progress >= lockLanding));
      // A target locked on the last stair can lie beyond the back
      // of the sill. Recheck it once the observer reaches the landing.
      const beyondSill = approach && origin.y - target.y > sillDrop;
      if (fit && (!foot.locked || beyondSill) && progress >= 0.55) {
        // Interpolating two valid landing points can place the heel across
        // their nosing. A first step down can still be blending out of
        // a jog. Fit it to one tread before transferring weight.
        fitTread(
          foot,
          target,
          foot.landingYaw,
          ground,
          walk === 1 || approach || (walk > 0.5 && fromRest && rise < 0),
        );
        foot.locked = true;
      }
      foot.swing = true;
      foot.atRest = false;
      // A packet can span most of the fastest part of a walk. Spread
      // the sweep over the whole swing on open ground, keeping the
      // toe lift and landing timing for high steps and stair flights.
      const freeStride = approach && !ground.library && !step && rise < 2 * stepHeight;
      let sweep = lerp(
        freeStride
          ? steadySweep(progress, 0.04)
          : lerp(smoothstep(progress, 0, 1), steadySweep(progress, 0.1), sprint),
        steadySweep(progress, 0.1 + 0.13 * stairLoad),
        max(stair, stairLoad),
      );
      // A long toe needs space to roll under the hip on a late start.
      // Once the landing locks, keep the normal approach to the lip
      // unless the predicted rise still spans several full steps.
      if (
        interpolated &&
        fromRest &&
        takeoffPhase >= 0.62 &&
        deck &&
        rollToe > 0.19 * ik.reach &&
        rise > (foot.locked ? 2.2 * deck.rise : stepHeight)
      )
        sweep = lerp(smoothstep(progress, 0.04, 1), progress, smoothstep(takeoffPhase, 0.62, 0.7));
      // On a reversal the rear foot can lift before the opposite
      // heel lands. Carry it forward immediately so the trailing shin
      // clears the upper tread as the leading knee bends.
      if (
        interpolated &&
        deck &&
        fromRest &&
        takeoffPhase < 0.5 &&
        rise < -1.5 * deck.rise &&
        cos(takeoffYaw - forwardYaw) < 0
      )
        sweep = max(sweep, progress);
      sole.lerpVectors(from, target, sweep);
      // Predicted contact can jump from the approach to the first
      // tread before the heel locks. Keep the same forward speed limit
      // throughout the swing, leaving room for the ankle to roll.
      if (swinging && straight) {
        const forward = (sole.x - previousX) * direction.x + (sole.z - previousZ) * direction.z;
        sole.addScaledVector(direction, clamp(forward, 0, 5.3 * dt) - forward);
      }
      // Raise the toe before sweeping it across an adjoining riser.
      if (
        !interpolated &&
        walk === 1 &&
        stairLoad > 0.05 &&
        progress < 0.25 &&
        !fresh &&
        turning < 0.1
      ) {
        const probe = toeLength + toeCapHeight;
        const top = ground(from.x + sin(takeoffYaw) * probe, from.z + cos(takeoffYaw) * probe);
        if (top > from.y + stepHeight) {
          const release = max(smoothstep(previousY, from.y, top), smoothstep(progress, 0.1, 0.25));
          sole.x = lerp(from.x, sole.x, release);
          sole.z = lerp(from.z, sole.z, release);
        }
      }
      // Fitting a blended landing to a tread can move it by the depth
      // of a whole step. Spread that correction over the remaining swing.
      // The foot may lock before the hips enter the flight. Keep the
      // same rate limit on subsequent frames of the approach.
      if (walk === 1 && (fit || !interpolated || approach) && foot.locked && !fresh) {
        approachContact(sole, previousX, previousZ, max(0.07, (interpolated ? 4.5 : 3.7) * dt));
      }
      foot.yaw = mixYaw(takeoffYaw, foot.landingYaw, sweep);
      // Advance the swing along the flight before lifting it over the next
      // nosing. Most of the rise already comes from the change in tread.
      const height =
        foot === delayed ? 0.082 : lerp(walk * 0.082 + jog * 0.21 + sprint * 0.355, 0.083, stair);
      // Pick the heel up behind the hip, before the shin passes the stance leg.
      const recovery = sin(PI * progress * (1 + 0.62 * (1 - progress)));
      const arc = sin(PI * progress) ** 2;
      const lift = height * lerp(arc, recovery, (1 - 0.58 * walk) * (1 - stair));
      sole.y += lift * (0.63 + 0.37 * weight);
    }
    foot.last = phase;

    if (pivoting) {
      // Once the old toe has left the ground, bring the foot to the
      // predicted point in world space. Keep it there through push-off.
      const touchdown = pivotLanding - 0.007;
      const take = smoothstep(elapsed, 0.016, touchdown);
      // A network visitor may still be facing across the sprint at
      // touchdown. Leave space to turn around a point behind the hip
      // instead of dragging the boot sideways with each heading change.
      const landed = elapsed - dt >= touchdown;
      candidate.copy(plant);
      if (!landed && forwardAlignment < 0.55) {
        const inside = lateral.dot(direction) * footSide > 0;
        const setback = 0.44 * ik.reach;
        offset
          .copy(origin)
          .addScaledVector(direction, max(0, pivotLanding - elapsed) * speed)
          .addScaledVector(lateral, footSide * (inside ? 0.23 : width));
        offset.x += lateral.z * setback;
        offset.z -= lateral.x * setback;
        candidate.lerp(offset, 1 - smoothstep(forwardAlignment, 0, 0.55));
        if (elapsed >= touchdown) plant.copy(candidate);
      }
      sole.lerp(candidate, take);
      sole.y = ground(sole.x, sole.z);
      foot.yaw = landed
        ? previousYaw
        : mixYaw(foot.yaw, forwardYaw - Math.sign(lateral.dot(direction)) * 0.27, take);
    }
    constrainStep(foot, frame, ground, heading, turning, fresh, previousX, previousZ);
    // The first push can arrive while the trailing heel is still clearing
    // two risers. Leave time for the toe to roll as the foot comes forward.
    if (!interpolated && deck && foot.settle && target.y - from.y > deck.rise + stepHeight)
      approachContact(sole, previousX, previousZ, dt * 4.8);
    if (pivoting) {
      anchor.copy(sole);
    }

    // A tread change can move the support by a full shoe width. Share
    // the correction across the frames that return the heel to the floor.
    if (
      !interpolated &&
      !fresh &&
      walk === 1 &&
      active &&
      !foot.swing &&
      (foot.atRest || !wasPlanted)
    ) {
      approachContact(sole, previousX, previousZ, clamp(dt * 3.25, 0.025, 0.08));
    }

    // When turning out of a stop the hips can swing past the old
    // support in one frame. Keep room for the toe to swing inwards
    // without pulling a short, planted shoe out to the full hip width.
    const turningFromRest = !edge && walk === 1 && feet.some((f) => f.atRest);
    let pivotSupport = !edge && foot.atRest && phase < 0.5;
    if (abs(turn) > 0.17 && (foot.atRest || foot.fromRest)) {
      const room = footSide * ((sole.x - origin.x) * lateral.x + (sole.z - origin.z) * lateral.z);
      // On a turn from rest keep the loaded heel near its pivot and
      // give the free foot the extra room needed to pass its toe.
      let stanceWidth = min(foot.spread, max(width, toeLength * 0.66));
      if (turningFromRest) {
        // A visitor's leading foot can land before its phase wraps. Pivot
        // over the loaded heel instead of widening and lifting it again.
        if (
          interpolated &&
          deck &&
          !deck.arc &&
          wasPlanted &&
          !foot.atRest &&
          phase > lastTakeoff &&
          behind < 0 &&
          footSide * support > 0
        )
          pivotSupport = true;
        stanceWidth = pivotSupport
          ? width * 0.55
          : lerp(stanceWidth, max(stanceWidth, width * 1.72), smoothstep(weight, 0.2, 0.82));
      }
      if (room < stanceWidth) sole.addScaledVector(lateral, footSide * (stanceWidth - room));
      if (pivotSupport && foot.atRest && walk > 0.5)
        approachContact(sole, previousX, previousZ, clamp(width, 2.75 * dt, 4.5 * dt));
      // Ease the free boot past the pivot while it still bears the load.
      // Once both feet have left rest they need room to reverse at speed.
      else if (turningFromRest && !interpolated && !fresh)
        approachContact(sole, previousX, previousZ, dt * 5);
    }
    // The turn can finish a tick before heel strike. Retain the fitted
    // tread depth through touchdown, even when the steering has faded.
    if (
      interpolated &&
      turningFromRest &&
      foot.fromRest &&
      deck &&
      !deck.arc &&
      swinging &&
      !foot.swing &&
      active &&
      from.y - target.y > stepHeight
    ) {
      const retreat = clamp(
        (target.x - sole.x) * deck.s + (target.z - sole.z) * deck.c + soleClearance,
        0,
        soleThickness,
      );
      sole.x += deck.s * retreat;
      sole.z += deck.c * retreat;
      anchor.copy(sole);
    }

    // The sampled sole normal is shared by the ankle and the contact
    // geometry. A stair riser is a discontinuity, so keep its tread flat.
    const { swing, atRest, progress, settle, stair, yaw } = foot;
    const sx = sin(yaw),
      sz = cos(yaw);
    // The swinging boot can extend past the shifted hip at a corner.
    if (edge) {
      const dx = sole.x - edge.x,
        dz = sole.z - edge.z;
      const side = Math.sign((origin.x - edge.x) * edge.c - (origin.z - edge.z) * edge.s);
      const gap = side * (dx * edge.c - dz * edge.s) - edge.half;
      const dot = side * (sx * edge.c - sz * edge.s);
      const margin =
        abs(sz * edge.c + sx * edge.s) * width +
        max(dot * heel, -dot * toeLength) +
        max(0.018, abs(dot) * toeCapHeight);
      // The flat landing extends uphill beyond the first tread.
      // Keep the turning toe cap clear over the same run as the hips.
      const along = dx * edge.s + dz * edge.c;
      const reach = edge.depth + foot.radius;
      if (gap < margin && along < reach && along > -reach - landingRun) {
        sole.x += side * (margin - gap) * edge.c;
        sole.z -= side * (margin - gap) * edge.s;
        // A push away from the wall must not cross the body's centre
        // line. Shorten the stride along the stair to stay on this side.
        const room = footSide * ((sole.x - origin.x) * lateral.x + (sole.z - origin.z) * lateral.z);
        const tangent = footSide * (edge.s * lateral.x + edge.c * lateral.z);
        const minimum = width;
        if (room < minimum) {
          // Fade the adjustment as the heading lines up with the stair.
          // Dividing by a near-zero tangent would snap the foot back.
          const slide = clamp(((minimum - room) * tangent) / (tangent * tangent + 0.12), -0.3, 0.3);
          sole.x += slide * edge.s;
          sole.z += slide * edge.c;
        }
      }
    }
    const { x, z } = sole;
    const front = ground(x + sx * toeLength, z + sz * toeLength);
    const back = ground(x - sx * heel, z - sz * heel);
    const left = ground(x + sz * width, z - sx * width);
    const right = ground(x - sz * width, z + sx * width);
    const center = ground(x, z);
    const grade = front - back;
    const camber = left - right;
    const brokenGrade = abs((front - center) / toeLength - (center - back) / heel);
    const brokenCamber = abs(left + right - 2 * center) / width;
    const tread =
      abs(grade) > 0.092 ||
      abs(camber) > 0.068 ||
      (abs(grade) > 0.045 && brokenGrade > 0.36) ||
      (abs(camber) > 0.04 && brokenCamber > 0.36);
    // When the body leaves the last step first, the trailing toe still
    // rolls on a level tread. Do not tilt it towards the pavement below.
    const leaving =
      !interpolated &&
      !deck &&
      swing &&
      foot.fromRest &&
      stairLoad > 0.05 &&
      from.y - target.y > stepHeight;
    const tilt = tread || leaving ? 0 : swing ? 1 - stair : 1;
    horizontal.set(sx, (tilt * grade) / (toeLength + heel), sz).normalize();
    sideways.set(sz, (tilt * camber) / (2 * width), -sx).normalize();
    normal.crossVectors(horizontal, sideways).normalize();
    sideways.crossVectors(normal, horizontal).normalize();
    foot.slope.setFromRotationMatrix(basis.makeBasis(sideways, normal, horizontal));
    const heelStrike = (1 - smoothstep(phase / stance, 0.02, 0.22)) * (0.18 - 0.09 * sprint);
    const stairs = max(stairLoad, stair);
    const toeOff =
      smoothstep(phase / stance, 0.56, 1) *
      lerp(0.48 + 0.19 * jog + 0.32 * sprint, 0.24 + 0.16 * sprint, stairs);
    const rollWeight = weight * (1 - stairs * 0.32);
    let rock = pivoting
      ? 0.42 * (1 - smoothstep(elapsed, 0.03, pivotLanding - 0.005)) +
        0.44 * smoothstep(elapsed, 0.116, 0.16)
      : swing
        ? lerp(
            lerp(
              foot.takeoffRock,
              rollWeight * (0.72 * walk + 1.06 * jog + 1.3 * sprint) * (1 - stairs * 0.72),
              smoothstep(progress, 0, 0.32),
            ),
            rollWeight * (-0.18 + 0.09 * sprint),
            smoothstep(progress, 0.32, 0.91),
          )
        : active
          ? rollWeight * (toeOff - heelStrike)
          : damp(foot.rock, 0, 30, dt);
    // A paused carrier can leave the heel raised on the edge. Avoid
    // snapping it flat between the last walking pose and the idle pose.
    const slowing = pausedSwing || (interpolated && stairs > 0.05 && speed < 1);
    // A tap can interrupt a return to idle before the heel reaches the
    // floor. Finish rolling the boot down as the next stride starts.
    const planting = !interpolated && !swing && walk === 1;
    const restarting = planting && atRest;
    if (!fresh && !swing && (slowing || (restarting && previousY > center + soleClearance)))
      rock = max(rock, foot.rock - 7 * dt);
    // A walker's hips can leave the stairs while the rear boot still
    // pivots on the last tread. Keep that contact until toe-off.
    foot.downhill = deck
      ? !deck.arc && deck.s * sx + deck.c * sz > 0.85
      : (interpolated || ground.library === true) &&
        (ground.decline === true || (foot.downhill && !swing && center - front > soleThickness));
    // When a toe overhangs the step, transfer the rolling axis from the
    // last contact to the tip gradually, including a stop during takeoff.
    const axis = toePivot(
      foot,
      ground,
      center,
      // A resting heel may still be on the higher tread after turning
      // downhill. Roll about that edge until the foot takes off.
      interpolated || ground.library || (deck && atRest && walk === 1) ? back : center,
      sx,
      sz,
    );
    foot.toeAxis = fresh ? axis : foot.toeAxis + clamp(axis - foot.toeAxis, -1.5 * dt, 1.5 * dt);
    // When the centre has passed the edge, only the heel can still
    // carry weight. Don't pivot in front of it on a downhill turn.
    if (interpolated && deck && !atRest && axis < 0) foot.toeAxis = min(0, foot.toeAxis);
    // The short approach treads can put the next heel strike three or
    // more risers above the trailing foot even at walking speed.
    foot.climb = !swing
      ? 0
      : !interpolated && ground.library && walk > 0.5
        ? smoothstep((target.y - from.y) / library.upper.rise, 2, 3.5)
        : highStep(foot, speed, deck);
    const base = rollBoot(foot, rock, ground, center);
    // At walking speed the leading foot can meet the first riser
    // while the body is still on level ground.
    const crossing = walk === 1 && (stairs > 0.05 || target.y - from.y > stepHeight);
    if (swing && (stair > 0.05 || crossing)) {
      // A sole already in the air can clear a nosing before its leading
      // edge reaches it and lower gradually once its trailing edge leaves.
      const dx = target.x - from.x;
      const dz = target.z - from.z;
      const pathLength = hypot(dx, dz);
      if (pathLength > 0.06) {
        const ux = dx / pathLength;
        const uz = dz / pathLength;
        const towardToe = ux * sx + uz * sz > 0;
        const a = outline[towardToe ? outline.length - 1 : 0]!.at;
        const b = outline[towardToe ? 0 : outline.length - 1]!.at;
        const ahead = hypot(target.x - x, target.z - z);
        const behind = hypot(from.x - x, from.z - z);
        // Start clearing the lip earlier if the stride spans several steps.
        const climb = towardToe ? foot.climb : 0;
        // Lift through a multi-step swing before the next probe
        // jumps from one tread to the next.
        if (climb > 0) {
          const lift = lerp(from.y, target.y, smoothstep(progress, 0, 0.52));
          sole.y = max(sole.y, lerp(sole.y, lift, climb));
        }
        const incline = lerp(0.64, 0.36, climb);
        let anticipated = base;
        for (const probe of stairProbeDistances) {
          const up = min(probe, ahead);
          const down = min(probe, behind);
          anticipated = max(
            anticipated,
            ground(x + a.x + ux * up, z + a.z + uz * up) - a.y - incline * up,
            ground(x + b.x - ux * down, z + b.z - uz * down) - b.y - 0.64 * down,
          );
        }
        // A newly received position can advance by just a millimetre.
        // Blend in the lookahead as the visitor starts a real stride.
        const approach = interpolated
          ? max(smoothstep(progress, 0, 0.14), smoothstep(speed, 0.08, 0.45))
          : 1;
        const anticipation = crossing ? approach : stair;
        sole.y = max(sole.y, lerp(base, anticipated + 0.004, anticipation));
      }
    }
    // Turning around the ankle moves the heel even if the shoe
    // centre is nearly still. Track both parts of its approach.
    const travel = fresh ? 0 : hypot(x - previousX, z - previousZ);
    const pivotTravel = travel + heel * weight * abs(signedAngle(yaw - previousYaw));
    const clearanceWeight = max(stairs, abs(turn), brake);
    // After a turn, the foot can still be travelling even at the end of
    // its nominal swing. Follow the remaining distance into the contact.
    // A long frame can bring the next uphill step before the
    // leading boot has finished lowering onto this one.
    // A running start can slow to a walk before the blend reaches 1.
    const landing =
      (crossing || (!interpolated && foot.fromRest && foot.climb > 0 && walk > 0.5)) &&
      target.y - from.y > stepHeight;
    const swingClearance =
      swing && clearanceWeight > 0.05
        ? 0.056 *
          clearanceWeight *
          smoothstep(progress, 0, 0.16) *
          max(
            1 - (landing ? smoothstep(progress, 0.65, 0.85) : smoothstep(progress, 0.86, 1)),
            smoothstep(pivotTravel, 2.4 * dt, 6 * dt) * abs(turn),
            smoothstep(
              hypot(target.x - x, target.z - z),
              landing ? 0.06 : 0.02,
              landing ? 0.17 : 0.12,
            ),
          )
        : 0;
    sole.y = swing || settle > 0 ? max(sole.y, base + swingClearance) : base;
    // A returning foot can brush an intermediate step. Carry it above
    // that step until its horizontal speed falls on approach to rest.
    if (!interpolated && settle > 0 && dt > 0) {
      const carry = smoothstep(travel / dt, 0.75, 2.3);
      sole.y = max(sole.y, base + 0.023 * carry);
    }
    // Ease in the predicted lift at walking speed. The actual edge
    // under the moving sole still takes precedence over the rate limit.
    if (!fresh && swing && (stairs > 0.05 || crossing) && speed < 2.3) {
      // Limit the lift even at 30 Hz. After a long pause the boot must
      // still make progress before the next packet carries it over the edge.
      const liftSpeed = crossing
        ? lerp(
            interpolated ? 3.15 : 1.95,
            3.4,
            smoothstep(progress, 0.01, interpolated ? 0.06 : 0.1),
          )
        : 2.9;
      const lift = min(max(0.075, dt * 0.75), dt * liftSpeed);
      sole.y = max(base, min(sole.y, previousY + lift));
    }
    // On a long stride both endpoints can be below the landing. Follow
    // the line through the tread centres so the predicted lift rises
    // continuously even as the support changes by a whole step.
    if (interpolated && swing && walk < 1 && deck && !deck.arc) {
      const along =
        ((origin.x - deck.x) * deck.s + (origin.z - deck.z) * deck.c + deck.depth) / deck.run;
      const crest = deck.top + min(0, 0.5 - along) * deck.rise;
      if (crest - max(from.y, target.y) > 1.5 * deck.rise)
        sole.y = max(sole.y, crest + 0.04 - abs(progress - 0.35));
    }
    // A constrained contact can no longer bear weight once the body
    // turns past the foot or the leg runs out of reach.
    // The opposite heel is due half a stride later. Until then pivot
    // over the planted sole, unless a wall pushes the boot off that spot.
    if (
      !fresh &&
      !elapsed &&
      wasPlanted &&
      !settle &&
      !swing &&
      !replant &&
      !(pivotSupport && walk === 1)
    ) {
      // At low update rates bound the movement by the footprint, too.
      const lift =
        smoothstep(pivotTravel, min(dt, width * 0.35), min(3.2 * dt, width)) *
        max(
          smoothstep(abs(turn), 0.15, 0.65),
          smoothstep(behind / ik.reach, 0.52, 0.78),
          smoothstep(travel, width * 0.6, width),
        );
      // During the first turn on a landing the resting sole can pivot
      // in place. Keep it loaded until the boot actually starts to travel.
      const bearing = interpolated && walk === 1 && (stairs > 0.05 || atRest);
      // During a turn out of rest the loaded boot can pivot within its
      // footprint. Release it as travel reaches the natural stance width.
      const loaded = atRest && walk > 0 && footSide * support > 0 && abs(turn) > 0.17;
      // A turning boot can rotate through a full shoe width on the
      // landing. Keep its heel down until the opposite heel strike.
      const planted = bearing && stairs > 0.05 && abs(turn) > 0.17 && phase < 0.5;
      const pivotClearance = planted
        ? 0.008
        : loaded
          ? lerp(soleClearance, 0.052, smoothstep(travel, width, foot.spread))
          : bearing
            ? lerp(0.008, 0.052, smoothstep(travel, 0.045, 0.08))
            : 0.052;
      const lifted = base + lift * (pivotClearance - 0.027 * sprint);
      // At launch the heel is already rising as the toe rolls forward.
      // Ease in the extra lift without delaying clearance of a real tread.
      sole.y = max(
        sole.y,
        !interpolated && walk === 1 && atRest ? min(lifted, previousY + 1.5 * dt) : lifted,
      );
    }
    // A first step after a pause can keep the rear foot at its idle
    // anchor. Pick up the toe before the moving hip runs out of reach.
    // After a landing, the distance above still refers to the old anchor.
    if (
      interpolated &&
      wasPlanted &&
      deck &&
      !deck.arc &&
      atRest &&
      !swing &&
      !settle &&
      walk === 1 &&
      behind > 0.52 &&
      phase > 0.45
    ) {
      const toe = outline[outline.length - 1]!.at;
      const rise = ground(x + toe.x - deck.s * 0.06, z + toe.z - deck.c * 0.06) - base - toe.y;
      if (rise > 0.06) {
        // The other heel strikes half a cycle later. Preserve support
        // until that transfer even if the incoming packet skips ahead.
        const transfer = smoothstep(phase, 0.45, 0.52);
        sole.y = max(sole.y, base + rise * smoothstep(behind, 0.52, 0.61) * transfer);
      }
    }
    if (!swing && !atRest && !pivoting && speed > 3) {
      const drive = smoothstep(behind / ik.reach, 0.5, 0.8) * smoothstep(phase / stance, 0.5, 0.86);
      sole.y = max(sole.y, base + drive * 0.052);
    }
    if (elapsed && elapsed < pivotLanding)
      sole.y = max(
        sole.y,
        base +
          (0.028 + 0.09 * (1 - smoothstep(forwardAlignment, 0.05, 0.7))) *
            (1 - smoothstep(elapsed, 0.08, pivotLanding)),
      );
    // Wait for the heel to clear the upper lip, then finish lowering
    // the foot over several frames instead of dropping a riser at once.
    // An interpolated stop can leave the heel over a higher tread even
    // after the body has reached the pavement. Ease down as it settles.
    // A heel may have finished travelling sideways while still above a
    // lower tread. Keep the other foot planted until this one can bear weight.
    foot.lowering = false;
    const settling = settle > 0;
    if (!fresh && ((stairs > 0.05 && !atRest) || slowing || settling || planting)) {
      // The heel may still be dropping after the horizontal return ends.
      const supported =
        interpolated &&
        !active &&
        deck &&
        from.y - target.y > stepHeight &&
        feet.some((other) => other !== foot && other.anchor.y >= target.y - stepHeight);
      const dropSpeed = settle
        ? 1.8
        : restarting || supported
          ? 2.5
          : swing && walk === 1
            ? 2.65
            : 3.8;
      const low = previousY - dt * dropSpeed;
      // A visitor may finish moving the heel sideways while it is
      // still dropping. Keep the other boot loaded until contact.
      foot.lowering = !active && (!interpolated || !!supported) && low > sole.y;
      sole.y = max(sole.y, low);
    }
    goal.add(sole);
  }
  function pose(frame: HeroGait, ground: FootGround) {
    const {
      dt,
      phase: stridePhase,
      speed,
      walk,
      weight,
      jog,
      sprint,
      brake,
      pivotTime,
      launch,
    } = frame;
    const deck = ground.stair;
    const hips = pelvis!.position;
    pelvisBase.copy(hips);
    for (const foot of feet) for (const { bone, base } of foot.bones) base.copy(bone.quaternion);
    adjusted = true;
    hero.getWorldPosition(origin);
    horizontal.set(0, 0, 1).transformDirection(hero.matrixWorld);
    const heading = atan2(horizontal.x, horizontal.z);
    lateral.set(cos(heading), 0, -sin(heading));
    direction.set(frame.velocityX, 0, frame.velocityZ);
    if (direction.lengthSq() < 0.014) direction.set(sin(heading), 0, cos(heading));
    direction.normalize();
    const pelvisY = ground(origin.x, origin.z);
    // Keep the stance on the lower side when walking alongside a flight.
    // Move the pose with the feet, leaving movement and collision untouched.
    edge = deck ? undefined : ground.walks?.stairBeside(origin.x, origin.z, pelvisY);
    border.set(0, 0, 0);
    if (edge) {
      const side = edge;
      const dx = origin.x - side.x,
        dz = origin.z - side.z;
      const across = dx * side.c - dz * side.s;
      const end = abs(dx * side.s + dz * side.c) - side.depth;
      const gap = abs(across) - side.half;
      const amount =
        smoothstep(side.top - pelvisY, 0.035, 0.1) *
        max(0, clearance - gap) *
        (1 - smoothstep(end, landingRun, 1.2));
      border.set(side.c, 0, -side.s).multiplyScalar(Math.sign(across) * amount);
      origin.add(border);
    }
    const discontinuity =
      abs(origin.y - previous.y) > 0.75 ||
      hypot(origin.x - previous.x, origin.z - previous.z) > 1.3 ||
      (abs(stridePhase - lastPhase) > 0.72 && abs(stridePhase - lastPhase) < 4095);
    const fresh = !planted || discontinuity || dt === 0;
    planted = true;
    if (fresh || !pivotTime) pivotSide = 0;
    else if (pivotTime === dt) {
      // A sprint can reverse in one tick. Plant on the nearer half
      // stride and reserve more lateral room for the inside leg.
      pivotSide = wrap(lastPhase + 0.25) < 0.5 ? 1 : -1;
      const inside = lateral.dot(direction) * pivotSide > 0;
      const width = (inside ? 0.21 : 0.12) * pivotSide;
      plant.copy(origin).addScaledVector(direction, (pivotLanding - dt) * speed);
      plant.x += width * direction.z;
      plant.z -= width * direction.x;
    }
    // A slow step can advance even when the filtered speed briefly
    // falls below the idle threshold. Finish that stride instead of
    // planting the swinging boot halfway across the stair edge.
    const moving =
      (interpolated && stridePhase !== lastPhase && speed > 0.035) ||
      (weight > 0.04 && (speed > 0.16 || abs(frame.turn) > 0.17));
    // A visitor can reach the end of a packet just as the next one
    // arrives. Give a straight swing one update to resume before
    // pulling the foot back. A turn needs its pivot immediately.
    const coasting = advanced && !deck && !ground.library && abs(frame.turn) < 0.17;
    advanced = !fresh && stridePhase !== lastPhase && abs(frame.turn) < 0.17;
    lastPhase = stridePhase;
    previous.copy(origin);
    const resuming = moving && idle > 0 && !fresh && !interpolated;
    idle = moving || fresh ? 0 : idle + dt;
    // Keep the stair timing once a landing is fitted to a tread,
    // even if the body is still on the approach.
    const active =
      moving ||
      (interpolated &&
        !fresh &&
        idle < 0.1 &&
        feet.some(
          (foot) =>
            foot.swing && (stairLoad > 0.05 || (coasting && !foot.locked && foot.stair < 0.05)),
        ));
    const front = ground(origin.x + direction.x * 0.12, origin.z + direction.z * 0.12);
    const rear = ground(origin.x - direction.x * 0.12, origin.z - direction.z * 0.12);
    const rise = abs(front - rear) < 0.085 ? (front - rear) / 0.24 : 0;
    const followSlope = clamp((rise * speed) / 18, -0.1, 0.1);
    // The two outdoor flights have a height profile but no indoor deck.
    const stairs = Number(!!deck || (!interpolated && !!ground.library && walk > 0.5));
    stairLoad = fresh ? stairs : damp(stairLoad, stairs, 14, dt);
    // At a brisk walk the visitor needs more swing time to reach
    // heel strike without a final jump. Preserve the overlap on stairs.
    const contact =
      interpolated && !deck && !ground.library
        ? lerp(0.62, 0.57, smoothstep(speed, 1.85, 2.2))
        : 0.62;
    const usualStance = contact * walk + 0.38 * jog + 0.275 * sprint;
    const stance = lerp(usualStance, max(0.61, usualStance), stairLoad);
    for (const foot of feet)
      frameFoot(
        foot,
        frame,
        wrap(stridePhase + (foot.side === 1 ? 0 : 0.5)),
        stance,
        heading,
        fresh,
        active,
        resuming,
        rise,
        pelvisY,
        ground,
      );
    // On ascent, the player centre reaches the next tread before body
    // weight transfers. Let the loaded shoe carry the hips until touchdown.
    let targetLevel = pelvisY + followSlope;
    if (
      deck &&
      (active ||
        (interpolated && feet.some((foot) => foot.settle && foot.landing.y < pelvisY - stepHeight)))
    ) {
      let supported = -Infinity;
      for (const foot of feet) {
        if (!foot.swing && !foot.settle) supported = max(supported, foot.anchor.y);
      }
      // An interpolated body can already be two treads above its
      // supporting ankle when a new position arrives.
      if (supported > -Infinity)
        targetLevel -= clamp(
          targetLevel - supported - 0.72 * deck.rise,
          0,
          interpolated ? 0.22 : lerp(0.155, 0.055, smoothstep(speed, 1.05, 1.65)),
        );
    }
    const priorLevel = level;
    level = fresh ? pelvisY : damp(level, targetLevel, 18, dt);
    const pulse = 0.5 - 0.5 * cos(stridePhase * cycle * 2 - 0.6);
    const bounce = (0.012 * walk + 0.037 * jog + 0.059 * sprint) * pulse;
    const crouch =
      0.017 +
      weight * (0.018 * walk + 0.044 * jog + 0.05 * sprint) +
      0.056 * frame.impact +
      0.022 * launch +
      0.033 * brake;
    hips.copy(pelvisRest);
    hips.x += lerp(pelvisBase.x - pelvisRest.x, frame.support * 0.018, weight);
    hips.y += level + soleClearance - origin.y + bounce * weight - crouch;
    hips.z += 0.073 * launch - 0.042 * brake;
    // Keep weight over the lower boot until toe-off, including the
    // brief double support after a restart. On the approach the drop
    // under that boot can be smaller than a full step.
    if (interpolated) {
      let lag = 0;
      const restarting = feet.some((foot) => foot.fromRest || foot.atRest);
      // A visitor climbing without a pause can reach the landing with
      // one heel still a step below. Follow that heel up to toe-off so
      // neither knee folds low enough to catch the next nosing.
      const climbing =
        walk === 1 &&
        !restarting &&
        !ground.library &&
        (deck ? !deck.arc && deck.s * lateral.z - deck.c * lateral.x > 0.85 : setback > 0);
      if (stairLoad > 0.05 && walk > 0 && (!active || restarting || climbing))
        for (const foot of feet)
          if (
            !foot.swing &&
            (!foot.settle || setback > 0) &&
            pelvisY - foot.anchor.y > soleThickness
          ) {
            const trail = offset.subVectors(origin, foot.sole).dot(direction);
            // A late position can put the hips on the landing while
            // the rear toe is still on a lower step. Follow that toe
            // a little farther before releasing the stance.
            // When the other boot waits below the hips, shift weight
            // earlier so its shin clears the next nosing before toe-off.
            const other = foot === feet[0] ? feet[1]! : feet[0]!;
            // A toe already resting on the upper step can carry the load.
            if (climbing && !other.swing && other.sole.y - other.anchor.y > stepHeight) continue;
            const loaded = !foot.atRest && other.atRest && pelvisY - other.anchor.y > soleThickness;
            const hold =
              (climbing ? 0.25 : 0.205) + 0.05 * smoothstep(trail, loaded ? 0.52 : 0.56, 0.6);
            // As the leading heel arrives, keep the trailing shin behind the
            // nosing. Release most of the load at contact, the rest at toe-off.
            // A single step brings the shin to the edge earlier than a long stride.
            const brace =
              foot.atRest &&
              !other.atRest &&
              other.fromRest &&
              other.landing.y - other.from.y > stepHeight
                ? foot.rollToe *
                  (other.swing ? 0.4 : 0.1) *
                  smoothstep(
                    other.progress,
                    deck && other.landing.y - other.from.y < 1.5 * deck.rise ? 0.25 : 0.52,
                    0.75,
                  ) *
                  smoothstep(trail, 0.15, 0.52)
                : 0;
            // Leave a few millimetres for the nosing when both heels settle.
            const reach = climbing ? 0.255 : !moving && foot.atRest && other.atRest ? 0.274 : 0.28;
            lag = max(lag, (min(trail - reach, hold) + brace) * (1 - smoothstep(trail, 0.72, 0.8)));
          }
      setback = fresh ? 0 : setback + clamp(lag - setback, -1.4 * dt, 1.7 * dt);
      hips.z -= setback;
    }

    hips.x += border.dot(lateral);
    hips.z += border.z * lateral.x - border.x * lateral.z;
    let lower = 0;
    let midstanceLower = 0;
    let supportLag = 0.018;
    let riseRate = 15;
    let limit = interpolated ? 0.26 : 0.23;
    for (const foot of feet) {
      const { ik, goal, swing, settle, landing, from, fromRest, progress, rollToe, downhill } =
        foot;
      foot.thigh.getWorldPosition(knee);
      const h = hypot(knee.x - goal.x, knee.z - goal.z);
      // A visitor stepping down two treads can land before the hips
      // clear the upper edge. Flex the leading knee to clear the riser.
      // Once the heel is below the last step this extra crouch would
      // pull the trailing knee down as soon as the weight transfers.
      // Use the step actually crossed even when the body turned and
      // changed support levels in the same observer update.
      const descending =
        interpolated &&
        deck &&
        !swing &&
        // Once a visitor has stopped facing uphill, the previous
        // return to a lower tread no longer calls for a downhill crouch.
        (!foot.atRest || downhill) &&
        landing.y < max(pelvisY, priorLevel) - stepHeight &&
        from.y - landing.y > 1.5 * deck.rise &&
        landing.y >= deck.top - (deck.count - 1) * deck.rise - soleThickness;
      const reach = ik.reach - (descending ? 0.07 : 0.014) * stairLoad;
      const extension = sqrt(max(0.16, reach ** 2 - h ** 2));
      const excess = knee.y - goal.y - extension;
      const support = swing ? smoothstep(progress, 0.52, 0.88) : settle ? 0 : 1;
      lower = max(lower, excess * support);
      // Out of a flight, a runner can still have one heel tucked high.
      // Reserve room for it when the other boot pulls the hips down.
      if (interpolated && !deck && !walk && swing && from.y - pelvisY > stepHeight)
        limit = min(limit, max(0.08, ik.reach * 0.58 - (foot.sole.y - level)));
      // Ease out of the crouch as an idle heel leaves a lower step.
      // On an uninterrupted climb the hips must rise with the next
      // stride to keep the supporting shin clear of the upper nosing.
      if (!interpolated && swing && fromRest) {
        if (walk === 1 && landing.y - from.y > stepHeight) riseRate = 6;
        // On descent the rear shin still needs to clear the upper tread
        // as the leading boot takes the load. Release the crouch sooner.
        if (downhill && from.y - pelvisY > stepHeight) riseRate = 24;
      }
      if (!swing && !settle) {
        // Approaching a landing, the body can already be off the
        // flight when the front heel is still coming down. Let the
        // hips rise with that step to keep the rear shin off the lip.
        if (
          interpolated &&
          !deck &&
          setback > 0 &&
          walk === 1 &&
          pelvisY - foot.anchor.y > stepHeight &&
          feet.some(
            (other) =>
              other !== foot &&
              (other.landing.y - other.from.y > stepHeight ||
                (other.fromRest && !other.swing && other.anchor.y >= pelvisY - soleThickness)),
          )
        )
          limit = min(limit, pelvisY - foot.anchor.y + soleThickness);
        // Allow for the heel rise when a planted boot rolls. If the
        // front knee folds completely, solving for the ankle pushes
        // the toe through the next riser.
        if (!interpolated && active && deck && walk === 1) {
          // On a restart the forward heel can still be descending when
          // both feet have left the swing phase. Keep the lower boot in
          // reach until that heel is ready to take the load.
          const other = foot === feet[0] ? feet[1]! : feet[0]!;
          if (
            foot.atRest &&
            !downhill &&
            other.atRest &&
            !other.swing &&
            foot.anchor.y < other.anchor.y &&
            other.sole.y - other.anchor.y > soleClearance
          ) {
            supportLag = soleClearance;
            midstanceLower = max(midstanceLower, excess);
          }
          const room = knee.y - goal.y - ik.folded - rollToe * 0.65;
          // A rolling toe also uses the clearance beneath the shin.
          // Keep the hips higher on ascent, especially in long boots.
          const clearance = downhill ? room : ik.reach * 0.416 - rollToe;
          limit = min(limit, max(0.14, min(room, clearance)));
        }
        // Keep a trailing guard clear on a two-step climb. For a shorter
        // step preserve the crouch until the leading heel takes the load.
        if (
          interpolated &&
          deck &&
          !deck.arc &&
          walk === 1 &&
          pelvisY - foot.anchor.y > stepHeight &&
          feet.some((f) => f !== foot && f.landing.y - foot.anchor.y > 1.5 * deck.rise) &&
          deck.s * lateral.z - deck.c * lateral.x > 0.85
        )
          limit = min(
            limit,
            max(deck.rise, h - deck.run, ik.reach * 0.416 - rollToe) + soleThickness,
          );
        // Across a downhill turn the upper boot can still be planted.
        if ((foot.atRest || !moving) && downhill && foot.anchor.y - pelvisY > stepHeight)
          limit = min(
            limit,
            max(0, knee.y - goal.y - ik.folded),
            ik.folded * (interpolated ? 0.24 : 0.56),
          );
        const loaded = 1 - smoothstep(foot.last / stance, 0.56, 0.82);
        midstanceLower = max(midstanceLower, excess * loaded);
      }
      // A trailing boot can pull the hips down as the other foot climbs.
      // Leave room for the front knee and, above one riser, the rolling toe
      // so that the shin does not lift both soles off the stairs.
      if (
        interpolated &&
        ground.library &&
        !ground.decline &&
        walk > 0.5 &&
        landing.y > pelvisY + stepHeight
      ) {
        const roll = rollToe * smoothstep(foot.sole.y - level, library.upper.rise, ik.folded);
        limit = min(limit, max(0, knee.y - goal.y - ik.folded - roll));
      }
      // On a walking ascent let the rear boot support the lowered hips.
      // A running visitor can already be rolling the toe towards a fixed
      // landing. Reserve knee room unless the high step below already does.
      if (interpolated && stairs && swing && landing.y - from.y > stepHeight) {
        // A high ankle behind the hip can exhaust knee room on a slow
        // restart. Leave more room early, while the body is still rising.
        const walking = walk === 1;
        const tucked =
          walking &&
          fromRest &&
          speed < 1 &&
          landing.y - from.y > 2 * deck!.rise &&
          goal.y - level > ik.folded - soleThickness &&
          offset.subVectors(origin, foot.sole).dot(direction) > 0;
        const room = tucked
          ? progress < 0.5 && hipOffset < 0.21
            ? -0.06
            : -0.02
          : walking
            ? 0.05
            : foot.locked && !foot.climb
              ? -0.06
              : 0;
        limit += room * (1 - smoothstep(progress, 0.77, 0.93));
      }
    }
    // Leave room for the front knee when a fast stride spans more than
    // two risers. Restore the full stance as the heel starts landing.
    for (const foot of feet) {
      const { climb, progress, fromRest } = foot;
      if (climb > 0) {
        // One long render frame can span several physics steps at launch.
        // Keep the shin above the riser as soon as the front boot lifts.
        const fold =
          smoothstep(progress, 0.02, !interpolated && fromRest ? 0.08 : 0.22) *
          (1 - smoothstep(progress, 0.55, 0.73));
        // Leaving the ground close to the full stair stance can strand
        // the rear toe as the front boot crosses two risers. Shift back
        // and flex through the transfer. A later lift needs the knee room.
        const carried =
          !interpolated && fromRest
            ? smoothstep(foot.takeoffPhase, 0.6, 0.61) *
              (1 - smoothstep(foot.takeoffPhase, 0.62, 2 / 3))
            : 0;
        // Let the pelvis travel forward before the rear leg straightens.
        hips.z -= 0.08 * fold ** 2 * climb * carried;
        limit = lerp(limit, lerp(0.082, 0.18, carried), fold * climb);
        // A delayed rise can jam the rolling boot under a folded knee.
        if (interpolated && fromRest && foot.takeoffPhase > 2 / 3)
          hipOffset = min(hipOffset, limit + soleClearance);
      }
    }
    lower = min(limit, lower);
    // Keep the loaded foot within reach. Near toe-off and in flight the
    // knees may extend briefly without pulling the hips down in one frame.
    const lastOffset = hipOffset;
    hipOffset = fresh
      ? lower
      : max(
          min(0.23, limit, midstanceLower) - supportLag,
          damp(hipOffset, lower, lower > hipOffset ? 28 : riseRate, dt),
        );
    // At rest the hips can follow the lowering heel over several frames.
    if (!fresh && !active && !interpolated) hipOffset = min(hipOffset, lastOffset + 2.9 * dt);
    // Bound the combined rise as the weight shifts, then ease out of the crouch.
    // The two outdoor flights have no deck. Limit the hip rise there
    // until the returning boot has had time to reach the lower tread.
    if (!fresh && !active && interpolated && (stairs || ground.library))
      hipOffset = max(
        hipOffset,
        lastOffset +
          (level - priorLevel) -
          dt * (ground.library ? 0.8 : feet.some((f) => f.settle) ? 1 : 0.45),
      );
    hips.y -= hipOffset;
    for (const foot of feet) {
      const { ik, goal, sole, swing, progress, outline, rotation, settle, landing, downhill } =
        foot;
      const outward = foot.side * (0.076 + 0.05 * brake);
      // Ease the free knee only after toe-off. Restore exact reach before landing.
      const softness = swing
        ? 0.105 * foot.stair * smoothstep(progress, 0, 0.2) * (1 - smoothstep(progress, 0.72, 0.98))
        : 0;
      let ankle = ik.solve(goal, rotation, lateral, outward, softness);
      // A cycle alone cannot predict the real shin angle across rigs or
      // after a sharp turn. Bound ankle flexion in the shoe's ground frame.
      // Allow the shin to lean downhill while the toe overhangs the step.
      const overhang =
        deck && !interpolated && foot.downhill && foot.atRest && foot.toeAxis < 0 && walk === 1;
      const range = swing ? 0.41 : overhang ? 0.62 : 0.5 - 0.12 * smoothstep(brake, 0, 0.25);
      inverseSlope.copy(foot.slope).invert();
      for (let pass = 0; pass < 2; pass++) {
        offset.subVectors(ik.knee, ankle).applyQuaternion(inverseSlope);
        const pitch = atan2(offset.z, offset.y);
        // A tucked heel may tip the toe just past vertical in midair.
        let rock = min(
          swing && (interpolated || deck) ? 1.65 : 1.51,
          clamp(foot.rock, pitch - range, pitch + 0.62),
        );
        // A small catch-up packet can start a visitor's swing with the
        // heel still flat. Ease into the required ankle rotation.
        if (interpolated && swing && walk === 1 && deck) {
          // A long render frame can already have folded the knee.
          rock = min(rock, max(pitch - 0.6, foot.takeoffRock + 0.08 + 5 * progress));
        }
        // Raising the sole and rolling a long boot can move the ankle
        // twice on the first riser. Allow a faster roll than at rest
        // while leaving room for the shin to follow the next step.
        if (
          !interpolated &&
          !fresh &&
          deck &&
          swing &&
          walk === 1 &&
          landing.y - foot.from.y > stepHeight
        )
          rock = min(rock, max(pitch - 0.6, foot.priorRock + 10 * dt));
        // During a return to rest the shin may catch up with a heel
        // already on its way up. Ease the required ankle rotation too.
        if (settle && landing.y - foot.from.y > stepHeight) {
          const eased = foot.rock + dt * 8;
          if (!interpolated) {
            // Two IK passes can each add rotation while the sole is
            // already rising. Limit the total roll from the previous pose
            // when the rear foot has to clear more than one tread.
            rock = min(rock, eased);
            if (deck && landing.y - foot.from.y > deck.rise + stepHeight)
              rock = min(rock, foot.priorRock + 6 * dt);
          } else if (deck && !downhill && deck.top - landing.y > stepHeight)
            rock = min(rock, max(pitch - 0.6, eased));
        }
        // Rolling a long boot can itself move the knee. Only repeat for
        // a large residual error, keeping a hard bound on work per frame.
        const tolerance = !interpolated && deck && swing ? 0.08 : 0.12;
        if (abs(rock - foot.rock) <= (pass ? tolerance : 0.001)) break;
        const base = rollBoot(foot, rock, ground);
        sole.y = max(sole.y, base);
        goal.add(sole);
        ankle = ik.solve(goal, rotation, lateral, outward, softness);
      }
      if (ankle.distanceToSquared(goal) < 0.008 ** 2) continue;
      // A reach limit can pull the toe across a nosing. Re-evaluate the
      // same sole at the displaced contact before drawing the boot.
      offset.subVectors(ankle, goal);
      const { x, y, z } = sole;
      let lift = 0;
      for (const { at } of outline) {
        lift = max(lift, ground(x + offset.x + at.x, z + offset.z + at.z) - y - offset.y - at.y);
      }
      // Once the rear leg reaches its limit, the hips can pull the toe
      // into the next riser. Start lifting before the toe crosses it.

      if (deck && !deck.arc && !swing && !settle && walk > 0) {
        const pull = -offset.x * deck.s - offset.z * deck.c;
        if (pull > soleClearance && offset.y > 0) {
          const tip = outline[outline.length - 1]!.at;
          const ahead = ground(
            x + offset.x + tip.x - deck.s * 0.05,
            z + offset.z + tip.z - deck.c * 0.05,
          );
          const rise = ahead - y - offset.y - tip.y;
          lift = max(lift, rise * smoothstep(pull, 0, interpolated ? 0.05 : 0.065));
        }
      }
      if (lift > 0.004) {
        goal.copy(ankle);
        // Only a moving shoe needs an extra margin. On a planted boot
        // it can push a fully folded shin forward through the next riser.
        goal.y += lift + (swing ? soleClearance : 0);
        // Raising an ankle directly below the hip can request a knee
        // bend beyond its limit. On descent keep a trailing swing behind
        // the hip when the nearer solution is on that side.
        foot.thigh.getWorldPosition(knee);
        offset.subVectors(goal, knee);
        const missing = ik.folded ** 2 - offset.lengthSq();
        if (missing > 0) {
          const dx = sin(foot.yaw);
          const dz = cos(foot.yaw);
          const along = dx * offset.x + dz * offset.z;
          const step =
            (interpolated && downhill && swing && along < 0 ? -1 : 1) *
              sqrt(along * along + missing) -
            along;
          goal.x += step * dx;
          goal.z += step * dz;
        }
        ankle = ik.solve(goal, rotation, lateral, outward);
        // The riser can force the trailing ankle higher after the contact
        // solve. Let the unloaded heel follow the newly bent shin.
        if (!interpolated && deck && walk === 1 && !swing && !downhill) {
          offset.subVectors(ik.knee, ankle).applyQuaternion(inverseSlope);
          const toeOff = min(1.51, atan2(offset.z, offset.y) - 0.67);
          if (toeOff > foot.rock + 0.04) {
            roll.setFromAxisAngle(xAxis, toeOff);
            rotation.copy(foot.slope).multiply(roll).multiply(foot.flat);
            ik.solve(goal, rotation, lateral, outward);
          }
        }
      }
    }
    // A narrow stance can leave both soles on the ground yet carry an
    // angled boot or a shin guard through the other leg. Resolve after
    // ankle roll, which can move the forefoot well beyond its anchor.
    // The library landing uses the same clearance before limiting a step.
    if (walk > 0.5 && !edge) {
      const a = feet[0]!,
        b = feet[1]!;
      const spacing = offset.subVectors(a.ik.ankle, b.ik.ankle).dot(lateral);
      const along = offset.z * lateral.x - offset.x * lateral.z;
      const width = a.width + b.width;
      const swing = a.swing || b.swing;
      // A swinging toe also passes the opposite shin. At rest, let
      // steering settle without sliding the heels as the toes turn.
      const extent = swing ? width * 2.3 : max(a.toe + a.heel, b.toe + b.heel);
      const close = 1 - smoothstep(abs(along), width, extent);
      const turn =
        (1 - smoothstep(idle, 0.05, 0.25)) *
        (signedAngle(a.yaw - heading) + signedAngle(b.yaw - heading)) *
        0.5;
      // Project the separation onto the boots' common transverse axis.
      // Leave room for the rolled edges, up to the ordinary hip stance.
      const room = min(
        a.spread + b.spread,
        (width + soleThickness + sin(turn) * along) / cos(turn),
      );
      const widen = max(0, room - spacing) * close;
      // Estimate the new span at the widest part of the guards. A
      // lateral ankle correction moves the knee about half as far.
      const knees = offset.subVectors(a.ik.knee, b.ik.knee).dot(lateral);
      const span = lerp(
        spacing + widen,
        knees + widen * 0.5,
        (a.guardHeight + b.guardHeight) * 0.5,
      );
      const gap = span - a.guard - b.guard;
      const open = 1 - smoothstep(gap, -0.035, soleThickness);
      if (widen > 0 || open > 0) {
        // Keep the loaded ankle fixed while the other boot passes. When
        // only the guards are close, rotate the knees around the leg axes.
        for (const foot of feet) {
          const share = swing ? Number(foot.swing) : 0.5;
          offset.copy(foot.ik.ankle).addScaledVector(lateral, foot.side * widen * share);
          foot.ik.solve(
            offset,
            foot.rotation,
            lateral,
            foot.side * (0.076 + 0.05 * brake + 0.35 * open),
          );
        }
      }
    }
    // Crossing a tread can move the solved ankle by a full riser.
    // Catching up between walking packets can briefly look like a jog.
    // Keep the visitor's last foot positions and support through the
    // blend, so the next walking update cannot skip half a stride.
    const stepping = !!ground.library && (interpolated ? walk > 0 : walk >= 0.98);
    const continuous = stepping && onSteps && !fresh;
    if (stepping)
      for (const foot of feet) {
        const { ankle } = foot.ik;
        const prior = foot.lastAnkle;
        if (onSteps && !fresh) {
          // If the landing on the pavement is more than a leg below takeoff,
          // let the leading heel descend at the full approach speed. The
          // trailing toe can only support the hips until it clears the lip.
          const ontoPavement =
            !interpolated &&
            ground.decline &&
            foot.from.y - foot.landing.y > foot.ik.reach &&
            libraryLocal(foot.landing.x, foot.landing.z).v > library.lower.first;
          const downhillSpeed = interpolated ? 4.5 : 4.85;
          const speedLimit = ground.decline && !ontoPavement ? downhillSpeed : 5;
          // Let the ankle keep up with the planned lift. Lagging behind
          // would catch the rear toe on the riser and lift the planted leg.
          const idleSpeed = foot.climbingToRest && foot.settle > 0 ? heelLiftSpeed : 2;
          const step = (interpolated && !active ? idleSpeed : speedLimit) * dt;
          const lift = 4 * dt;
          // Ease the heel into contact over the last part of the descent.
          const drop = ontoPavement && foot.sole.y - foot.landing.y > stepHeight ? step : lift;
          // When the heel holds the hips above a lower tread, lifting the
          // free boot at full speed would add a second upward impulse.
          const raise =
            !interpolated && ground.decline && foot.swing && lastLift > 0 ? 0.7 * dt : lift;
          const excess = ankle.y - clamp(ankle.y, prior.y - drop, prior.y + raise);
          if (abs(excess) > 0.0001 || ankle.distanceToSquared(prior) > step * step) {
            const retreat = max(0, excess) * 0.5;
            offset.set(
              ankle.x + retreat * outwardX,
              ankle.y - excess,
              ankle.z + retreat * outwardZ,
            );
            offset.sub(prior).clampLength(0, step).add(prior);
            foot.ik.solve(offset, foot.rotation, lateral, foot.side * (0.076 + 0.05 * brake));
          }
        }
        // Near a deeply flexed knee, the last part of the ankle's
        // approach can raise the knee faster than the ankle itself.
        // Shorten the approach and re-solve with both bone lengths intact.
        const change = abs(foot.ik.knee.y - foot.lastKneeY);
        const rise = 3.2 * dt;
        if (continuous && !ground.decline && change > rise) {
          offset.lerpVectors(prior, ankle, rise / change);
          foot.ik.solve(offset, foot.rotation, lateral, foot.side * (0.076 + 0.05 * brake));
        }
        offset
          .copy(foot.ankleToSole)
          .applyAxisAngle(xAxis, foot.rock)
          .applyQuaternion(foot.slope)
          .add(ankle);
        foot.centreDelta.subVectors(offset, foot.lastCentre);
        foot.lastCentre.copy(offset);
        prior.copy(ankle);
      }
    onSteps = stepping;
    if (fresh || !ground.library) lastShift = lastLift = 0;
    if (ground.library) {
      const measure = (bootClearance ??= stairClearance(hero));
      const loaded = interpolated ? stepping : walk > 0.5;
      const limit = library.upper.rise + soleThickness;
      let cost = Infinity;
      let soleGap = 0;
      let extension = 0;
      let reachDown = 0;
      let bestExtension = 0;
      let shift = 0;
      let height = 0;
      // The shift of the hips adds to the motion of both feet. Use the same
      // travel budget when releasing an offset as when choosing one.
      const travel = (offset: number, dy: number) => {
        const along = offset - lastShift;
        const up = dy - lastLift;
        let motion = 0;
        for (const foot of feet) {
          const d = foot.centreDelta;
          motion = max(
            motion,
            abs(foot.ik.knee.y - foot.lastKneeY + up),
            hypot(d.x + along * outwardX, d.y + up, d.z + along * outwardZ),
          );
        }
        return motion;
      };
      // Keep 2 mm above the 4 mm nosing. Check all armour for clearance,
      // but only the soles can carry the weight of the walker.
      const consider = (offset: number) => {
        const { gap, boot } = measure(offset);
        if (!Number.isFinite(boot)) return;
        // A slanted guard can cross a projecting strip between vertices.
        // Reserve another 12 mm through the transfer after a knee correction.
        const margin = extension > 0 || (braced && continuous) ? 0.018 : 0.006;
        const lift = max(margin - gap, loaded && boot > 0.022 ? 0.015 - boot : 0);
        const dy = clamp(lift, -limit, limit);
        const error = max(0, 0.005 - gap - dy, loaded ? boot + dy - 0.022 : 0);
        // Favour the smallest movement that keeps contact, penalising
        // abrupt changes of direction more than vertical stair travel.
        const adjustment = abs(offset - lastShift) + 0.35 * abs(dy - lastLift);
        let score = abs(offset) + abs(dy) + 2 * max(0, adjustment - dt * 1.5) + error * 60;
        // Releasing a shift as a heel swings forward can double the
        // visible motion. Include the body correction in the travel
        // of both knees and sole centres when choosing a clear pose.
        // Leave room for the heel to roll over a nosing on descent.
        if (continuous && (!interpolated || !ground.decline)) {
          const motion = travel(offset, dy);
          // A rising boot can absorb some lift at the knee. A descending
          // heel must still reach its support when it takes the load.
          const landing = !interpolated && ground.decline && dy < min(0, lastLift);
          score += (landing ? 12 : 10) * max(0, motion - (ground.decline ? 6 : 5.7) * dt);
        }
        // Descending, favour putting the weight on the leading boot before
        // the rear toe rolls off. Uphill, prefer the smallest correction.
        score += interpolated ? 0.2 * extension : 0.5 * (reachDown - extension);
        if (score < cost) {
          bestExtension = extension;
          soleGap = boot + dy;
          cost = score;
          shift = offset;
          height = dy;
        }
      };
      const search = () => {
        consider(0);
        // Stay within half a shoe length. Once the offset alone costs
        // more than the best correction, no further sample can improve it.
        // Preserve running flight phases and the simulation position.
        for (let i = 1; i <= 6 && cost > 0.015 * i; i++) {
          consider(0.015 * i);
          if (loaded) consider(-0.015 * i);
        }
      };
      search();
      // At the foot of a steep flight a late position can put a visitor's
      // hips several risers ahead of the loaded shoe. With both knees bent
      // the shin guards can touch first. Moving the whole body then lifts
      // both soles. Open the knees and test the actual tread again.
      // Try extending the stance leg as soon as the hips would sink.
      // A stop packet can otherwise arrive too late to transfer weight.
      const uphill =
        stepping &&
        interpolated &&
        !ground.decline &&
        dt > 0 &&
        ((soleGap > soleThickness && !measure(shift, height).supported) ||
          (continuous && (height < -soleThickness || travel(shift, height) > 6 * dt)));
      // On descent the trailing toe can pin the hips to the upper strip
      // just as the swing starts to fall. Reach for the next tread with
      // the stance leg instead of dropping both knees when the toe clears.
      if (
        continuous &&
        !interpolated &&
        ground.decline &&
        dt > 0 &&
        ((shift < 0 && height > 0) || travel(shift, height) > 6 * dt) &&
        feet.some((foot) => foot.swing && foot.last < 0.8 && foot.centreDelta.y < 0)
      ) {
        reachDown = min(lowerRun, 4 * dt);
        // Include the original pose in the same comparison as the trials.
        cost += 0.5 * reachDown;
      }
      if (uphill || reachDown > 0) {
        // When a boot needs to reach down to stay loaded, extend only
        // the stance leg. Pulling the swing foot down as well delays its
        // landing and adds the release of the crouch to the next step.
        const keepSwing = !uphill || height < 0;
        const extend = (drop: number) => {
          for (const foot of feet) {
            if (keepSwing && foot.swing) continue;
            // Use the same original target for each trial. IK still limits
            // the extension of each leg to its own bone lengths.
            offset.copy(foot.lastAnkle);
            offset.y -= drop;
            foot.centreDelta.sub(foot.ik.ankle);
            foot.ik.solve(offset, foot.rotation, lateral, foot.side * (0.076 + 0.05 * brake));
            foot.centreDelta.add(foot.ik.ankle);
          }
        };
        // Bound the extra reach by one short tread and the knee travel
        // available at this update rate. Keep the original pose as a choice.
        const step = (uphill ? min(lowerRun, 3.2 * dt) : reachDown) / 4;
        for (let i = 1; i <= 4; i++) {
          extension = step * i;
          extend(extension);
          search();
        }
        extend(bestExtension);
        for (const foot of feet) {
          foot.lastCentre.sub(foot.lastAnkle).add(foot.ik.ankle);
          foot.lastAnkle.copy(foot.ik.ankle);
        }
      }
      // On an uphill restart, releasing a crouch and lifting the boot in
      // one update doubles the rise. Keep clearance over the steel strip.
      if (continuous && !interpolated && !ground.decline && lastLift < 0) {
        const release = lastLift + 1.7 * dt;
        if (height > release) height = min(height, max(0.009 - measure(shift).gap, release));
      }
      // A heel can still roll on a nosing while the vertical probe
      // sees the tread below. Don't pull the hips back up and then
      // drop them on top of the ankle motion. Recheck both greaves.
      if (stepping && !interpolated && !fresh && ground.decline) {
        const pullBack = shift < 0 && height > 0;
        // Keep a crouch already supporting the heel. Resetting it to zero
        // as the boot rolls over a strip would lift both feet at once.
        const next = pullBack ? min(0, lastLift) : lastLift - 1.5 * dt;
        if (pullBack || next > height) {
          // Retain one sample of the previous shift until the heel rolls off.
          const along = pullBack ? clamp(lastShift, -0.015, 0) : shift;
          const { gap, boot, onEdge, supported } = measure(along, next);
          const rolling = onEdge && supported;
          if (
            gap + next >= 0.006 &&
            (rolling || boot + next <= 0.022) &&
            (!pullBack || travel(along, next) <= 6 * dt)
          ) {
            shift = along;
            height = next;
          } else if (!pullBack && boot + next > 0.022) {
            // Use the full contact tolerance before dropping the hips.
            // Two samples back, the trailing toe may still be on the lip.
            height = max(height, 0.022 - boot);
            const back = max(-0.09, shift - 0.03);
            const rear = measure(back, next);
            if (rear.gap + next >= 0.006 && rear.onEdge && rear.supported) {
              shift = back;
              height = next;
            }
          }
        }
      }
      // Resolve the remaining edge contact separately from the next step's
      // prediction. Only the visible pose follows the projecting trim.
      const rim = measure(shift, height, true);
      let retreat = rim.retreat;
      let raise = 0;
      // A heel rolling on the lip can lose its support in a fraction of
      // a millimetre. Check the raised pose against the strip itself.
      // The tread below it may be too low to support the same heel.
      if (
        retreat > 0 &&
        (rim.raise < retreat || !measure(shift + retreat, height).supported) &&
        (rim.boot + height + rim.raise <= 0.023 ||
          (loaded && measure(shift, height + rim.raise).supported))
      ) {
        raise = rim.raise;
        retreat = 0;
      }
      // When leaving the strip, releasing the whole offset in a single
      // update can add a second impulse to a moving ankle. A boot already
      // swinging uphill has less travel left along the stairs than vertically.
      // Release the horizontal offset at half the rate of the lift.
      const ease = lastRetreat - 0.25 * dt;
      if (continuous && ease > retreat) {
        const slower = measure(shift + ease, height + raise);
        if (slower.supported && slower.gap + height + raise >= 0.005) retreat = ease;
      }
      if (continuous && lastRaise > raise) {
        const room = 0.024 - measure(shift + retreat).boot - height;
        raise = max(raise, min(room, lastRaise - 0.5 * dt));
      }
      // The visible shoe can travel faster than its ankle as it rolls
      // over the toe. Include the lip and hip offsets in this last pass.
      // The ankle and pelvis can still descend together just after the
      // swing ends. Share the motion with the knee through weight transfer
      // while checking that a sole stays supported.
      const lift = height + raise;
      const up = lift - lastLift - lastRaise;
      if (continuous && ground.decline) {
        const along = shift + retreat - lastShift - lastRetreat;
        const budget = max(0.1, 6 * dt);
        for (const foot of feet) {
          const d = foot.centreDelta;
          if (!foot.swing && (interpolated || up * d.y <= 0)) continue;
          offset.set(d.x + along * outwardX, d.y + up, d.z + along * outwardZ);
          const span = offset.length();
          if (span <= budget) continue;
          offset.multiplyScalar(budget / span - 1).add(foot.lastAnkle);
          const bend = foot.side * (0.076 + 0.05 * brake);
          foot.ik.solve(offset, foot.rotation, lateral, bend);
          const check = measure(shift + retreat, lift, true);
          // Rechecking the same strip can leave a rounding residual at the contact plane.
          if (check.gap + lift < 0.0045 || check.boot + lift > 0.024 || check.retreat > 1e-9) {
            foot.ik.solve(foot.lastAnkle, foot.rotation, lateral, bend);
            continue;
          }
          foot.lastCentre.sub(foot.lastAnkle).add(foot.ik.ankle);
          foot.lastAnkle.copy(foot.ik.ankle);
        }
      }
      lastRaise = raise;
      lastRetreat = retreat;
      const angle = library.yaw - heading;
      hips.x += (shift + retreat) * sin(angle);
      hips.z += (shift + retreat) * cos(angle);
      hips.y += height + raise;
      if (stepping) for (const foot of feet) foot.lastKneeY = foot.ik.knee.y;
      lastShift = shift;
      braced = bestExtension > 0;
      lastLift = height;
    }
  }
  return { reset, pose };
}
