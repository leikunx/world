import * as T from "three";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { isCharacter } from "../../../../backend-service/characters";
import { shellMaterials } from "./ironman-motion";
import { greeting } from "./greeting";
import { visitorGait, type VisitorSite } from "./live-gait";
import { finishes } from "./mech-colors";
import { avatarColor } from "./roster-paint";

const paint = new WeakMap<T.MeshStandardMaterial, Map<string, T.MeshStandardMaterial>>();

export function characterOf(p: Peer) {
  return isCharacter(p.character) ? p.character : p.avatar === "changfeng" ? "changfeng" : "lanyu";
}

// Bones and animation timing belong to each person. Geometry and paint
// are shared between copies of the same character, including photo poses.
export function costume(
  asset: Pick<GLTF, "scene" | "animations">,
  p: Peer,
  visitor?: T.Group,
  site?: VisitorSite,
) {
  const model = clone(asset.scene) as T.Group;
  const character = characterOf(p);
  const mech = character === "changfeng";
  function painted(src: T.Material) {
    if (!(src instanceof T.MeshStandardMaterial)) return src;
    const color = mech
      ? finishes[p.skin]?.[src.name.slice(3)]
      : avatarColor(character, p.skin, src.name);
    if (color === undefined) return src;
    let styles = paint.get(src);
    if (!styles) {
      styles = new Map();
      paint.set(src, styles);
    }
    const key = character + ":" + p.skin;
    let mat = styles.get(key);
    if (!mat) {
      mat = src.clone();
      mat.color.set(color);
      if (mech && /(Ion|Core)$/.test(src.name)) mat.emissive.copy(mat.color);
      styles.set(key, mat);
    }
    return mat;
  }
  model.traverse((o) => {
    if (o instanceof T.SkinnedMesh) {
      o.frustumCulled = false;
      // The social protocol keys a costume by character and skin. A photo
      // or a new visitor starts in exactly one finished form.
      if (character === "ironman" && o.material instanceof T.MeshStandardMaterial)
        o.visible = shellMaterials.has(o.material.name) === (p.skin === 1);
    }
    if (o instanceof T.Mesh)
      o.material = Array.isArray(o.material) ? o.material.map(painted) : painted(o.material);
  });
  const mixer = new T.AnimationMixer(model);
  const clips = new Map(asset.animations.map((clip) => [clip.name, clip]));
  let previous: T.AnimationAction | undefined;
  const gesture = greeting(model);
  // Foot and flight share a visitor until the next costume change. Photo
  // clones, riders and paddlers never need a walking rig.
  const walk =
    visitor && (p.mode === "foot" || p.mode === "flight")
      ? visitorGait(model, visitor, site)
      : undefined;
  function animate(p: Peer, dt: number, wave?: number, nearby = true) {
    gesture?.reset();
    const frame = walk?.sample(nearby && p.mode === "foot", dt);
    const speed = frame?.speed ?? Math.abs(p.speed);
    const name =
      p.mode === "flight"
        ? p.speed > 3
          ? "Glide"
          : "Hover"
        : p.mode === "chute"
          ? "Drop"
          : p.mode === "boat"
            ? p.paddle
              ? "Idle"
              : "Surf"
            : p.mode === "bike"
              ? "Bike"
              : speed > 0.1
                ? character === "ironman" && speed < 2.3
                  ? "Walk"
                  : "Run"
                : "Idle";
    const clip = clips.get(name);
    if (!clip) return;
    const action = mixer.clipAction(clip);
    if (previous !== action) {
      previous?.fadeOut(0.15);
      action
        .reset()
        .fadeIn(previous ? 0.15 : 0)
        .play();
      previous = action;
    }
    if (frame && (name === "Run" || name === "Walk")) {
      action.timeScale = 0;
      action.time = (frame.phase % 1) * clip.duration;
    } else action.timeScale = name === "Run" ? Math.min(3, speed / 3) : 0.7;
    mixer.update(dt);
    const settling = frame && walk?.pose(frame);
    if (wave !== undefined) gesture?.wave(wave);
    return settling;
  }
  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    model.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
    });
    model.removeFromParent();
  }
  return { model, animate, dispose };
}
