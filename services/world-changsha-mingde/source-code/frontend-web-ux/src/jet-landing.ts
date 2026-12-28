import * as T from "three";
import { changfengStance } from "./changfeng-stance";
import type { fieldStairContact } from "./field-plan";
import type { AirPose } from "./flight-transition";
import { stairShell } from "./stair-shell";

// The two 150 mm field risers can meet one boot while the movement capsule
// is still on the lower tread. Taller discontinuities are different levels.
const footholdRise = 0.34;
const soleGap = 0.008;
// The rendered grip strip is 4 mm above the tread. Preserve a small margin
// there while the regular vertex samples continue to set the stance height.
const stairShellGap = 0.00405;
const flatTouchdownGap = 0.006;
// Leave a micrometre for the round trip through the pitched rig's transform.
const flatDescentGap = 0.000001;
const contactGap = 0.01;
const ankleReleaseSpeed = 0.9;
const airFade = 0.18; // The player's Idle to Hover crossfade.
// The shared player sets ground Idle to 8 mm. Siming uses 22 mm for Changfeng.
const standingLift = 0.022 - 0.008;
const gaitBand = soleGap;
type Support = (x: number, z: number) => number | undefined;
// A region provides the exact connected floor for the entire expanded
// footprint and a conservative upper bound. Unknown regions use Support.
type SupportRegion = (
  west: number,
  east: number,
  north: number,
  south: number,
  rise: number,
) => number | { maximum: number; height: (x: number, z: number) => number } | undefined;

function edge(m: number[], min: T.Vector3, max: T.Vector3, row: number) {
  const x = m[row]!;
  const y = m[row + 4]!;
  const z = m[row + 8]!;
  return (
    x * (x >= 0 ? min.x : max.x) +
    y * (y >= 0 ? min.y : max.y) +
    z * (z >= 0 ? min.z : max.z) +
    m[row + 12]!
  );
}
type StairContact = NonNullable<ReturnType<typeof fieldStairContact>>;

