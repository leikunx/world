import type { Paddle } from "@libraries/xmu-multiplayer/protocol";
import type { PaddleRig } from "./paddling";
import { preparePaddle, preparedPaddle } from "./watercraft";
import { seriesOf, type Character } from "../../../../backend-service/characters";
import { defaultOutfit, egret, skinIndex, skinName, wearsArmor, type Wardrobe } from "./outfits";
import { heroFile, modelBytes } from "./model-transfer";
import { slopeAlong } from "./relief";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Game } from "./game";
import { chassis } from "./bike-chassis";
import { equipment, hull, parachute } from "./travel-gear";
import { contact } from "./details";
import { rigCache } from "./rig-cache";
import { disposeRig, rigMesh } from "./rig-mesh";
import { heroGait } from "./hero-gait";
import { heroBalance } from "./hero-balance";
import { heroLegs, heroFootGround } from "./hero-legs";
import { diningSitPose, type DiningSeat } from "./dining-sit-pose";
import { diningActionPose, type DiningAction } from "./dining-action-pose";
import { greeting } from "./greeting";
import { paintAvatar } from "./roster-paint";
import type { FlightController } from "./roster-flight";

function joint(hero: T.Group, name: string) {
  const bone = hero.getObjectByName(name);
  if (!bone) throw Error("Missing rig joint " + name);
  return bone;
}

// Aim both arms in the chest's local frame, preserving the original bone roll.
// The avatar faces +Z before the game's half turn, so its left arm is at +X.
function harness(hero: T.Group, root: T.Group) {
  const up = new T.Vector3(0, 1, 0);
  const aim = (rest: T.Quaternion, target: T.Vector3) =>
    new T.Quaternion()
      .setFromUnitVectors(up.clone().applyQuaternion(rest).normalize(), target.normalize())
      .multiply(rest);
  const straps = ["L", "R"].map((side, i) => {
    const sign = i ? -1 : 1;
    const upper = joint(hero, "UpperArm_" + side);
    const lower = joint(hero, "Forearm_" + side);
    const hand = joint(hero, "Hand_" + side);
    const top = aim(upper.quaternion, new T.Vector3(sign * 0.235, 0.084, 0.12));
    const bottom = aim(
      lower.quaternion,
      new T.Vector3(-sign * 0.08, 0.193, 0.082).applyQuaternion(top.clone().invert()),
    );
    const leg = ["Thigh_", "Shin_", "Boot_"].map((name) => {
      const bone = joint(hero, name + side);
      return { bone, rest: bone.quaternion.clone() };
    });
    return {
      upper,
      lower,
      hand,
      top,
      bottom,
      leg,
      shoulder: new T.Vector3(),
      grip: new T.Vector3(),
    };
  });
  const inverse = new T.Matrix4(),
    xAxis = new T.Vector3(1, 0, 0);
  const bend = new T.Quaternion();
  // AnimationMixer only writes tracks whose sampled value changed. Remove last
  // frame's procedural offsets before it evaluates constant elbow and leg tracks.
  const joints = straps
    .flatMap((s) => [s.upper, s.lower, ...s.leg.map((j) => j.bone)])
    .map((bone) => ({ bone, base: bone.quaternion.clone() }));
  let adjusted = false;
  function reset() {
    if (!adjusted) return;
    for (const { bone, base } of joints) bone.quaternion.copy(base);
    adjusted = false;
  }
  let lean = 0;
  function pose(g: Game, dt: number) {
    const q = g.canopy;
    lean = T.MathUtils.damp(lean, g.flying ? Math.min(0.18, g.speed * 0.006) : 0, 4.5, dt);
    const flare = g.falling ? 1 - T.MathUtils.smoothstep(g.touchdownClearance, 0, 3.2) : 0;
    // As the wing bites, the pilot swings forward under the shoulder straps.
    // Level the feet for the flare and absorb the landing through the knees.
    const catchSwing = g.falling ? 0.12 * Math.sin(q * Math.PI) : 0;
    hero.rotation.x = (lean - 0.065 * flare) * q - catchSwing;
    hero.position.z = 1.3 * Math.sin(hero.rotation.x);
    const compress = !g.flying && q ? Math.sin(q * Math.PI) * 0.42 : 0;
    hero.position.y = -0.83 * (1 - Math.cos(compress));
    if (!q) return;
    for (const { bone, base } of joints) base.copy(bone.quaternion);
    adjusted = true;
    const hold = T.MathUtils.smoothstep(q, 0.08, 0.84);
    const feet = !g.flying ? 1 : 1 - T.MathUtils.smoothstep(g.touchdownClearance, 0, 2.2);
    for (const s of straps) {
      s.upper.quaternion.slerp(s.top, hold);
      s.lower.quaternion.slerp(s.bottom, hold);
      if (feet > 0) {
        for (const [i, joint] of s.leg.entries()) {
          bend.setFromAxisAngle(xAxis, compress * (i === 1 ? 2 : -1));
          joint.bone.quaternion.slerp(joint.rest, feet).premultiply(bend);
        }
      }
    }
    // Read both endpoints after the animation mixer and the arm adjustments.
    hero.updateWorldMatrix(true, true);
    inverse.copy(root.matrixWorld).invert();
    for (const s of straps) {
      s.shoulder.setFromMatrixPosition(s.upper.matrixWorld).applyMatrix4(inverse);
      s.shoulder.z += 0.055;
      s.grip.set(0, 0.055, 0).applyMatrix4(s.hand.matrixWorld).applyMatrix4(inverse);
    }
  }
  return { straps, pose, reset };
}

