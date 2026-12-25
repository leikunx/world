import { CampusVisitors, type Costume } from "@libraries/xmu-multiplayer/actors";
import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { sets } from "@libraries/world-actors/appearance";
import { loadSuit } from "./hero";
import { assemble } from "./actors";
import { finishes } from "./mech-colors";
import { chassis } from "./bike-chassis";
import { hull } from "./travel-gear";

type Rig = Awaited<ReturnType<typeof loadSuit>>;
const bases = new Map<string, Promise<Rig>>();
const cars = new Map<boolean, ReturnType<typeof assemble>>();
const paint = new Map<string, T.MeshStandardMaterial>();
function prototypeFor(p: Peer) {
  const armor = p.avatar === "lanyu" && p.skin === 3;
  const id = armor ? "egret" : p.avatar;
  if (!bases.has(id)) {
    const load = loadSuit(armor, p.avatar);
    bases.set(id, load);
    void load.catch(() => bases.delete(id));
  }
  return bases.get(id)!;
}
export function prepareParty(people: Peer[]) {
  return Promise.all(people.map(prototypeFor));
}
// Each person has independent bones and animation timing. Geometry and paint
// are shared between copies of the same character, including photo poses.
function costume(asset: Rig, p: Peer) {
  const model = clone(asset.scene);
  const mech = p.avatar === "changfeng";
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    const src = o.material as T.MeshStandardMaterial;
    const color = mech ? finishes[p.skin]?.[src.name.slice(3)] : sets[p.skin]?.[src.name];
    if (color !== undefined) {
      const id = src.uuid + ":" + p.skin;
      if (!paint.has(id)) {
        const mat = src.clone();
        mat.color.setHex(color);
        if (mech && /(Ion|Core)$/.test(src.name)) mat.emissive.copy(mat.color);
        paint.set(id, mat);
      }
      o.material = paint.get(id)!;
    }
    o.frustumCulled = false;
  });
  const mixer = new T.AnimationMixer(model);
  let previous: T.AnimationAction | undefined;
  function animate(p: Peer, dt: number) {
    const name =
      p.mode === "flight"
        ? p.speed > 3
          ? "Glide"
          : "Hover"
        : p.mode === "chute"
          ? "Drop"
          : p.mode === "boat"
            ? "Surf"
            : p.mode === "bike"
              ? "Bike"
              : Math.abs(p.speed) > 0.1
                ? "Run"
                : "Idle";
    const clip = asset.animations.find((c) => c.name === name);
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
    action.timeScale = name === "Run" ? Math.min(3, Math.abs(p.speed) / 3) : 0.7;
    mixer.update(dt);
  }
  return { model, animate };
}
function disposeRig(root: T.Object3D) {
  root.traverse((o) => {
    if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
  });
  root.removeFromParent();
}
const transport = new Map<string, T.Group>();
function vehicle(mode: "bike" | "boat" | "chute") {
  const cached = transport.get(mode);
  if (cached) return cached.clone();
  const group = new T.Group();
  if (mode === "bike") chassis(group);
  if (mode === "boat") hull(group);
  if (mode === "chute") {
    const fabric = new T.Mesh(
      new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, 1.25),
      new T.MeshStandardMaterial({ color: 0xff693e, side: T.DoubleSide }),
    );
    fabric.position.y = 4.6;
    fabric.scale.set(2.3, 1, 1.4);
    group.add(fabric);
    for (const x of [-2, 2]) {
      const line = new T.BufferGeometry().setFromPoints([
        new T.Vector3(x * 0.19, 1.5, 0),
        new T.Vector3(x, 5, 0),
      ]);
      group.add(new T.Line(line, new T.LineBasicMaterial({ color: 0xffffff })));
    }
  }
  transport.set(mode, group);
  return group.clone();
}

async function localActor(p: Peer): Promise<Costume> {
  if (p.mode === "car") {
    if (!cars.has(p.electric)) cars.set(p.electric, assemble(p.electric ? "electric" : "gt3"));
    try {
      return { model: (await cars.get(p.electric)!).car.clone() };
    } catch (e) {
      cars.delete(p.electric);
      throw e;
    }
  }
  const rig = costume(await prototypeFor(p), p);
  rig.model.rotation.y = Math.PI;
  const model = new T.Group();
  model.add(rig.model);
  if (p.mode === "bike" || p.mode === "boat" || p.mode === "chute") model.add(vehicle(p.mode));
  return { model, animate: rig.animate };
}

export class Visitors extends CampusVisitors {
  constructor(scene: T.Scene, camera: T.PerspectiveCamera) {
    super(scene, camera, document.getElementById("hud")!, localActor);
  }
}

// A second pass in the existing WebGL context, with a separate depth buffer
// clear, composes the consenting party on the local campus photograph.
export async function lineup(people: Peer[]) {
  const stage = new T.Scene();
  const lamp = new T.DirectionalLight(0xfff8ed, 2.1);
  lamp.position.set(3, 6, 4);
  stage.add(lamp, new T.HemisphereLight(0xfffaff, 0xdcc6ab, 1.9));
  const assets = await prepareParty(people);
  const rigs = people.map((p, i) => costume(assets[i]!, p));
  return (renderer: T.WebGLRenderer) => {
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    const aspect = size.x / size.y;
    const cols = Math.min(people.length, Math.max(2, Math.round(4 * aspect)), 6);
    const rows = Math.ceil(people.length / cols);
    const spacing = people.some((p) => p.avatar === "changfeng") ? 1.85 : 1.17;
    const width = Math.max(5.4 * aspect, (cols - 1) * spacing + 3.5, aspect * (3.4 + rows * 1.25));
    const height = width / aspect;
    const cam = new T.OrthographicCamera(-width / 2, width / 2, height, 0, 0.1, 60);
    cam.position.z = 12;
    rigs.forEach(({ model, animate }, i) => {
      const r = Math.floor(i / cols);
      const n = Math.min(cols, people.length - r * cols);
      const x = ((i % cols) - (n - 1) / 2) * spacing;
      model.position.set(x, Math.max(0.32, height * 0.11) + r * 1.22, -r * 0.6);
      model.rotation.y = -0.06 * x;
      animate({ ...people[i]!, speed: 0, mode: "foot" }, 0.4 + i * 0.24);
      stage.add(model);
    });
    const auto = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(stage, cam);
    } finally {
      renderer.autoClear = auto;
      for (const r of rigs) disposeRig(r.model);
    }
  };
}