// Work in the rig's own frame. Save the mixer output each frame, then restore
// it before the next sample so no offsets accumulate during a stalled frame.
export function jetLanding(root: T.Group) {
  const bone = (id: string) => root.getObjectByName(id)!;
  const rig = root.getObjectByName("ChangfengRig")!;
  const pelvis = bone("Pelvis");
  const chest = bone("Chest");
  const legs = ["L", "R"].map((side) => ({
    thigh: bone("Thigh_" + side),
    shin: bone("Shin_" + side),
    boot: bone("Boot_" + side),
    arm: bone("UpperArm_" + side),
    sign: side === "L" ? 1 : -1,
  }));
  const saved = [pelvis, chest, ...legs.flatMap((l) => [l.thigh, l.shin, l.boot, l.arm])].map(
    (node) => ({ node, p: new T.Vector3(), q: new T.Quaternion() }),
  );
  const setFlatStance = changfengStance(rig, pelvis, legs, soleGap);
  const takeoffPose: {
    node: T.Bone;
    groundPosition: T.Vector3;
    groundRotation: T.Quaternion;
    mixerPosition: T.Vector3;
    mixerRotation: T.Quaternion;
  }[] = [];
  rig.traverse((node) => {
    const joint = node as T.Bone;
    if (joint.isBone)
      takeoffPose.push({
        node: joint,
        groundPosition: new T.Vector3(),
        groundRotation: new T.Quaternion(),
        mixerPosition: new T.Vector3(),
        mixerRotation: new T.Quaternion(),
      });
  });
  const groundedRigOffset = new T.Vector3();
  const groundedRotation = new T.Quaternion();
  const groundedColumn = new T.Vector2();
  const rigOffset = new T.Vector3();
  // Each boot is rigidly skinned. Cache its shell for uneven ground and
  // its sole for the original flat touchdown correction.
  const boots = legs.map((leg) => ({
    ...leg,
    sole: [] as T.Vector3[],
    samples: [] as T.Vector3[],
    shell: [] as [T.Vector3, T.Vector3][],
    faces: [] as [T.Vector3, T.Vector3, T.Vector3][],
    ankleY: 0,
    previousAnkleY: 0,
    previousLift: 0,
    clearance: Infinity,
    uneven: false,
    neededLift: 0,
    lift: 0,
    bounds: new T.Box3(),
    sampled: {
      landing: false,
      calibrating: false,
      clearance: Infinity,
      uneven: false,
      matrix: new T.Matrix4(),
      floor: 0,
      rise: undefined as number | undefined,
      support: undefined as Support | undefined,
      region: undefined as SupportRegion | undefined,
      gait: false,
      stairs: undefined as StairContact | undefined,
      terrain: undefined as StairContact | undefined,
      stairBlend: 0,
    },
  }));
  {
    const seen = boots.map(() => new Map<string, T.Vector3>());
    rig.traverse((node) => {
      const mesh = node as T.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
      for (let side = 0; side < boots.length; side++) {
        const { boot, sole, samples, shell, faces, bounds } = boots[side]!;
        const points = seen[side]!;
        const joint = mesh.skeleton.bones.findIndex((node) => node === boot);
        if (joint < 0) continue;
        const vertices = new Map<number, T.Vector3>();
        const toBoot = new T.Matrix4().multiplyMatrices(
          mesh.skeleton.boneInverses[joint]!,
          mesh.bindMatrix,
        );
        for (let i = 0; i < position!.count; i++) {
          if (skinIndex!.getX(i) !== joint || skinWeight!.getX(i) !== 1) continue;
          const point = new T.Vector3().fromBufferAttribute(position!, i);
          const key = `${point.x},${point.y},${point.z}`;
          let projected = points.get(key);
          if (!projected) {
            const bottom = point.y <= 0.015;
            point.applyMatrix4(toBoot);
            bounds.expandByPoint(point);
            (bottom ? sole : samples).push(point);
            projected = new T.Vector3();
            shell.push([point, projected]);
            points.set(key, projected);
          }
          vertices.set(i, projected);
        }
        const index = mesh.geometry.index;
        for (let i = 0; i < (index?.count ?? position!.count); i += 3) {
          const a = vertices.get(index ? index.getX(i) : i);
          const b = vertices.get(index ? index.getX(i + 1) : i + 1);
          const c = vertices.get(index ? index.getX(i + 2) : i + 2);
          if (a && b && c) faces.push([a, b, c]);
        }
      }
    });
  }
  // Seek the nearest supports first so their clearance can bound the
  // rest of the boot. The shell still participates wherever it can change lift.
  let bootReach = 0;
  for (const { thigh, shin, boot, sole, samples } of boots) {
    samples.unshift(...sole);
    const shellRadiusSquared = samples.reduce((max, point) => Math.max(max, point.lengthSq()), 0);
    bootReach = Math.max(
      bootReach,
      thigh.position.length() +
        shin.position.length() +
        boot.position.length() +
        Math.sqrt(shellRadiusSquared),
    );
  }
  let changed = false;
  const savedRig = new T.Vector3();
  let rigMoved = false;
  let standingCalibration = 0;
  let contact: number | undefined;
  let idleTouchdown = false;
  let flatStance: { x: number; z: number; floor: number } | undefined;
  let lastSupport: { floor: number; time: number } | undefined;
  const treadClearance = stairShell();
  let hasTakeoffPose = false;
  let takeoffTime = 0;
  let carryingPose = false;
  function clearSupport() {
    lastSupport = undefined;
    for (const leg of boots) leg.previousLift = 0;
  }
  function restore() {
    standingCalibration = 0;
    idleTouchdown = false;
    if (rigMoved) {
      rig.position.copy(savedRig);
      rigMoved = false;
    }
    if (changed) {
      for (const { node, p, q } of saved) {
        node.position.copy(p);
        node.quaternion.copy(q);
      }
      changed = false;
    }
    if (carryingPose) {
      for (const { node, mixerPosition, mixerRotation } of takeoffPose) {
        node.position.copy(mixerPosition);
        node.quaternion.copy(mixerRotation);
      }
      carryingPose = false;
    }
  }
  function savePose() {
    if (changed) return;
    for (const { node, p, q } of saved) {
      p.copy(node.position);
      q.copy(node.quaternion);
    }
    changed = true;
  }
  function rememberGround(phase: AirPose["phase"] | undefined, standing: boolean) {
    if (phase === "launch") return;
    takeoffTime = 0;
    hasTakeoffPose = (phase === "touchdown" || standing) && boots.some(({ uneven }) => uneven);
    if (!hasTakeoffPose) return;
    groundedColumn.set(root.position.x, root.position.z);
    rig.getWorldPosition(groundedRigOffset).sub(root.position);
    groundedRotation.copy(root.quaternion);
    for (const { node, groundPosition, groundRotation } of takeoffPose) {
      groundPosition.copy(node.position);
      groundRotation.copy(node.quaternion);
    }
  }
  function resumeLaunch(x: number, feet: number, z: number, dt: number) {
    if (!hasTakeoffPose) return;
    if (!takeoffTime && (x !== groundedColumn.x || z !== groundedColumn.y)) {
      hasTakeoffPose = false;
      return;
    }
    takeoffTime += dt;
    const blend = T.MathUtils.smoothstep(takeoffTime, 0, airFade);
    if (blend === 1) {
      hasTakeoffPose = false;
      return;
    }
    // Keep the last rendered rig origin relative to the physical pilot.
    // Carry the grounded model offset here so the flying rig's local Y
    // can return to its rest value. Then solve today's boot clearances.
    root.quaternion.slerp(groundedRotation, 1 - blend);
    rig.getWorldPosition(rigOffset).sub(root.position);
    root.position.set(
      T.MathUtils.lerp(x + groundedRigOffset.x - rigOffset.x, root.position.x, blend),
      T.MathUtils.lerp(feet + groundedRigOffset.y - rigOffset.y, root.position.y, blend),
      T.MathUtils.lerp(z + groundedRigOffset.z - rigOffset.z, root.position.z, blend),
    );
    carryingPose = true;
    for (const {
      node,
      groundPosition,
      groundRotation,
      mixerPosition,
      mixerRotation,
    } of takeoffPose) {
      mixerPosition.copy(node.position);
      mixerRotation.copy(node.quaternion);
      node.position.lerp(groundPosition, 1 - blend);
      node.quaternion.slerp(groundRotation, 1 - blend);
    }
  }
  function saveRig() {
    if (rigMoved) return;
    savedRig.copy(rig.position);
    rigMoved = true;
  }
  function liftRig(offset: number) {
    if (!offset) return;
    saveRig();
    rig.position.y = savedRig.y + offset;
  }
  function apply(pose: AirPose | undefined, time: number, idle = false) {
    const standing = idle ? standingLift : 0;
    idleTouchdown = idle && pose?.phase === "touchdown" && pose.compression > 0;
    if (pose?.phase !== "touchdown") {
      contact = undefined;
      standingCalibration = pose ? 0 : standing;
      liftRig(standing);
      return;
    }
    // Let the mixer reach the first contact pose before taking weight.
    contact ??= time;
    const elapsed = time - contact;
    const load = pose.compression * T.MathUtils.smoothstep(elapsed, 0, 0.08);
    if (load) {
      savePose();
      const upper = legs[0]!.shin.position.length();
      const lower = legs[0]!.boot.position.length();
      // Let the Idle animation take over the joint angles as the fade ends.
      // The pelvis retains the longer weight shift while the boots settle.
      const compression = 0.17 * load * (1 - T.MathUtils.smoothstep(elapsed, 0.13, 0.23));
      const flex = 0.61 * compression;
      const shin = Math.asin((upper * Math.sin(flex)) / lower);
      const hipFlex = 0.61 * 0.22 * load;
      const hipShin = Math.asin((upper * Math.sin(hipFlex)) / lower);
      pelvis.position.y -= upper * (1 - Math.cos(hipFlex)) + lower * (1 - Math.cos(hipShin));
      chest.rotateX(0.24 * compression);
      for (const l of legs) {
        l.thigh.rotateX(-flex);
        l.shin.rotateX(flex + shin);
        l.boot.rotateX(-shin);
        l.arm.rotateZ(l.sign * 0.3 * compression);
      }
    }
    const release = T.MathUtils.smoothstep(elapsed, 0.16, 0.34);
    if (release === 1 || !pose.compression || boots.some(({ sole }) => !sole.length)) {
      standingCalibration = standing;
      liftRig(standing);
      return;
    }
    // Keep the 22 mm airborne model offset continuous as the ground pose
    // switches to 8 mm. Ease into the actual sole support during the fade.
    const support = T.MathUtils.smoothstep(elapsed, 0, 0.045);
    let correction = standingLift;
    if (support) {
      let lowest = Infinity;
      for (const { boot, sole } of boots) {
        boot.updateWorldMatrix(true, false);
        const m = boot.matrixWorld.elements;
        for (const p of sole) {
          lowest = Math.min(lowest, m[1]! * p.x + m[5]! * p.y + m[9]! * p.z + m[13]!);
        }
      }
      const offset = T.MathUtils.clamp(pose.height + soleGap - lowest, -0.022, 0.022);
      correction = T.MathUtils.lerp(standingLift, offset, support);
    }
    standingCalibration = standing * release;
    liftRig(T.MathUtils.lerp(correction, standing, release));
  }
  const hip = new T.Vector3();
  const knee = new T.Vector3();
  const ankle = new T.Vector3();
  const target = new T.Vector3();
  const axis = new T.Vector3();
  const bend = new T.Vector3();
  const forward = new T.Vector3();
  const origin = new T.Vector3();
  const from = new T.Vector3();
  const to = new T.Vector3();
  const turn = new T.Quaternion();
  const world = new T.Quaternion();
  const parent = new T.Quaternion();
  const orientation = new T.Quaternion();

  function aim(joint: T.Object3D, child: T.Object3D, next: T.Vector3) {
    joint.getWorldPosition(origin);
    child.getWorldPosition(from).sub(origin).normalize();
    to.subVectors(next, origin).normalize();
    turn.setFromUnitVectors(from, to);
    joint.getWorldQuaternion(world).premultiply(turn);
    joint.parent!.getWorldQuaternion(parent).invert();
    joint.quaternion.multiplyQuaternions(parent, world);
  }

  // Move the ankle vertically with a two-joint solve. Keep the animated
  // boot orientation, horizontal contact and both original link lengths.
  function raiseBoot(leg: (typeof boots)[number], lift: number) {
    leg.thigh.getWorldPosition(hip);
    leg.shin.getWorldPosition(knee);
    leg.boot.getWorldPosition(ankle);
    const upper = hip.distanceTo(knee);
    const lower = knee.distanceTo(ankle);
    target.copy(ankle).y += lift;
    axis.subVectors(target, hip);
    const reach = axis.length();
    if (reach >= upper + lower || reach <= Math.abs(upper - lower)) return false;
    axis.divideScalar(reach);

    // Straight legs have no well-defined bend plane. Fold the knee in the
    // direction the pilot faces whenever the sampled bend is negligible.
    bend.subVectors(knee, hip).addScaledVector(axis, -bend.dot(axis));
    forward.set(0, 0, -1).applyQuaternion(root.getWorldQuaternion(world));
    forward.addScaledVector(axis, -forward.dot(axis));
    if (bend.dot(forward) < 0.008) bend.copy(forward);
    bend.normalize();
    const along = (upper * upper + reach * reach - lower * lower) / (2 * reach);
    knee
      .copy(hip)
      .addScaledVector(axis, along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)));
    savePose();
    leg.boot.getWorldQuaternion(orientation);
    aim(leg.thigh, leg.shin, knee);
    aim(leg.shin, leg.boot, target);
    leg.boot.quaternion.multiplyQuaternions(
      leg.shin.getWorldQuaternion(parent).invert(),
      orientation,
    );
    return true;
  }

  function flatFootprint(floor: number, rise: number, region: SupportRegion) {
    // Cover the full reach of both legs so a boot can rotate and leave the
    // initial footprint during the fade without crossing into another tread.
    pelvis.getWorldPosition(origin);
    const { x, z } = origin;
    return region(x - bootReach, x + bootReach, z - bootReach, z + bootReach, rise) === floor;
  }

  function adapt(
    floor: number,
    feet: number,
    support: Support,
    rise?: number,
    gait = false,
    stairs?: StairContact,
    stairBlend = 0,
    phase?: AirPose["phase"],
    time = 0,
    region?: SupportRegion,
    terrain = stairs,
    stationary = false,
  ) {
    const landing = phase === "descent" || phase === "touchdown";
    const takingOff = phase === "launch" && carryingPose;
    if (feet - floor > footholdRise + 0.15) {
      flatStance = undefined;
      clearSupport();
      return;
    }
    if (
      (!landing && !takingOff) ||
      (lastSupport &&
        (time < lastSupport.time || Math.abs(floor - lastSupport.floor) > footholdRise))
    )
      clearSupport();
    const flatTouchdown =
      phase === "touchdown" &&
      idleTouchdown &&
      !gait &&
      !stairs &&
      rise !== undefined &&
      region !== undefined &&
      boots.every(({ previousLift }) => !previousLift) &&
      flatFootprint(floor, rise, region);
    if (flatTouchdown) {
      // Drop already bends the knees and lowers the pelvis. On verified flat
      // ground use that weight transfer and let Idle finish the release.
      restore();
      standingCalibration = standingLift;
      liftRig(standingLift);
    }
    const { x, z } = root.position;
    const sameSupport = x === flatStance?.x && z === flatStance.z && floor === flatStance.floor;
    const standingFlat =
      stationary &&
      (flatTouchdown ||
        (sameSupport &&
          !phase &&
          !gait &&
          !stairs &&
          rise !== undefined &&
          region !== undefined &&
          flatFootprint(floor, rise, region)));
    if (standingFlat) {
      if (!sameSupport) flatStance = { x, z, floor };
      // Plant both feet when the ground action takes over. Starting another
      // motion restores the mixer output before the next action is sampled.
      savePose();
      setFlatStance(floor);
    } else flatStance = undefined;
    const maxDrop =
      (phase === "touchdown" || takingOff) && lastSupport
        ? ankleReleaseSpeed * (time - lastSupport.time)
        : Infinity;
    const ceiling = Math.max(floor + footholdRise, stairs?.maximum ?? -Infinity);
    const contactBand = gait && !stairs ? gaitBand : 0;
    const contactTop = soleGap + contactBand;
    const calibrating = standingCalibration > 0 && !gait;
    const measureContact = landing || calibrating;
    // Include points that can reach the contact band after the standing lift is removed.
    const probeTop =
      ceiling + (measureContact ? contactGap : contactTop) + (calibrating ? standingLift : 0);
    const approachRise = stairBlend * (stairs?.riser ?? 0);
    // Widen the algebraic ceiling to cover rounding in the height acceptance test.
    const upperSupport =
      ceiling + 2 * Number.EPSILON * (Math.abs(floor) + Math.max(Math.abs(ceiling), footholdRise));
    for (const leg of boots) {
      leg.boot.updateWorldMatrix(true, false);
      const matrix = leg.boot.matrixWorld;
      const cached = leg.sampled;
      leg.ankleY = matrix.elements[13]!;
      // Only callers querying static terrain opt in. The connected floor
      // is part of the key, since one X/Z can stand on different storeys.
      if (
        rise !== undefined &&
        cached.rise === rise &&
        cached.floor === floor &&
        cached.support === support &&
        cached.region === region &&
        cached.gait === gait &&
        cached.landing === landing &&
        cached.calibrating === calibrating &&
        cached.stairs === stairs &&
        cached.terrain === terrain &&
        cached.stairBlend === stairBlend &&
        cached.matrix.equals(matrix)
      ) {
        leg.clearance = cached.clearance;
        leg.uneven = cached.uneven;
        continue;
      }
      const m = matrix.elements;
      const { min, max } = leg.bounds;
      const lowest =
        m[1]! * (m[1]! >= 0 ? min.x : max.x) +
        m[5]! * (m[5]! >= 0 ? min.y : max.y) +
        m[9]! * (m[9]! >= 0 ? min.z : max.z) +
        m[13]!;
      let clearance = measureContact ? Infinity : contactTop;
      let uneven = false;
      if (lowest <= probeTop) {
        // The extrema use the same arithmetic and order as the actual points.
        // Each coefficient selects the endpoint that rounds toward that edge.
        const local =
          rise !== undefined && region
            ? region(
                edge(m, min, max, 0),
                edge(m, max, min, 0),
                edge(m, min, max, 2),
                edge(m, max, min, 2),
                rise,
              )
            : undefined;
        const constant = typeof local === "number" ? local : undefined;
        const maximum = typeof local === "number" ? local : local?.maximum;
        const groundAt = typeof local === "object" ? local.height : support;
        for (const p of leg.samples) {
          const y = m[1]! * p.x + m[5]! * p.y + m[9]! * p.z + m[13]!;
          if (y > probeTop) continue;
          // Once a sampled height proves uneven support, a point can change
          // the lift only if even its highest acceptable ground beats the minimum.
          if ((gait || uneven) && y - upperSupport >= clearance) continue;
          if (maximum !== undefined) {
            // Preserve the first uneven sample, which selects the correction.
            // The stair path already applies this cull to individual heights.
            if (
              stairs ? y - maximum - approachRise >= clearance : uneven && y - maximum > clearance
            )
              continue;
          }
          let x = 0;
          let z = 0;
          if (stairs || constant === undefined) {
            x = m[0]! * p.x + m[4]! * p.y + m[8]! * p.z + m[12]!;
            z = m[2]! * p.x + m[6]! * p.y + m[10]! * p.z + m[14]!;
          }
          const height = constant ?? groundAt(x, z);
          if (height === undefined) continue;
          if (stairs && y - height - approachRise >= clearance) continue;
          const tread = stairs?.height(x, z, height, stairBlend);
          if (tread === undefined && Math.abs(height - floor) > footholdRise) continue;
          uneven ||= Math.abs(height - floor) > 0.001;
          clearance = Math.min(clearance, y - (tread ?? height));
        }
        if (terrain && rise === 0) {
          const shellOffset = soleGap - stairShellGap;
          const threshold = clearance - shellOffset;
          const clipped = treadClearance(
            terrain,
            matrix,
            leg.bounds,
            leg.shell,
            leg.faces,
            floor,
            ceiling - floor,
            threshold,
          );
          if (clipped < threshold) {
            uneven = true;
            clearance = clipped + shellOffset;
          }
        }
      }
      if (rise !== undefined) {
        cached.matrix.copy(matrix);
        cached.floor = floor;
        cached.rise = rise;
        cached.support = support;
        cached.region = region;
        cached.gait = gait;
        cached.stairs = stairs;
        cached.terrain = terrain;
        cached.stairBlend = stairBlend;
        cached.clearance = clearance;
        cached.uneven = uneven;
        cached.landing = landing;
        cached.calibrating = calibrating;
      }
      leg.clearance = clearance;
      leg.uneven = uneven;
    }
    const flatDescent =
      phase === "descent" &&
      !gait &&
      !stairs &&
      rise !== undefined &&
      region !== undefined &&
      boots.every(({ uneven }) => !uneven) &&
      boots.some(({ clearance }) => clearance < flatDescentGap) &&
      flatFootprint(floor, rise, region);
    let lower = 0;
    if (
      flatDescent ||
      flatTouchdown ||
      standingFlat ||
      (calibrating && boots.some(({ uneven }) => uneven))
    ) {
      const nearest = boots.reduce((gap, { clearance }) => Math.min(gap, clearance), Infinity);
      if (flatDescent) {
        // Keep the Drop pose and move its shell straight up on verified flat ground.
        lower = nearest - flatDescentGap;
        saveRig();
        rig.getWorldPosition(origin).y -= lower;
        rig.position.copy(rig.parent!.worldToLocal(origin));
      } else {
        // Retain the standing offset where the nearest boot can still take
        // weight. The flat Drop fade uses its own tread clearance.
        lower =
          flatTouchdown || standingFlat
            ? Math.min(0, nearest - flatTouchdownGap)
            : Math.min(standingCalibration, Math.max(0, nearest - soleGap));
        rig.position.y -= lower;
      }
    }
    for (const leg of boots) {
      leg.clearance -= lower;
      leg.ankleY -= lower;
      const { clearance, uneven } = leg;
      let lift = 0;
      if (clearance < contactTop) {
        if (stairs || uneven) lift = Math.max(0, soleGap - clearance);
        else if (contactBand) {
          // A smooth contact band softens the joint change when the flat
          // ground fade moves a nearly straight leg out of its correction.
          lift = Math.max(
            soleGap - clearance,
            clearance < soleGap - contactBand
              ? 0
              : (contactTop - clearance) ** 2 / (4 * contactBand),
          );
        }
      }
      leg.neededLift = lift;
      // Limit the ankle release across treads using the corrected rig position.
      leg.lift =
        takingOff || (uneven && leg.previousLift)
          ? Math.max(lift, leg.previousAnkleY - leg.ankleY - maxDrop)
          : lift;
    }
    let supporting: (typeof boots)[number] | undefined;
    let heldContact = false;
    for (const leg of boots) {
      heldContact ||= leg.clearance + leg.lift <= contactGap;
      if (
        leg.clearance + leg.neededLift <= contactGap &&
        (!supporting || leg.lift - leg.neededLift < supporting.lift - supporting.neededLift)
      )
        supporting = leg;
    }
    // Keep at least one available contact during a transfer between treads.
    if (!takingOff && !heldContact && supporting) supporting.lift = supporting.neededLift;
    for (const leg of boots) {
      let lift = leg.lift;
      if (lift && !raiseBoot(leg, lift)) {
        lift =
          lift !== leg.neededLift && leg.neededLift && raiseBoot(leg, leg.neededLift)
            ? leg.neededLift
            : 0;
      }
      leg.previousAnkleY = leg.ankleY + lift;
      leg.previousLift = landing ? lift : 0;
    }
    if (landing || takingOff) {
      if (lastSupport) {
        lastSupport.floor = floor;
        lastSupport.time = time;
      } else lastSupport = { floor, time };
    }
  }
  return {
    restore,
    apply,
    adapt,
    bootReach,
    rememberGround,
    resumeLaunch,
    raiseRig(height: number) {
      if (!height) return;
      saveRig();
      rig.position.y += height;
    },
    reset() {
      restore();
      contact = undefined;
      flatStance = undefined;
      clearSupport();
      hasTakeoffPose = false;
      takeoffTime = 0;
      for (const leg of boots) leg.sampled.support = undefined;
    },
  };
}