function jet(socket: T.Object3D, enhanced: boolean) {
  const tail = new T.Group();
  tail.visible = false;
  const plume = new T.CylinderGeometry(enhanced ? 0.054 : 0.038, 0.003, 1, 14, 5, true);
  plume.translate(0, -0.5, 0);
  const a = plume.getAttribute("position"),
    c = [];
  for (let j = 0; j < a.count; j++) {
    const fade = Math.pow(1 + a.getY(j), 1.35);
    c.push((enhanced ? 0.59 : 0.17) * fade, 0.89 * fade, fade);
  }
  plume.setAttribute("color", new T.Float32BufferAttribute(c, 3));
  for (const [size, opacity] of [
    [2.65, 0.26],
    [1.55, 0.61],
    [0.85, 1],
  ] as const) {
    const mesh = new T.Mesh(
      plume,
      new T.MeshBasicMaterial({
        blending: T.AdditiveBlending,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        side: T.DoubleSide,
        toneMapped: !enhanced,
      }),
    );
    mesh.scale.set(size, 1 / Math.sqrt(size), size);
    tail.add(mesh);
  }
  socket.add(tail);
  return tail;
}

function on(parent: T.Group) {
  const child = new T.Group();
  parent.add(child);
  return child;
}
export async function loadSuit(
  armor: boolean,
  character?: Character,
  detail: "game" | "full" = "full",
) {
  return new GLTFLoader().parseAsync(
    await modelBytes(heroFile(armor, character, detail)),
    "/assets/",
  );
}

// Unlike the other kits, the core motorcycle is already rideable while
// the dashboard, brakes and surface panels are still in flight.
function motorcycle(scene: T.Scene, root: T.Group, world: HTMLCanvasElement) {
  const group = on(root);
  group.visible = false;
  let roll: ReturnType<typeof chassis>["update"];
  let instruments: ((g: Game) => void) | undefined;
  let job: Promise<void> | undefined;
  function prepare() {
    if (job) return job;
    const frame = chassis(group);
    roll = frame.update;
    scene.userData.lightAddedMeshes?.(group);
    job = import("./moto")
      .then(({ moto }) => {
        instruments = moto(frame);
        scene.userData.lightAddedMeshes?.(group);
      })
      .catch((error) => {
        // The vehicle remains functional, even on a restored ride.
        console.warn("Motorcycle detail unavailable", error);
      });
    return job;
  }
  function update(t: number, g: Game) {
    roll(t, g);
    instruments?.(g);
  }
  function use(needed: boolean) {
    if (needed && !job) void prepare();
    group.visible = needed;
    const state = !needed ? "off" : instruments ? "ready" : "chassis";
    if (world.dataset.motorcycle !== state) world.dataset.motorcycle = state;
    return needed ? update : undefined;
  }
  return { prepare, use };
}

