import { teachingCameraReach, teachingCameraSight } from "./teaching-camera";
import { northCameraSight } from "./north-camera";
import { lakeEye, lakeLens } from "./lake-flight";
import * as T from "three";
import { dananPlantingReach, nearDananPlanting } from "./danan-planting";
import { zuyingGlassEye } from "./building-approach";
import type { Game, Obstacle } from "./game";
import { nearbyObstacles } from "./obstacle-grid";
import { standHeight } from "./shangxian";
import { fieldLevel } from "./heightmap";
import { dockCameraBlocked } from "./training-dock";
import { entranceBoom, microscopePier, nearTightEntrance } from "./entrance-camera";
import {
  angleBetween,
  boundsSightReach,
  narrowBoom,
  nearNarrowWalk,
  nearRetainingWall,
  slopeBoom,
  slopeSightReach,
} from "./slope-camera";
import { terrainHeight, tunnelZ, tunnelFloor, lakeLevel } from "./relief";
import { furongPlazaFraming } from "./furong-plaza";
import { furongCameraSight } from "./furong-camera";
import {
  tunnelBodyGap,
  tunnelBoomLimit,
  tunnelLensBlocked,
  tunnelLensRadius,
  tunnelPivot,
  tunnelReach,
} from "./tunnel-camera";
import { qinyeArrivalShoulder } from "./qinye-front";
import { canReadInscription } from "./chen-plaza";
import {
  chemistryLinkEye,
  chemistrySightAt,
  chemistryLensBlocked as frontageLensBlocked,
} from "./chemistry-camera";
import { taiwanSightAt } from "./taiwan-camera";
import { yanwuSightAt, yanwuShoulders } from "./yanwu-camera";
import { qinyeCamera, seatedEye } from "./qinye-camera";
import type { QinyeChair } from "./qinye-seat";
import { huaqiaoArrivalTilt } from "./huaqiao-approach";
import { policeChaseTilt } from "./police-approach";
import {
  cameraReach,
  ChaseMotion,
  groundCameraLift,
  ridingTarget,
  walkingBoom,
  walkingFov,
} from "./chase-motion";

export function chaseState(reduced: Chase["reduced"]): Chase {
  return {
    motion: new ChaseMotion(),
    reduced,
    air: 0,
    wing: 0,
    chute: 0,
    bridge: 0,
    shoulder: 0,
    policeTilt: 0,
    reveal: 1,
    roadPitch: 0,
    gardenReach: Infinity,
    entranceTurn: 0,
    location: -1,
  };
}
type WalkPost = { obstacle: Obstacle; side: number; turn: number };
type Chase = {
  motion: ChaseMotion;
  reduced: Pick<MediaQueryList, "matches">;
  air: number;
  wing: number;
  chute: number;
  bridge: number;
  shoulder: number;
  policeTilt: number;
  reveal: number;
  roadPitch: number;
  gardenReach: number;
  entranceTurn: number;
  narrowEye?: { bearing: number; reach: number };
  walkEye?: { x: number; z: number; view: number; pitch: number; turn: number; post?: WalkPost };
  yanwuBoomVertical?: number;
  qinyeEye?: ReturnType<typeof qinyeCamera>;
  location: number;
};
function walkingPost(
  game: Game,
  x: number,
  z: number,
  fx: number,
  fz: number,
  reach: number,
  previous: WalkPost | undefined,
): WalkPost | undefined {
  if (previous) {
    const { obstacle, side, turn } = previous;
    // Keep the chosen side until the entire return arc is past the post.
    const distance = Math.hypot(x - obstacle.x, z - obstacle.z);
    if (distance < reach + Math.max(obstacle.w, obstacle.d) * 0.72 + 0.18 && turn > 0) {
      const near = 1 - T.MathUtils.smoothstep(distance, 1.5, reach + 0.25);
      return { obstacle, side, turn: Math.max(turn, near * 1.8) };
    }
  }
  if (game.speed < 0.18) return;
  let best = Math.min(reach + 0.25, 3.65);
  let post: WalkPost | undefined;
  const tx = Math.sin(game.player.yaw);
  const tz = -Math.cos(game.player.yaw);
  for (const obstacle of nearbyObstacles(game.obstacles, x, z, best)) {
    if (
      obstacle.outline ||
      obstacle.wallTop !== undefined ||
      obstacle.height < 1.55 ||
      Math.max(obstacle.w, obstacle.d) > 1.1
    )
      continue;
    const dx = obstacle.x - x;
    const dz = obstacle.z - z;
    const distance = Math.hypot(dx, dz);
    if (distance >= best || dx * fx + dz * fz > 0.55) continue;
    if (dx * tx + dz * tz < -0.2) continue;
    best = distance;
    const side = Math.sign(fx * dz - fz * dx) || 1;
    const near = 1 - T.MathUtils.smoothstep(distance, 1.5, reach + 0.25);
    post = { obstacle, side, turn: near * 1.8 };
  }
  return post;
}

