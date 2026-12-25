import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import type { Peer } from "../../../../backend-service/social-protocol";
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
const fallbackGeometry = new T.IcosahedronGeometry(0.24, 1);
const fallbackMaterial = new T.MeshBasicMaterial({ color: 0x64f6df });
function marker() {
  const mesh = new T.Mesh(fallbackGeometry, fallbackMaterial);
  mesh.position.y = 1.4;
  mesh.scale.y = 1.65;
  return mesh;
}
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
type Actor = ReturnType<typeof costume>;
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

class Walker {
  root = new T.Group();
  label = document.createElement("span");
  private rig?: Actor;
  private last = "";
  private begin = 0;
  private span = 180;
  private from = new T.Vector3();
  private position = new T.Vector3();
  private yaw = 0;
  private target = new T.Vector3();
  private lastTick = 0;
  private point = new T.Vector3();
  private change = 0;
  private retryAt = 0;
  private disposed = false;
  private detail = false;
  constructor(
    public peer: Peer,
    private scene: T.Scene,
    host: HTMLElement,
    private invalidate: () => void,
  ) {
    host.append(this.label);
    this.label.className = "friend-tag";
    this.label.dataset.player = peer.id;
    this.root.name = "Visitor " + peer.id;
    scene.add(this.root);
    this.place(peer, performance.now(), true);
    this.root.add(marker());
  }
  place(peer: Peer, now: number, initial = false) {
    this.peer = peer;
    if (this.label.textContent !== peer.name) this.label.textContent = peer.name;
    this.from.copy(this.position);
    this.yaw = this.root.rotation.y;
    this.target.set(peer.x, peer.y + 0.025, peer.z);
    this.span = Math.max(100, Math.min(1050, now - this.begin));
    if (initial || this.target.distanceToSquared(this.from) > 48 * 48) {
      this.from.copy(this.target);
      this.position.copy(this.target);
      this.root.position.copy(this.target);
      this.yaw = -peer.yaw;
    }
    this.begin = now;
  }
  remove() {
    this.disposed = true;
    this.label.remove();
    if (this.rig) disposeRig(this.rig.model);
    this.root.removeFromParent();
  }
  private prepare() {
    const p = this.peer;
    const k = p.mode === "car" ? "car" + p.electric : p.avatar + ":" + p.skin;
    const extra = p.mode === "bike" || p.mode === "boat" || p.mode === "chute" ? p.mode : undefined;
    const next = k + (extra ?? "");
    if (next === this.last || performance.now() < this.retryAt) return;
    this.last = next;
    const generation = ++this.change;
    const ready = () => !this.disposed && generation === this.change;
    const retry = () => {
      if (!ready()) return;
      this.last = "";
      this.retryAt = performance.now() + 10000;
    };
    const display = (child: T.Object3D, rig?: Actor) => {
      if (this.rig) disposeRig(this.rig.model);
      this.rig = rig;
      this.root.clear();
      this.root.add(child);
      if (extra) this.root.add(vehicle(extra));
      this.scene.userData.lightAddedMeshes?.(this.root);
      this.detail = true;
      this.invalidate();
    };
    if (p.mode === "car") {
      if (!cars.has(p.electric)) cars.set(p.electric, assemble(p.electric ? "electric" : "gt3"));
      void cars
        .get(p.electric)!
        .then((v) => {
          if (ready()) display(v.car.clone());
        })
        .catch(() => {
          retry();
          cars.delete(p.electric);
        });
    } else
      void prototypeFor(p)
        .then((asset) => {
          if (!ready()) return;
          const rig = costume(asset, p);
          rig.model.rotation.y = Math.PI;
          display(rig.model, rig);
        })
        .catch(retry);
  }
  frame(
    now: number,
    camera: T.PerspectiveCamera,
    hide: boolean,
    local: { x: number; z: number },
    index: number,
  ) {
    const p = this.peer;
    const t = Math.min(1, Math.max(0, (now - this.begin) / this.span));
    this.position.lerpVectors(this.from, this.target, t);
    this.root.position.copy(this.position);
    const turn = -p.yaw - this.yaw;
    this.root.rotation.y = this.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * t;
    const v = this.root.position;
    // Players often materialise at the exact same gate. Separate only the
    // presentation, never the reported coordinates or check-in position.
    const gap = Math.hypot(v.x - local.x, v.z - local.z);
    if (gap < 1.3) {
      const amount = (1.3 - gap) / 1.3,
        sign = index % 2 ? 1 : -1;
      const offset = sign * (1.35 + Math.floor(index / 2) * 1.03) * amount;
      // Stagger the rows forward to keep other avatars within a portrait
      // camera and avoid placing another player between the camera and you.
      const advance = (1.6 + 1.55 * Math.floor(index / 2)) * amount;
      v.x += camera.matrixWorld.elements[0]! * offset - camera.matrixWorld.elements[8]! * advance;
      v.z += camera.matrixWorld.elements[2]! * offset - camera.matrixWorld.elements[10]! * advance;
    }
    const d = camera.position.distanceTo(v);
    this.point.copy(v);
    this.point.y += 2.25;
    this.point.project(camera);
    const shown =
      !hide &&
      d < 175 &&
      d > 1.2 &&
      this.point.z < 1 &&
      this.point.z > -1 &&
      Math.abs(this.point.x) < 1.12 &&
      Math.abs(this.point.y) < 1.42;
    this.root.visible = shown;
    this.label.hidden = !shown || d > 95;
    if (!shown) return false;
    const dt = Math.min(0.18, (now - this.lastTick) / 1000);
    this.lastTick = now;
    if (d < 64) this.prepare();
    const pos =
      "translate3d(" +
      Math.round((1 + this.point.x) * innerWidth * 0.5) +
      "px," +
      Math.round((1 - this.point.y) * innerHeight * 0.5) +
      "px,0) translate(-50%,-100%)";
    if (this.label.style.transform !== pos) this.label.style.transform = pos;
    if (this.detail) this.rig?.animate(p, dt);
    return t < 1;
  }
}
export class Visitors {
  private walkers = new Map<string, Walker>();
  private dirty = false;
  private labels = document.createElement("div");
  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
  ) {
    this.labels.id = "campusVisitors";
    document.getElementById("hud")!.append(this.labels);
  }
  update(peers: Peer[]) {
    this.dirty = true;
    for (const [id, w] of this.walkers)
      if (!peers.some((p) => p.id === id)) {
        w.remove();
        this.walkers.delete(id);
      }
    for (const p of peers) {
      const w = this.walkers.get(p.id);
      if (w) {
        if (w.peer !== p) w.place(p, performance.now());
      } else
        this.walkers.set(
          p.id,
          new Walker(p, this.scene, this.labels, () => {
            this.dirty = true;
          }),
        );
    }
  }
  frame(now: number, hide: boolean, local: { x: number; z: number }) {
    let draw = this.dirty;
    this.dirty = false;
    if (this.walkers.size) this.camera.updateMatrixWorld();
    let index = 0;
    for (const w of this.walkers.values())
      draw = w.frame(now, this.camera, hide, local, index++) || draw;
    return draw;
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