// Each character owns its skeleton and animation mixer. The pose names
// form the shared interface with the simulation and vehicle controllers.
function actions(asset: Awaited<ReturnType<typeof loadSuit>>, holdGlide: boolean) {
  const hero = asset.scene;
  hero.rotation.y = Math.PI;
  const mixer = new T.AnimationMixer(hero);
  const clips = new Map(asset.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ["Bike", "Surf", "Run", "Hover", "Idle", "Glide", "Drop"])
    if (!clips.has(name)) throw Error("Missing character action " + name);
  let current: T.AnimationAction | undefined;
  let glide = 0;
  function update(g: Game, dt: number) {
    // The terrain solver sometimes stops horizontal travel for just one
    // step on a climb. Don't restart the mech's entire wing and jet fold.
    const powered = g.flying && !g.biking && !g.falling;
    glide = !powered || !holdGlide ? 0 : g.speed > 3 ? 0.14 : Math.max(0, glide - dt);
    const pose = g.falling
      ? "Drop"
      : g.boating
        ? g.paddle && preparedPaddle(g.paddle)
          ? "Idle"
          : "Surf"
        : g.biking
          ? "Bike"
          : g.flying
            ? g.speed > 3 || glide > 0
              ? "Glide"
              : "Hover"
            : g.stride && g.speed > 0.1
              ? "Run"
              : "Idle";
    const walking = pose === "Run" && g.speed < 2.3 && clips.has("Walk");
    const action = clips.get(walking ? "Walk" : pose)!;
    if (current !== action) {
      current?.fadeOut(0.18);
      action
        .reset()
        .fadeIn(current ? 0.18 : 0)
        .play();
      current = action;
    }
    action.timeScale = pose === "Run" ? 0 : pose === "Idle" ? 0.35 : 0.79;
    if (pose === "Run") action.time = (g.stride / (Math.PI * 2)) % 1;
    mixer.update(dt);
    return walking ? "Walk" : pose;
  }
  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(hero);
  }
  return { update, dispose };
}

function thrusters(hero: T.Group, enhanced = false) {
  const plumes = ["Jet_L", "Jet_R"].map((name) => jet(joint(hero, name), enhanced));
  let thrust = 0;

  return (g: Game, t: number, dt: number) => {
    const powered = g.flying && !g.biking;
    const visible = powered && (enhanced || !g.falling) && !g.firstPerson && !g.closeCamera;
    const speed = T.MathUtils.clamp(g.speed / 35, 0, 1);
    if (enhanced) {
      // Linling keeps a braking plume through the landing flare.
      const target = !powered
        ? 0
        : g.falling
          ? 0.34 + 0.24 * (1 - T.MathUtils.smoothstep(g.touchdownClearance, 0, 3))
          : 0.84 + 1.23 * speed + (g.boosted ? 0.31 : 0);
      thrust = T.MathUtils.damp(thrust, target, 15, dt);
    } else thrust = 0.52 + g.speed * 0.034;
    for (const [i, tail] of plumes.entries()) {
      const flicker = 1 + 0.085 * Math.sin(t * 34 + i * 1.52);
      tail.visible = visible;
      tail.scale.y = thrust * flicker;
    }
  };
}

function backpack(scene: T.Scene, group: T.Group, hero: T.Group) {
  const rig = harness(hero, group);
  const jets = thrusters(hero);
  const flight = equipment(
    scene,
    group,
    async (group) => {
      const { flightKit } = await import("./flight-kit");
      return flightKit(group, rig.straps);
    },
    (group) => parachute(group, rig.straps),
    true,
  );
  let job: Promise<void> | undefined;
  function prepare() {
    return (job ??= flight.prepare());
  }
  let shown = false;
  function update(g: Game, t: number, dt: number) {
    jets(g, t, dt);
    rig.pose(g, dt);
    // Keep ticking after touchdown so the canopy packs and the boost fades.
    shown ||= g.flying || !!g.canopy || (g.boosted && (g.biking || g.boating));
    const deployed = !!g.canopy && !g.firstPerson;
    if (shown) void prepare();
    flight.use(shown, deployed)?.(g, t, dt);
    return !deployed ? "off" : flight.simple.visible ? "rigged" : "ready";
  }
  return { reset: rig.reset, update, prepare, detailJob: () => job };
}

type RigKey = Character | "egret";
function rigKey(character: Character, outfit: number): RigKey {
  return character === "lanyu" && wearsArmor(outfit) ? "egret" : character;
}