export function follow(
  game: Game,
  camera: T.PerspectiveCamera,
  chase: Chase,
  dt: number,
  diningSeat?: QinyeChair,
  classroomSeat = false,
  readingFov?: number,
) {
  if (game.seated && diningSeat) {
    chase.qinyeEye = qinyeCamera(game, camera, diningSeat, chase.qinyeEye, dt);
    chase.narrowEye = chase.walkEye = undefined;
    chase.policeTilt = 0;
    return;
  }
  chase.qinyeEye = undefined;
  if (game.seated) {
    // Keep the chalk text and graph in frame on portrait screens.
    const standard = camera.aspect < 1 ? 74 : 62;
    const fov =
      readingFov ??
      (classroomSeat
        ? T.MathUtils.clamp(
            T.MathUtils.radToDeg(2 * Math.atan(0.466 / camera.aspect)),
            standard,
            106,
          )
        : standard);
    if (fov !== camera.fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const { x, z } = game.player;
    const eye = game.height + seatedEye;
    camera.position.set(x, eye, z);
    camera.lookAt(x + Math.sin(game.view), eye - Math.tan(game.pitch), z - Math.cos(game.view));
    chase.narrowEye = chase.walkEye = undefined;
    chase.policeTilt = 0;
    return;
  }
  // Blend camera offsets rather than smoothing the world position. The camera
  // follows the actual pilot even during a fast dive or a map teleport.
  const damp = T.MathUtils.damp;
  chase.air = damp(chase.air, game.flying ? 1 : 0, 6, dt);
  chase.wing = damp(chase.wing, game.biking ? 1 : 0, 9, dt);
  // Pull out with the fabric. Ease in independently if a go-around cuts it short.
  chase.chute = Math.max(game.canopy, damp(chase.chute, game.canopy, 10, dt));
  const mech = game.character === "changfeng";
  const canopy = game.firstPerson || mech ? 0 : chase.chute;
  const air = Math.max(canopy, chase.air);
  const lerp = T.MathUtils.lerp;
  // Keep the foreground and skyline in frame when looking up a tall façade.
  const wide = game.flying ? 0 : T.MathUtils.smoothstep(-game.pitch, 0.22, 0.52);
  const onFoot =
    !game.firstPerson &&
    !game.flying &&
    !game.boating &&
    !game.driving &&
    !game.biking &&
    !game.falling;
  const baseFov = camera.aspect < 1 ? 66 : 61;
  const hood = game.driving && game.hoodView;
  // Fade out the lake framing as the pilot leaves the basin. It never
  // locks look direction, pitch, height or position.
  const lake =
    game.flying && game.firstPerson && game.daylight === 1
      ? 1 -
        T.MathUtils.smoothstep(
          Math.hypot(game.player.x - lakeEye.x, game.player.z - lakeEye.z),
          44,
          120,
        )
      : 0;
  const lens = hood
    ? T.MathUtils.clamp(T.MathUtils.radToDeg(2 * Math.atan(0.46 / camera.aspect)), 66, 88)
    : onFoot
      ? walkingFov(camera.aspect, baseFov)
      : lerp(baseFov, lakeLens(camera.aspect), lake);
  let fov =
    lens +
    chase.motion.lens(game, dt, chase.reduced.matches || hood) +
    20 * wide +
    (game.flying ? 0 : 6 * T.MathUtils.smoothstep(-game.pitch, 0.51, 0.56));
  let { x, z } = game.subject;
  const fx = Math.sin(game.view),
    fz = -Math.cos(game.view);
  const under = game.underground;
  // Dampen the change in slope through crests instead of moving the
  // eye off the ground. A teleport starts on its own tangent immediately.
  const support = game.footSupport;
  const walking = (game.walkingOnGround || game.onFootbridge) && !under;
  // Fade the automatic tilt into and out of a flight. At a switchback the
  // walker can turn on a level landing without the view nodding twice.
  let grade = game.groundGrade(game.view);
  if (support?.deck.count) {
    const d = support.deck;
    const along = d.arc
      ? Math.hypot(x - d.arc.x, z - d.arc.z) - d.arc.inner - d.depth
      : (x - d.x) * d.s + (z - d.z) * d.c;
    const end = d.depth - Math.abs(along);
    const blend = T.MathUtils.smoothstep(end, 0, Math.min(1.1, d.depth * 0.83));
    grade *= blend * (game.roomView ? 0.48 : 0.61);
  }
  const tangent = Math.atan(T.MathUtils.clamp(grade, -0.42, 0.42));
  const relocated = chase.location !== game.relocations;
  chase.roadPitch =
    relocated || under || game.flying || game.boating || game.onRoof
      ? tangent
      : damp(chase.roadPitch, tangent, walking ? 6 : 9, dt);
  const footY = chase.motion.elevation(game.walkCameraHeight(support), dt, walking, relocated);
  chase.location = game.relocations;
  // Keep the roadside placard and the gold lintel clear of the avatar on arrival.
  // Release the framing as soon as the player walks or moves the view.
  const policeTilt =
    onFoot && walking && game.framingArrival && game.manualView <= 0 && Math.abs(game.speed) <= 0.1
      ? policeChaseTilt(x, z, game.view) || huaqiaoArrivalTilt(x, z, game.view, mech)
      : 0;
  chase.policeTilt = relocated ? policeTilt : damp(chase.policeTilt, policeTilt, 8, dt);
  const pitch =
    game.pitch +
    (onFoot ? chase.policeTilt : 0) +
    (game.firstPerson && game.boating ? 0.15 : 0) -
    chase.roadPitch * 0.82;
  if (hood) {
    if (fov !== camera.fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    game.closeCamera = false;
    // Just above the windscreen. Rotate the mount with the actual slope
    // while the horizon follows the damped grade of the viewing direction.
    const grade = game.groundGrade(game.car.yaw);
    const length = Math.hypot(1, grade);
    const along = (0.7 - 1.33 * grade) / length;
    x += Math.sin(game.car.yaw) * along;
    z -= Math.cos(game.car.yaw) * along;
    const y = game.height + (1.33 + 0.7 * grade) / length;
    camera.position.set(x, y, z);
    camera.lookAt(x + fx, y - Math.tan(pitch), z + fz);
    chase.narrowEye = chase.walkEye = undefined;
    return;
  }
  const seated = game.boating || game.biking;
  const eye =
    game.paddle === "kayak"
      ? 0.982
      : game.paddle === "sup"
        ? 1.78
        : game.biking
          ? 1.39
          : game.boating
            ? 1.45
            : 1.62;
  const groundFocus =
    game.paddle === "kayak"
      ? 0.91
      : game.paddle === "sup"
        ? 1.3
        : game.driving
          ? 1.6
          : game.boating
            ? 1.42
            : game.biking
              ? 1.3
              : 1.56;
  if (game.firstPerson && game.paddle) {
    // Sit over the kayak seat, not over the bow hand. The standing
    // rider looks past the upper grip on the left of the board.
    const aft = game.paddle === "kayak" ? 0.145 : 0.045;
    x -= Math.sin(game.player.yaw) * aft;
    z += Math.cos(game.player.yaw) * aft;
  }
  const focus = footY + (game.firstPerson ? eye : lerp(lerp(groundFocus, 1.32, air), 1.98, canopy));
  // Preserve the vertical orbit at steep angles where a walking camera's
  // tangent would put it hundreds of metres away.
  const orbit = game.flying && Math.abs(pitch) > 0.85 ? 1 : air;
  const horizontal = lerp(1, Math.cos(pitch), orbit);
  let vertical = lerp(Math.tan(pitch), Math.sin(pitch), orbit);
  // Leave both boots and the next tread above the bottom controls.
  chase.bridge = damp(chase.bridge, game.onBridge ? 1 : 0, 7, dt);
  const groundDistance = game.driving
    ? 7.3
    : seated
      ? 4.27
      : (mech ? 3.67 : 3.06) + 0.72 * chase.bridge;
  const poweredDistance = lerp(mech ? 4.16 : 4.75, 6.7, chase.wing);
  let dist = lerp(lerp(groundDistance, poweredDistance, air), 7.62, canopy);
  if (camera.aspect < 0.75) {
    dist += 1.03 / camera.aspect;
    if (mech && !game.firstPerson && !game.driving) {
      // The hot wing tips sit behind the pivot. Leave a margin for banking.
      const halfView = camera.aspect * Math.tan(T.MathUtils.degToRad(fov / 2));
      dist = Math.max(dist, 1.94 / halfView + 1.06);
    }
    if (canopy) {
      // The horizontal field of view shrinks on portrait screens. Reserve
      // space at both wingtips while the pilot banks into a turn.
      const halfView = camera.aspect * Math.tan(T.MathUtils.degToRad(fov / 2));
      dist = Math.max(dist, (3.18 * canopy) / halfView + 0.65);
    }
  }
  // Frame the parked car beside the walker without hiding a wheel behind
  // the avatar. Blend out when turning away or moving past the car.
  let carShift = 0;
  if (onFoot && !under && !support && !game.framingArrival) {
    const dx = game.car.x - x,
      dz = game.car.z - z;
    const amount =
      (1 - T.MathUtils.smoothstep(Math.hypot(dx, dz), 4.95, 7.5)) *
      T.MathUtils.smoothstep(dx * fx + dz * fz, 0, 2.8) *
      (1 - air);
    const wideScreen = T.MathUtils.smoothstep(camera.aspect, 0.46, 1.1);
    // With wide blades, keep the parked car visible without cropping the
    // outer wing on portrait screens.
    const shoulderRoom = mech ? lerp(0.55, 0.72, wideScreen) : lerp(1, 0.72, wideScreen);
    carShift = T.MathUtils.clamp((dz * fx - dx * fz) * 0.53, -1, 1) * amount * shoulderRoom;
    x -= fz * carShift;
    z += fx * carShift;
    dist += lerp(0.93, 0.52, wideScreen) * amount;
    vertical -= 0.05 * wideScreen * amount;
  }
  // At the plaza look over the right shoulder. Move both the target and
  // the collision ray so a passing shuttle can shorten the boom without
  // bringing the helmet back over the letters.
  const plazaPhoto =
    onFoot && walking && !game.onRoof && !game.roomView
      ? furongPlazaFraming(
          game.player.x,
          game.player.z,
          game.view,
          camera.aspect,
          fov,
          dist,
          game.speed,
        )
      : undefined;
  if (plazaPhoto) fov = plazaPhoto.fov;
  const shoulder =
    plazaPhoto?.shoulder ||
    (onFoot && game.framingArrival
      ? canReadInscription(game)
        ? 0.55
        : qinyeArrivalShoulder(game.player.x, game.player.z)
      : 0);
  chase.shoulder =
    relocated || !onFoot || chase.reduced.matches
      ? shoulder
      : damp(chase.shoulder, shoulder, 8, dt);
  if (chase.shoulder > 0.001) {
    x -= fz * chase.shoulder;
    z += fx * chase.shoulder;
  }
  // Back out of the cockpit as the lines extend, keeping the camera
  // behind the helmet from the first frame where the pilot is visible.
  if (game.firstPerson) {
    chase.reveal = dist = 0;
  } else if (game.falling || game.canopy > 0) {
    chase.reveal = Math.min(1, chase.reveal + dt / 0.72);
    dist = lerp(0.72, dist, T.MathUtils.smoothstep(chase.reveal, 0, 1));
  } else chase.reveal = 1;
  const ideal =
    onFoot && walking && !game.roomView && !game.firstPerson
      ? teachingCameraReach(game.player.x, game.player.z, game.height, game.view, dist)
      : dist;
  if (onFoot && !under && !game.onRoof && nearDananPlanting(x, z, ideal)) {
    const previous = Math.min(ideal, chase.gardenReach);
    const step = relocated ? Infinity : dt * 13;
    const plantedReach = () =>
      dananPlantingReach(
        x,
        focus,
        z,
        -fx * horizontal,
        vertical,
        -fz * horizontal,
        ideal,
        camera.near,
        previous,
        step,
      );
    chase.gardenReach = plantedReach();
    if (carShift && chase.gardenReach < ideal) {
      // A short boom has less room to compose the parked car beside the
      // avatar, especially on portrait screens. Recheck the shifted ray.
      const halfView = camera.aspect * Math.tan(T.MathUtils.degToRad(fov / 2));
      const frame = chase.gardenReach * horizontal * halfView;
      const offset = Math.abs(carShift);
      const centre = carShift * (1 - T.MathUtils.smoothstep(frame, offset, 1.55 * offset));
      if (centre) {
        x += fz * centre;
        z -= fx * centre;
        chase.gardenReach = plantedReach();
      }
    }
  } else chase.gardenReach = Infinity;
  const stairs = (!!support || game.onFootbridge) && onFoot;
  const riding = game.biking && !game.flying && !game.firstPerson;
  // Keep the same protection after dismounting. At the inscription the
  // shoulder view has its own framing, including when a shuttle passes.
  const watchGround = riding
    ? "bike"
    : onFoot && !shoulder && chase.shoulder < 0.001
      ? "walk"
      : undefined;
  const walkingView = watchGround === "walk" && !under && !game.onRoof && !game.roomView;
  const yanwu = walkingView ? yanwuSightAt(x, z, ideal) : undefined;
  const frontage = walkingView
    ? (chemistrySightAt(x, z) ??
      taiwanSightAt(x, z) ??
      yanwu?.bounds ??
      furongCameraSight(x, z, support) ??
      northCameraSight(game.player.x, game.player.z, ideal) ??
      teachingCameraSight(game.player.x, game.player.z, game.height, ideal))
    : undefined;
  // Keep the eye above the hedge while the player's pitch still aims the lens.
  const tightLane = yanwu ? 1 - T.MathUtils.smoothstep(yanwu.nearest, 2.5, 5) : 0;
  const laneVertical = lerp(vertical, T.MathUtils.clamp(vertical, 0, 0.12), tightLane);
  chase.yanwuBoomVertical = yanwu
    ? relocated || chase.yanwuBoomVertical === undefined
      ? laneVertical
      : damp(chase.yanwuBoomVertical, laneVertical, 12, dt)
    : undefined;
  const boomVertical = chase.yanwuBoomVertical ?? vertical;
  const tunnelWalk = onFoot && under;
  const nearVolume = tunnelWalk ? tunnelLensRadius(camera.near, fov, camera.aspect) : 0;
  const bodyGap = tunnelWalk ? tunnelBodyGap(camera.near, vertical, mech) : 0;
  if (tunnelWalk) ({ x, z } = tunnelPivot(x, focus, z, nearVolume));
  const blocked = (cx: number, y: number, cz: number, radius = 0.16) => {
    if (under)
      return tunnelWalk
        ? tunnelLensBlocked(cx, y, cz, nearVolume)
        : Math.abs(cz - tunnelZ(cx)) > 3.52 || y > tunnelFloor + 3.94 || y < tunnelFloor + 0.3;
    const clearance = y - (game.bridges?.ground(cx, cz) ?? terrainHeight(cx, cz));
    const stand = y < fieldLevel + 9.4 ? standHeight(cx, cz) : 0;
    return (
      (stand > 0 && y < fieldLevel + stand + 0.34) ||
      clearance < 0.28 ||
      (frontage && frontageLensBlocked(frontage, cx, y, cz, radius)) ||
      game.walks?.camera(cx, cz, y) ||
      game.footbridge?.cameraBlocked(cx, cz, y) ||
      game.bridges?.blocked(cx, cz, y - 0.29, y + 1.65) ||
      (game.onRoof || game.approachingRoof
        ? y < (game.roofSurface?.(cx, cz) ?? 0) + 0.25
        : (game.flying && y < (game.roofHeight?.(cx, cz) ?? 0) + 0.35) ||
          dockCameraBlocked(cx, cz, y - lakeLevel - 0.018) ||
          game.solid(cx, cz, radius, clearance))
    );
  };
  const tightEntrance =
    onFoot && !under && !game.onRoof && !game.roomView && nearTightEntrance(x, z);
  const narrowWalk = walkingView && (!!frontage || nearNarrowWalk(x, z));
  const retainingWall =
    narrowWalk ||
    (watchGround === "walk" &&
      !stairs &&
      !under &&
      !game.onRoof &&
      !game.roomView &&
      nearRetainingWall(x, z));
  const shoulderWalk =
    walkingView &&
    walking &&
    !stairs &&
    !tightEntrance &&
    !retainingWall &&
    !game.framingArrival &&
    !mech &&
    air < 0.03 &&
    chase.gardenReach >= ideal &&
    !carShift;
  const priorWalk = relocated ? undefined : chase.walkEye;
  chase.walkEye = undefined;
  let walkTarget: number | undefined;
  let walkTurn = 0;
  let aimingWalk = false;
  let boomX = fx;
  let boomZ = fz;
  const priorEye = relocated ? undefined : chase.narrowEye;
  chase.narrowEye = undefined;
  if (tightEntrance || retainingWall) {
    const probe = (turn: number, back: number, radius = 0.16) => {
      const angle = game.view + turn;
      const cx = x - Math.sin(angle) * back * horizontal;
      const cz = z + Math.cos(angle) * back * horizontal;
      const cy = focus + back * boomVertical;
      return (tightEntrance && microscopePier(cx, cy, cz)) || blocked(cx, cy, cz, radius);
    };
    const visible = (turn: number, reach: number, torsoOnly = false) => {
      const angle = game.view + turn;
      if (frontage)
        return boundsSightReach(
          frontage,
          x,
          z,
          -Math.sin(angle) * horizontal,
          Math.cos(angle) * horizontal,
          game.height,
          focus + reach * boomVertical,
          reach,
          torsoOnly,
        );
      return slopeSightReach(
        x,
        z,
        -Math.sin(angle) * horizontal,
        Math.cos(angle) * horizontal,
        game.height,
        focus + reach * vertical,
        reach,
        narrowWalk,
        torsoOnly,
      );
    };
    const previous = relocated ? 0 : chase.entranceTurn;
    const priorBoom = priorEye && {
      turn: angleBetween(priorEye.bearing, game.view),
      reach: priorEye.reach,
    };
    const ray = tightEntrance
      ? entranceBoom(ideal, previous, dt, probe)
      : narrowWalk
        ? narrowBoom(
            ideal,
            priorBoom,
            dt,
            probe,
            visible,
            frontage ? (turn, back) => probe(turn, back, 0.02) : undefined,
            yanwu ? yanwuShoulders : undefined,
          )
        : slopeBoom(ideal, previous, dt, probe, visible);
    chase.entranceTurn = ray.turn;
    boomX = Math.sin(game.view + ray.turn);
    boomZ = -Math.cos(game.view + ray.turn);
    dist = ray.reach;
  } else if (shoulderWalk) {
    const dx = priorWalk ? x - priorWalk.x : 0;
    const dz = priorWalk ? z - priorWalk.z : 0;
    const travel = Math.hypot(dx, dz);
    const velocity = dt > 0 && travel > 0.002 ? Math.min(travel / dt, 12) : 0;
    const ground = (px: number, pz: number) =>
      game.bridges?.ground(px, pz) ?? terrainHeight(px, pz);
    const pivotFloor = ground(x, z);
    const pivots = new Map([[0, { x, y: focus, z }]]);
    const manual = priorWalk && game.manualView > 0 ? priorWalk : undefined;
    const turning = manual && Math.abs(angleBetween(game.view, manual.view)) > 0.004;
    aimingWalk = !!(manual && Math.abs(game.pitch - manual.pitch) > 0.004);
    const post = turning ? undefined : walkingPost(game, x, z, fx, fz, ideal, priorWalk?.post);
    let previousTurn = NaN;
    let backX = 0;
    let backZ = 0;
    const ray = walkingBoom(
      ideal,
      priorWalk?.turn,
      velocity,
      dt,
      (turn, back, ahead, radius) => {
        let pivot = pivots.get(ahead);
        if (!pivot) {
          const px = x + (dx / travel) * ahead;
          const pz = z + (dz / travel) * ahead;
          pivot = { x: px, y: focus + ground(px, pz) - pivotFloor, z: pz };
          pivots.set(ahead, pivot);
        }
        if (turn !== previousTurn) {
          const bearing = game.view + turn;
          previousTurn = turn;
          backX = -Math.sin(bearing) * horizontal;
          backZ = Math.cos(bearing) * horizontal;
        }
        return blocked(
          pivot.x + backX * back,
          pivot.y + back * vertical,
          pivot.z + backZ * back,
          radius,
        );
      },
      post && post.side * post.turn,
    );
    chase.entranceTurn = 0;
    walkTurn = ray.turn;
    chase.walkEye = { x, z, turn: ray.turn, view: game.view, pitch: game.pitch, post };
    boomX = Math.sin(game.view + ray.turn);
    boomZ = -Math.cos(game.view + ray.turn);
    dist = ray.reach;
    walkTarget = ray.target;
  } else {
    chase.entranceTurn = 0;
    const hits = (i: number) =>
      blocked(x - fx * i * horizontal, focus + i * vertical, z - fz * i * horizontal);
    dist = tunnelWalk
      ? tunnelReach(
          tunnelBoomLimit(game.player.x, game.player.z, -fx * horizontal, -fz * horizontal, ideal),
          hits,
        )
      : cameraReach(ideal, stairs ? "stairs" : watchGround, hits);
  }
  const ease = !chase.reduced.matches;
  let target =
    (onFoot || riding) && ease && !under && !game.onRoof
      ? game.passingBus?.(x, focus, z, fx, fz, vertical, ideal)
      : undefined;
  if (riding && ease && !under && Math.cos(game.player.yaw - game.view) < 0.88) {
    const dx = Math.sin(game.player.yaw),
      dz = -Math.cos(game.player.yaw);
    // Pad only the coarse prediction to catch a narrow sign or post
    // between samples. The actual lens keeps its normal clearance.
    target = ridingTarget(target ?? ideal, game.speed, (back, ahead) =>
      blocked(
        x + dx * ahead - fx * back,
        focus + back * vertical,
        z + dz * ahead - fz * back,
        0.82,
      ),
    );
  }
  dist = chase.motion.clearance(
    ideal,
    dist,
    dt,
    onFoot || ((game.driving || riding) && ease),
    Math.min(target ?? ideal, walkTarget ?? ideal),
  );
  // At a corner, even a short boom may put the lens inside the wall.
  // Move in over the pivot before testing the path toward the ceiling.
  if (
    watchGround &&
    !tunnelWalk &&
    !shoulderWalk &&
    !tightEntrance &&
    !retainingWall &&
    dist < 0.5 &&
    blocked(x - fx * dist, focus + dist * vertical, z - fz * dist)
  )
    dist = 0.08;
  // Low foliage needs a shorter boom at the same pitch. The wall and
  // vehicle clearance retain their separate lift over the shoulder.
  const groundReach = dist;
  dist = Math.min(dist, chase.gardenReach);
  if (narrowWalk) chase.narrowEye = { bearing: game.view + chase.entranceTurn, reach: dist };
  // Look over the helmet as the wall gets closer. Only go to eye level
  // when even a shoulder view cannot fit, without changing the controls.
  const closeBelow = frontage ? (game.closeCamera ? 0.255 : 0.2) : game.closeCamera ? 0.75 : 0.55;
  const tunnelClose = tunnelWalk && dist < bodyGap + (game.closeCamera && !relocated ? 0.18 : 0);
  game.closeCamera =
    (onFoot && game.roomView && game.walkingOnGround) ||
    tunnelClose ||
    ((stairs || tightEntrance || retainingWall) && dist < closeBelow);
  // Keep sliding along the safe tunnel boom while the local rig is hidden.
  // This avoids jumping to eye level at the visibility threshold.
  if (game.closeCamera && !tunnelClose) {
    dist = 0;
    if (game.roomView && game.walkingOnGround) {
      const gap = 1.2 + 0.55 * (1 - T.MathUtils.smoothstep(camera.aspect, 0.55, 1.15));
      const eye = chemistryLinkEye(game, support) ?? zuyingGlassEye(x, z, gap);
      if (eye) ({ x, z } = eye);
    }
  }
  let eyeY = Math.max(
    0.45,
    focus + dist * boomVertical + (game.closeCamera && !tunnelClose ? 0.06 : 0),
  );
  if (stairs && !tightEntrance && !narrowWalk && dist > 0 && dist < 1.85) {
    const lift = 0.36 * (1 - T.MathUtils.smoothstep(dist, 0.65, 1.85));
    if (
      !game.walks?.camera(x - boomX * dist * horizontal, z - boomZ * dist * horizontal, eyeY + lift)
    )
      eyeY += lift;
  }
  const eyeX = x - boomX * dist * horizontal;
  const eyeZ = z - boomZ * dist * horizontal;
  if (frontage && dist > 0 && dist < 1.65) {
    // When the boom has retracted beside an arch pier or a planter, lift
    // the view enough to show the platform without entering either one.
    const lift =
      lerp(0.18, 0.42, T.MathUtils.smoothstep(dist, 0.22, 0.75)) *
      (1 - T.MathUtils.smoothstep(dist, 0.65, 1.65));
    const base = eyeY;
    for (let step = 1; step <= 4; step++) {
      const raised = base + (lift * step) / 4;
      if (
        blocked(eyeX, raised, eyeZ) ||
        boundsSightReach(
          frontage,
          x,
          z,
          -boomX * horizontal,
          -boomZ * horizontal,
          game.height,
          raised,
          dist,
          true,
        ) < dist
      )
        break;
      eyeY = raised;
    }
  }
  camera.position.set(eyeX, eyeY, eyeZ);
  if (shoulderWalk && dist) fov += 10 * (1 - T.MathUtils.smoothstep(dist, 1.05, 2.55));
  if (narrowWalk && dist) fov += 10 * (1 - T.MathUtils.smoothstep(dist, 1.05, 2.15));
  if (frontage && dist) fov += 17 * (1 - T.MathUtils.smoothstep(dist, 0.27, 0.58));
  if (fov !== camera.fov) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  const shoulderTurn = Math.abs(shoulderWalk ? walkTurn : chase.entranceTurn);
  const halfFov = T.MathUtils.degToRad(fov * 0.5);
  let aim = 1;
  if (shoulderTurn && dist) {
    const halfWidth = Math.tan(halfFov) * camera.aspect * 0.65;
    const s = Math.sin(shoulderTurn);
    const c = Math.cos(shoulderTurn);
    const limit = narrowWalk ? Math.max(0, s - halfWidth * c) : s;
    aim = Math.min(1, (dist * halfWidth) / limit);
    if (narrowWalk)
      aim = Math.min(aim, lerp(1, dist * 0.32, T.MathUtils.smoothstep(shoulderTurn, 1.2, 2.4)));
  }
  if (narrowWalk) {
    const nearAim = frontage ? lerp(0.08, 0.29, T.MathUtils.smoothstep(dist, 0.22, 0.54)) : 0.29;
    aim = Math.min(aim, lerp(nearAim, 1, T.MathUtils.smoothstep(dist, 0.9, 2.25)));
  }
  if (shoulderWalk) {
    const nearAim = lerp(0.18, 1, T.MathUtils.smoothstep(dist, 1.05, 2.55));
    aim = Math.min(aim, nearAim);
    aim *= 1 - 0.55 * T.MathUtils.smoothstep(shoulderTurn, 0.85, 1.8);
  }
  // During a turn the previous shoulder can briefly point along the sill.
  // Keep the nearby ground beside the walker in a narrow portrait frame.
  const alleyShoulder =
    tightLane *
    (1 - T.MathUtils.smoothstep(camera.aspect, 0.5, 0.9)) *
    T.MathUtils.smoothstep(shoulderTurn, 0.7, 1.35);
  aim *= 1 - 0.7 * alleyShoulder;
  // An eye-level view has no boom. A zero-length boom fed to the
  // shoulder-clearance curve would add 3.25 m at the last outdoor riser.
  if (
    watchGround &&
    !tunnelWalk &&
    !shoulderWalk &&
    !tightEntrance &&
    !retainingWall &&
    !stairs &&
    !game.closeCamera
  ) {
    const eye = camera.position;
    const rise = groundCameraLift(
      groundReach,
      (h) => blocked(eye.x, eyeY + h, eye.z),
      riding,
      camera.aspect < 0.75,
    );
    eye.y += rise;
    aim -= rise * 0.13;
  }
  const lookX = x + fx * horizontal * aim;
  const lookZ = z + fz * horizontal * aim;
  let drop = (dist + aim) * vertical;
  if (narrowWalk && dist) {
    const eye = camera.position;
    const dx = lookX - eye.x;
    const dz = lookZ - eye.z;
    const length = Math.hypot(dx, dz);
    const depth = ((x - eye.x) * dx + (z - eye.z) * dz) / length;
    const margin = halfFov * lerp(0.9, 0.7, tightLane);
    const lowerBody = frontage ? lerp(1.3, 0.16, T.MathUtils.smoothstep(dist, 0.8, 2.1)) : 0.16;
    const ankle = Math.atan2(eyeY - game.height - lowerBody, depth);
    const head = Math.atan2(eyeY - game.height - 1.73, depth);
    // Keep the figure within the frame. Where the boom is too short
    // for the whole body, use the available frame for the head and torso.
    const maxPitch = head + margin;
    const pitch = Math.atan(vertical);
    const intentPitch = lerp(pitch, Math.max(pitch, 0.04), alleyShoulder);
    let minPitch = ankle - margin;
    if (game.speed > 0.18) {
      const { yaw } = game.player;
      const stepX = x + Math.sin(yaw) * 1.1;
      const stepZ = z - Math.cos(yaw) * 1.1;
      const ahead = ((stepX - eye.x) * dx + (stepZ - eye.z) * dz) / length;
      if (ahead > 0.45 && !game.solid(stepX, stepZ, 0.27)) {
        const tread = (game.bridges?.ground(stepX, stepZ) ?? terrainHeight(stepX, stepZ)) + 0.28;
        const pathPitch = Math.atan2(eyeY - tread, ahead) - margin;
        const moving = T.MathUtils.smoothstep(game.speed, 0.18, 1.9);
        minPitch = Math.max(
          minPitch,
          lerp(intentPitch, Math.min(pathPitch, intentPitch + 0.24), moving),
        );
      }
    }
    const framedPitch =
      frontage && dist < 0.58 && minPitch > maxPitch
        ? (minPitch + maxPitch) / 2
        : T.MathUtils.clamp(intentPitch, Math.min(maxPitch, minPitch), maxPitch);
    drop = Math.tan(framedPitch) * length;
  }
  if (shoulderWalk && dist) {
    const dx = lookX - eyeX;
    const dz = lookZ - eyeZ;
    const length = Math.hypot(dx, dz);
    const depth = ((x - eyeX) * dx + (z - eyeZ) * dz) / length;
    const margin = halfFov * 0.92;
    const ankle = Math.atan2(eyeY - game.height - 0.12, depth) - margin;
    const head = Math.atan2(eyeY - game.height - 1.73, depth) + margin;
    const intent = Math.atan(vertical);
    const fit = ankle <= head ? T.MathUtils.clamp(intent, ankle, head) : (ankle + head) / 2;
    const weight = aimingWalk ? 0 : 1 - T.MathUtils.smoothstep(Math.abs(game.pitch), 0.23, 0.52);
    drop = Math.tan(lerp(intent, fit, weight)) * length;
  }
  camera.lookAt(lookX, eyeY - drop, lookZ);
}
export { seatedEye };
