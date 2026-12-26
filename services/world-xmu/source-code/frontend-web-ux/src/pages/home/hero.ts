import type { Character } from "../../../../backend-service/save";
import { egret, mechSkins, outfits, wearsArmor } from "./outfits";
import { heroFile, MissingTransfer, modelBytes } from "./model-transfer";
import { slopeAlong } from "./relief";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Game } from "./game";
import { chassis } from "./bike-chassis";
import { equipment, hull, parachute } from "./travel-gear";
import { contact } from "./details";

import { sets } from "@libraries/world-actors/appearance";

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
    const upper = hero.getObjectByName("UpperArm_" + side)!;
    const lower = hero.getObjectByName("Forearm_" + side)!;
    const hand = hero.getObjectByName("Hand_" + side)!;
    const top = aim(upper.quaternion, new T.Vector3(sign * 0.235, 0.084, 0.12));
    const bottom = aim(
      lower.quaternion,
      new T.Vector3(-sign * 0.08, 0.193, 0.082).applyQuaternion(top.clone().invert()),
    );
    const leg = ["Thigh_", "Shin_", "Boot_"].map((name) => {
      const bone = hero.getObjectByName(name + side)!;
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

function jet(socket: T.Object3D) {
  const tail = new T.Group();
  const plume = new T.CylinderGeometry(0.038, 0.003, 1, 14, 5, true);
  plume.translate(0, -0.5, 0);
  const a = plume.getAttribute("position"),
    c = [];
  for (let j = 0; j < a.count; j++) {
    const fade = Math.pow(1 + a.getY(j), 1.35);
    c.push(0.17 * fade, 0.89 * fade, fade);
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
// Use only the arm triangles in the cockpit. Keeping the same skeleton
// and skin weights lets the wrists follow the handlebar through a transition.
function armView(mesh: T.SkinnedMesh) {
  const geometry = mesh.geometry;
  const index = geometry.index!;
  const skin = geometry.getAttribute("skinIndex");
  const mask = mesh.skeleton.bones.map((b) => /^(Forearm|Hand)_/.test(b.name));
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (mask[skin.getX(a)] && mask[skin.getX(b)] && mask[skin.getX(c)]) keep.push(a, b, c);
  }
  const arms = new T.Uint16BufferAttribute(keep, 1);
  return (seated: boolean) => {
    mesh.visible = !seated || !!arms.count;
    geometry.setIndex(seated ? arms : index);
  };
}
export async function loadSuit(armor: boolean, character?: Character) {
  return new GLTFLoader().parseAsync(await modelBytes(heroFile(armor, character)), "/assets/");
}

// Both Blender exports share the same bind pose and joint order. Keep the
// original mixer, hand grips, jets and canopy alive during a wardrobe change.
function addSuit(scene: T.Group, name: "Egret" | "Hero" | "Changfeng", skeleton?: T.Skeleton) {
  const suit = scene.getObjectByName(name)!;
  const arms: ReturnType<typeof armView>[] = [];
  const cloth = new Map<T.MeshStandardMaterial, T.Color>();
  suit.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    skeleton ??= o.skeleton;
    if (o.skeleton !== skeleton) o.bind(skeleton, o.bindMatrix);
    o.castShadow = o.receiveShadow = true;
    o.frustumCulled = false;
    arms.push(armView(o));
    const mat = o.material as T.MeshStandardMaterial;
    if (name === "Hero") cloth.set(mat, mat.color.clone());
  });
  return { suit, skeleton: skeleton!, arms, cloth };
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
function actions(asset: Awaited<ReturnType<typeof loadSuit>>) {
  const hero = asset.scene;
  hero.rotation.y = Math.PI;
  const mixer = new T.AnimationMixer(hero);
  const clips = new Map(asset.animations.map((c) => [c.name, mixer.clipAction(c)]));
  for (const name of ["Bike", "Surf", "Run", "Hover", "Idle", "Glide", "Drop"])
    if (!clips.has(name)) throw Error("Missing character action " + name);
  let current: T.AnimationAction | undefined;
  let glide = 0;
  return (g: Game, dt: number) => {
    // The terrain solver sometimes stops horizontal travel for just one
    // step on a climb. Don't restart the mech's entire wing and jet fold.
    const powered = g.flying && !g.biking && !g.falling;
    glide =
      !powered || g.character !== "changfeng" ? 0 : g.speed > 3 ? 0.14 : Math.max(0, glide - dt);
    const pose = g.falling
      ? "Drop"
      : g.boating
        ? "Surf"
        : g.biking
          ? "Bike"
          : g.flying
            ? g.speed > 3 || glide > 0
              ? "Glide"
              : "Hover"
            : g.stride && g.speed > 0.1
              ? "Run"
              : "Idle";
    const action = clips.get(pose)!;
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
    return pose;
  };
}

async function lanyu(scene: T.Scene, group: T.Group, outfit: number) {
  const preferred = wearsArmor(outfit);
  let armor = preferred;
  let retryAfter = 0;
  function retrySuit(error: unknown) {
    // A retired hash cannot recover until the page receives a fresh catalog.
    retryAfter = error instanceof MissingTransfer ? Infinity : performance.now() + 15000;
  }
  const asset = await loadSuit(preferred).catch((error) => {
    retrySuit(error);
    // Keep playing with the other rig without changing the saved preference.
    armor = !preferred;
    return loadSuit(armor);
  });
  const hero = asset.scene;
  group.add(hero);
  const animate = actions(asset);
  const rig = harness(hero, group);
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
  let active = addSuit(hero, armor ? "Egret" : "Hero");
  const suits = new Map([[armor, active]]);
  let loading = false;
  // Only download the other mesh on demand. Never replace an active rig
  // from a late request if the user cycled back while it was loading.
  function requestSuit(next: boolean) {
    if (loading || performance.now() < retryAfter) return;
    loading = true;
    void loadSuit(next)
      .then(({ scene: model }) => {
        const part = addSuit(model, next ? "Egret" : "Hero", active.skeleton);
        part.suit.visible = false;
        scene.userData.lightAddedMeshes?.(part.suit);
        active.suit.parent!.add(part.suit);
        suits.set(next, part);
      })
      .catch(retrySuit)
      .finally(() => {
        loading = false;
      });
  }
  const plumes = ["Jet_L", "Jet_R"].map((name) => jet(hero.getObjectByName(name)!));
  let cockpitVisible = false;
  let old = -1;
  let showEffects = false;
  function dress(g: Game, seatedView: boolean) {
    let changed = false;
    if (g.outfit !== old) {
      const next = wearsArmor(g.outfit);
      const part = suits.get(next);
      if (!part) requestSuit(next);
      else {
        changed = true;
        active.suit.visible = false;
        active = part;
        active.suit.visible = true;
        old = g.outfit;
        for (const [m, original] of active.cloth) {
          const tone = sets[old]?.[m.name];
          if (tone) m.color.setHex(tone);
          else m.color.copy(original);
        }
      }
    }
    if (changed || seatedView !== cockpitVisible) {
      for (const update of active.arms) update(seatedView);
      cockpitVisible = seatedView;
    }
    return outfits[old < 0 ? (armor ? egret : 0) : old]!;
  }
  function move(g: Game, t: number, dt: number) {
    rig.reset();
    const pose = animate(g, dt);
    for (const [i, tail] of plumes.entries()) {
      tail.visible = g.flying && !g.falling && !g.biking && !g.firstPerson;
      tail.scale.y = (0.52 + g.speed * 0.034) * (1 + 0.085 * Math.sin(t * 34 + i * 1.52));
    }
    rig.pose(g, dt);
    // Keep ticking after touchdown so the canopy packs and the boost fades.
    showEffects ||= g.flying || !!g.canopy || (g.boosted && (g.biking || g.boating));
    const deployed = !!g.canopy && !g.firstPerson;
    flight.use(showEffects, deployed)?.(g, t, dt);
    return { pose, chute: !deployed ? "off" : flight.simple.visible ? "rigged" : "ready" };
  }
  return { group, hero, dress, move, prepareFlight: flight.prepare };
}

async function loadCharacter(scene: T.Scene, character: Character, outfit: number) {
  const group = new T.Group();
  if (character === "lanyu") return lanyu(scene, group, outfit);
  const [asset, { changfeng }] = await Promise.all([
    loadSuit(false, character),
    import("./changfeng"),
  ]);
  const hero = asset.scene;
  group.add(hero);
  const animate = actions(asset);
  const { arms } = addSuit(hero, "Changfeng");
  const mech = changfeng(hero, group);
  let cockpitVisible = false;
  function dress(g: Game, seatedView: boolean) {
    if (cockpitVisible !== seatedView) {
      for (const update of arms) update(seatedView);
      cockpitVisible = seatedView;
    }
    mech.finish(g.rewardFinish || g.mechSkin);
    if (g.rewardFinish) return "木棉红";
    return mechSkins[g.mechSkin]!;
  }
  function move(g: Game, t: number, dt: number) {
    const pose = animate(g, dt);
    mech.update(g, t, dt);
    return { pose, chute: "off" };
  }
  return { group, hero, dress, move, prepareFlight: undefined };
}

export async function protagonist(scene: T.Scene, character: Character, outfit: number = egret) {
  const root = new T.Group();
  scene.add(root);
  const shadow = on(root);
  contact(shadow, 1.23, 0.92);
  const world = document.querySelector("canvas#world") as HTMLCanvasElement;
  // Preparing a character never mounts it. A slow response cannot override
  // a cancelled switch, a later import, or a player already back on foot.
  type Avatar = Awaited<ReturnType<typeof loadCharacter>>;
  const ready = new Map<Character, Avatar>();
  const pending = new Map<Character, Promise<void>>();
  function prepareCharacter(name: Character, skin: number = egret) {
    if (ready.has(name)) return Promise.resolve();
    const job = pending.get(name);
    if (job) return job;
    const request = loadCharacter(scene, name, skin)
      .then((avatar) => {
        ready.set(name, avatar);
      })
      .finally(() => pending.delete(name));
    pending.set(name, request);
    return request;
  }
  await prepareCharacter(character, outfit);
  let active = ready.get(character)!;
  root.add(active.group);
  world.dataset.hero = character === "changfeng" ? "Changfeng" : "Lanyu";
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
  async function prepare(
    game: Pick<Game, "biking" | "boating" | "flying">,
    mode: "resume" | "trial",
  ) {
    // Start detail downloads on a restored ride, but let the player
    // move immediately. Timed starts can still prepare ahead of the clock.
    const pending = [
      game.biking && bike.prepare(),
      game.boating && boat.prepare(),
      game.flying && active.prepareFlight?.(),
    ];
    if (mode === "trial") await Promise.all(pending);
  }
  let prev = 0;
  function update(g: Game, t: number, photo: boolean) {
    const dt = Math.min(0.12, t - prev);
    prev = t;
    const next = ready.get(g.character);
    if (next && active !== next) {
      active.group.removeFromParent();
      active = next;
      root.add(active.group);
      scene.userData.lightAddedMeshes?.(active.group);
      world.dataset.hero = g.character === "changfeng" ? "Changfeng" : "Lanyu";
    }
    const seatedView =
      g.firstPerson && (g.biking || g.boating) && Math.cos(g.player.yaw - g.view) > 0.22;
    const skin = active.dress(g, seatedView);
    if (world.dataset.outfit !== skin) world.dataset.outfit = skin;
    root.visible = !photo && !g.driving && g.passengerY === undefined;
    if (!root.visible) {
      bike.use(false);
      if (world.dataset.watercraft !== "off") world.dataset.watercraft = "off";
      if (world.dataset.parachute !== "off") world.dataset.parachute = "off";
      if (!photo && world.dataset.canopy !== "closed") world.dataset.canopy = "closed";
      return;
    }
    const ride = bike.use(g.biking);
    const skim = boat.use(g.boating);
    const wings = !!ride;
    const craft = !skim ? "off" : boat.simple.visible ? "hull" : "ready";
    if (world.dataset.watercraft !== craft) world.dataset.watercraft = craft;
    const waves = Math.sin(2 * t);
    active.hero.visible = !(g.firstPerson || g.closeCamera) || seatedView;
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
    const { pose, chute } = active.move(g, t, dt);
    if (world.dataset.pose !== pose) world.dataset.pose = pose;
    if (world.dataset.parachute !== chute) world.dataset.parachute = chute;
    const phase = !g.canopy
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