async function loadCharacter(scene: T.Scene, key: RigKey) {
  const armor = key === "egret";
  const character = armor ? "lanyu" : key;
  const series = seriesOf[character];
  const [asset, legacyMech, rosterFlight, nanotech] = await Promise.all([
    loadSuit(armor, character, "game"),
    character === "changfeng" ? import("./changfeng") : undefined,
    series === "jet" || series === "mech" ? undefined : import("./roster-flight"),
    character === "ironman" ? import("./ironman") : undefined,
  ]);
  const hero = asset.scene;
  const group = new T.Group();
  group.add(hero);
  const animate = actions(asset, series === "mech");
  const gait = heroGait();
  const legs = heroLegs(hero);
  const balance = heroBalance(hero);
  const gesture = greeting(hero);
  const sit = diningSitPose(hero);
  const diningActions = diningActionPose(hero);
  const mesh = rigMesh(hero, armor ? "Egret" : legacyMech ? "Changfeng" : "Avatar");
  const pack = series === "jet" ? backpack(scene, group, hero) : undefined;
  const mech = legacyMech?.changfeng(hero, group);
  const suit = nanotech?.ironMan(hero, asset.animations);
  let cockpit = false;
  const linling = character === "linling" ? thrusters(hero, true) : undefined;

  let previousSkin = -1;
  let label = "";
  function dress(look: Wardrobe) {
    const skin = skinIndex(look);
    if (skin !== previousSkin) {
      if (mech) mech.finish(look.rewardFinish || look.mechSkin);
      else if (!armor && !suit) paintAvatar(hero, look);
      label = skinName(look);
      previousSkin = skin;
    }
    return label;
  }

  let flight: FlightController | undefined;
  function resetDining() {
    diningActions?.reset();
    sit?.reset();
  }

  function move(
    g: Game,
    t: number,
    dt: number,
    diningSeat?: DiningSeat,
    diningAction?: DiningAction,
  ) {
    resetDining();
    gesture?.reset();
    suit?.reset();
    pack?.reset();
    flight?.resetPose();
    legs?.reset();
    balance?.reset();
    const pose = animate.update(g, dt);
    // Clear any remaining flight bank before placing the legs on landing.
    mech?.update(g, t, dt);
    let motion = "idle";
    if (g.onFoot && hero.visible && legs && balance) {
      const frame = gait.sample(g.player, dt, g.footSupport?.y ?? g.height);
      balance.pose(frame);
      legs.pose(frame, heroFootGround(g));
      if (frame.speed > 0.12)
        motion = frame.sprint > 0.5 ? "sprint" : frame.jog > 0.5 ? "jog" : "walk";
    } else gait.reset();
    linling?.(g, t, dt);
    if (rosterFlight && g.flying && !g.biking && !g.firstPerson && !g.closeCamera)
      flight ??= rosterFlight.createFlight(group, hero, character);
    flight?.update(g, t, dt);
    const chute = pack?.update(g, t, dt) ?? "off";
    suit?.step(g, dt, undefined, cockpit, g.armor);
    if (diningSeat) sit?.pose(diningSeat);
    if (
      !diningSeat &&
      !(suit && g.armor.changing) &&
      !diningAction?.heldTray &&
      !diningAction?.bottle &&
      Number.isFinite(g.waveAt) &&
      !g.firstPerson &&
      !(series === "sea" && g.flying)
    )
      gesture?.wave((performance.now() - g.waveAt) / 1000);
    diningActions?.pose(diningAction, hero.visible ? undefined : g.view);
    return { pose: diningSeat && sit ? "Sit" : pose, chute, motion };
  }

  function deactivate() {
    resetDining();
    gait.reset();
    flight?.dispose();
    flight = undefined;
    group.removeFromParent();
  }
  function dispose() {
    deactivate();
    animate.dispose();
    suit?.dispose();
    mesh.releaseArms();
    const detail = pack?.detailJob();
    // A canopy chunk may finish after the rig is retired. Release the
    // complete detached group when its last possible builder has settled.
    if (detail) void detail.then(() => disposeRig(group));
    else disposeRig(group);
  }
  return {
    group,
    hero,
    character,
    dress,
    setCockpit(enabled: boolean, paddling: boolean) {
      cockpit = enabled;
      mesh.view(enabled, paddling);
    },
    resetDining,
    resetGait: gait.reset,
    move,
    deactivate,
    dispose,
    prepareFlight: pack?.prepare,
    hasCanopy: !!pack,
  };
}

export async function protagonist(scene: T.Scene, character: Character, outfit = defaultOutfit) {
  const rigs = rigCache((key: RigKey) => loadCharacter(scene, key));
  // Preparation leaves the mounted model alone. The simulation commits
  // the requested look after preparation succeeds.
  const prepareCharacter = (name: Character, skin = defaultOutfit) =>
    rigs.prepare(rigKey(name, skin));
  let initial = rigKey(character, outfit);
  let fallback: { key: RigKey; look: Wardrobe } | undefined;
  try {
    await prepareCharacter(character, outfit);
  } catch (error) {
    if (character !== "lanyu") throw error;
    // Keep an old save playable if its first download fails. Explicit
    // wardrobe changes and imports must prepare their exact requested rig.
    const key = initial;
    initial = initial === "egret" ? "lanyu" : "egret";
    await rigs.prepare(initial);
    fallback = {
      key,
      look: { character, outfit: initial === "egret" ? egret : defaultOutfit, mechSkin: 0 },
    };
    console.warn("Starting Lanyu outfit unavailable", error);
  }

  const root = new T.Group();
  scene.add(root);
  const shadow = on(root);
  contact(shadow, 1.23, 0.92);
  const world = document.querySelector("canvas#world") as HTMLCanvasElement;
  let active = rigs.select(initial)!;
  function mount(avatar: typeof active) {
    root.add(avatar.group);
    scene.userData.lightAddedMeshes?.(avatar.group);
    const name = avatar.character;
    world.dataset.hero = name.charAt(0).toUpperCase() + name.slice(1);
  }
  mount(active);
  const bike = motorcycle(scene, root, world);
  const boat = equipment(
    scene,
    root,
    async (group) => {
      const { surf } = await import("./surf");
      return surf(group);
    },
    hull,
  );
  let paddler: PaddleRig | undefined;
  const retryAt = new Map<Paddle, number>();
  function prepareWatercraft(id: Paddle) {
    if (performance.now() < (retryAt.get(id) ?? 0)) return;
    retryAt.set(id, Infinity);
    return preparePaddle(id)
      .then(() => retryAt.delete(id))
      .catch((error) => {
        retryAt.set(id, performance.now() + 10000);
        console.warn("Watercraft unavailable", error);
      });
  }
  function dismount() {
    paddler?.group.removeFromParent();
    paddler = undefined;
  }
  function board(id: Paddle | undefined) {
    if (paddler?.id === id) return;
    dismount();
    if (!id) return;
    const create = preparedPaddle(id);
    if (!create) {
      void prepareWatercraft(id);
      return;
    }
    paddler = create(active.hero);
    root.add(paddler.group);
    scene.userData.lightAddedMeshes?.(paddler.group);
  }
  async function prepare(
    game: Pick<Game, "biking" | "boating" | "flying"> & Partial<Pick<Game, "paddle">>,
    mode: "resume" | "trial",
  ) {
    // Start detail downloads on a restored ride, but let the player
    // move immediately. Timed starts can still prepare ahead of the clock.
    const pending = [
      game.biking && bike.prepare(),
      game.boating && (game.paddle ? prepareWatercraft(game.paddle) : boat.prepare()),
      game.flying && active.prepareFlight?.(),
    ];
    if (mode === "trial") await Promise.all(pending);
  }
  let prev = 0;
  function update(
    g: Game,
    t: number,
    photo: boolean,
    diningSeat?: DiningSeat,
    diningAction?: DiningAction,
  ) {
    const dt = T.MathUtils.clamp(t - prev, 0, 0.12);
    prev = t;
    // Undo the last stroke before the mixer or a replacement rig takes over.
    paddler?.reset();
    const key = rigKey(g.character, g.outfit);
    const next = rigs.select(key);
    if (next) {
      fallback = undefined;
      if (next !== active) {
        dismount();
        active.deactivate();
        active = next;
        mount(active);
      }
    }
    const seatedView =
      g.firstPerson && (g.biking || g.boating) && Math.cos(g.player.yaw - g.view) > 0.22;
    const dining = g.seated ? diningSeat : undefined;
    active.setCockpit(seatedView || (!!dining && (g.roomView || g.closeCamera)), !!g.paddle);
    const look = next ? g : fallback?.key === key ? fallback.look : undefined;
    if (look) {
      const skin = active.dress(look);
      if (world.dataset.outfit !== skin) world.dataset.outfit = skin;
    }
    root.visible = !photo && !g.driving && g.passengerY === undefined;
    if (!root.visible) {
      active.resetDining();
      active.resetGait();
      if (world.dataset.gait !== "idle") world.dataset.gait = "idle";
      bike.use(false);
      dismount();
      if (world.dataset.watercraft !== "off") world.dataset.watercraft = "off";
      if (world.dataset.parachute !== "off") world.dataset.parachute = "off";
      if (!photo && world.dataset.canopy !== "closed") world.dataset.canopy = "closed";
      return;
    }
    const ride = bike.use(g.biking);
    board(g.paddle);
    const skim = boat.use(g.boating && !paddler, g.boating && !paddler, !g.paddle);
    const wings = !!ride;
    const craft = paddler?.id ?? (!skim ? "off" : boat.simple.visible ? "hull" : "ready");
    if (world.dataset.watercraft !== craft) world.dataset.watercraft = craft;
    const waves = Math.sin(2 * t);
    active.hero.visible = !(g.firstPerson || g.closeCamera) || seatedView || !!dining;
    shadow.visible = !(g.flying || g.boating || wings || g.firstPerson || g.closeCamera);
    ride?.(t, g);
    skim?.(g.speed, t);
    // Anchor the contact shadow on stone. Let the moving torso interpolate
    // through the middle of each tread instead of popping on every footfall.
    const support = g.footSupport;
    const deck = support?.deck;
    if (support && deck?.count && g.speed > 0) {
      const line = g.walkCameraHeight(support);
      const centre = Math.min(deck.top, line + deck.rise * 0.5);
      active.group.position.y = (centre - support.y) * T.MathUtils.smoothstep(g.speed, 0, 0.65);
    } else active.group.position.y = 0;
    root.position.set(
      g.player.x,
      g.height +
        (g.boating
          ? 0.17 + 0.006 * waves
          : g.flying
            ? 0.022 + 0.04 * waves * Math.min(1, g.touchdownClearance)
            : g.underground
              ? 0.016
              : 0.022),
      g.player.z,
    );
    // Rotate the whole assembly about the rider's hips. Keep the optical
    // axis level in the cockpit and the lines attached throughout the flare.
    const tilt = g.flightTilt * (seatedView ? 0.35 : 1);
    const { x, z, yaw } = g.player;
    const ridingSlope = wings && !g.flying && !g.underground && !g.onRoof;
    const pitch = ridingSlope ? Math.atan(slopeAlong(x, z, yaw)) : 0;
    const bank = -0.26 * g.glideRight;
    const roll = ridingSlope ? Math.atan(slopeAlong(x, z, yaw + Math.PI / 2)) : bank;
    root.rotation.set(tilt + pitch, -yaw, roll, "YXZ");
    const shift = 0.96 * Math.sin(tilt) * Math.cos(bank);
    const side = 0.96 * Math.sin(bank);
    root.position.x += Math.sin(yaw) * shift + Math.cos(yaw) * side;
    root.position.z += -Math.cos(yaw) * shift + Math.sin(yaw) * side;
    root.position.y += 0.96 * (1 - Math.cos(tilt) * Math.cos(bank));
    const { pose: clip, chute, motion } = active.move(g, t, dt, dining, diningAction);
    paddler?.pose(g.speed, dt, root.position.y - g.height);
    const pose = paddler ? (paddler.id === "sup" ? "SUP" : "Kayak") : clip;
    if (world.dataset.gait !== motion) world.dataset.gait = motion;
    if (world.dataset.pose !== pose) world.dataset.pose = pose;
    if (world.dataset.parachute !== chute) world.dataset.parachute = chute;
    const phase =
      !active.hasCanopy || !g.canopy
        ? "closed"
        : !g.falling
          ? "packing"
          : g.canopy < 1
            ? "opening"
            : "landing";
    if (world.dataset.canopy !== phase) world.dataset.canopy = phase;
  }
  return Object.assign(update, { prepare, prepareCharacter });
}
