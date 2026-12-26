import * as T from "three";
import type { Peer } from "./social-protocol";

/** Model coordinates are local to the carrier at the player's feet. */
export type Costume = {
  model: T.Object3D;
  animate?(peer: Peer, seconds: number, nearby: boolean): boolean | void;
  dispose?(): void;
};
export type Dress = (peer: Peer) => Promise<Costume>;

function release(rig?: Costume) {
  if (!rig) return;
  rig.model.removeFromParent();
  if (rig.dispose) rig.dispose();
  else
    rig.model.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
    });
}

// For procedural models with individually owned meshes, retain any shared
// campus materials while releasing private geometry, textures and skeletons.
export function disposeModel(root: T.Object3D, shared?: T.Material) {
  const materials = new Set<T.Material>(),
    geometries = new Set<T.BufferGeometry>();
  root.traverse((o) => {
    if (o instanceof T.SkinnedMesh) o.skeleton.dispose();
    if (!(o instanceof T.Mesh || o instanceof T.Line)) return;
    geometries.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material])
      if (m !== shared) materials.add(m);
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) {
    if ("map" in m && m.map instanceof T.Texture) m.map.dispose();
    m.dispose();
  }
}
const fallbackGeometry = new T.IcosahedronGeometry(0.24, 1);
const fallbackMaterial = new T.MeshBasicMaterial({ color: 0x64f6df });
function marker() {
  const mesh = new T.Mesh(fallbackGeometry, fallbackMaterial);
  mesh.position.y = 1.4;
  mesh.scale.y = 1.65;
  return mesh;
}
class Walker {
  root = new T.Group();
  label = document.createElement("span");
  private rig?: Costume;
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
    private dress: Dress,
    private invalidate: () => void,
  ) {
    host.append(this.label);
    this.label.hidden = true;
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
    release(this.rig);
    this.root.removeFromParent();
  }
  private prepare() {
    const p = this.peer;
    const k = p.mode === "car" ? "car" + p.electric : (p.character ?? p.avatar) + ":" + p.skin;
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
    void this.dress(p)
      .then((rig) => {
        if (!ready()) return release(rig);
        release(this.rig);
        this.rig = rig;
        this.root.clear();
        this.root.add(rig.model);
        this.scene.userData.lightAddedMeshes?.(this.root);
        this.detail = true;
        this.invalidate();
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
      // A first-person camera has no boom. Leave enough room to see a
      // full person, and keep the front row inside the narrower phone view.
      const boom = Math.hypot(camera.position.x - local.x, camera.position.z - local.z);
      const row = Math.floor(index / 2);
      const forward = Math.max(1.65, 4.8 - boom) + 1.78 * row;
      const half = (forward + boom) * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
      const offset = sign * Math.min(1.35 + row * 1.03, half * (0.54 + 0.06 * row)) * amount;
      const advance = forward * amount;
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
    const nearby = d < 64;
    if (nearby) this.prepare();
    const pos =
      "translate3d(" +
      Math.round((1 + this.point.x) * innerWidth * 0.5) +
      "px," +
      Math.round((1 - this.point.y) * innerHeight * 0.5) +
      "px,0) translate(-50%,-100%)";
    if (this.label.style.transform !== pos) this.label.style.transform = pos;
    const animating = this.detail && this.rig?.animate?.(p, dt, nearby) === true;
    return animating || t < 1;
  }
}
export class CampusVisitors {
  private walkers = new Map<string, Walker>();
  private dirty = false;
  private labels = document.createElement("div");
  constructor(
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
    host: HTMLElement,
    private dress: Dress,
    private invalidate: () => void = () => {},
  ) {
    this.labels.id = "campusVisitors";
    host.prepend(this.labels);
  }
  hide() {
    for (const w of this.walkers.values()) {
      w.root.visible = false;
      w.label.hidden = true;
    }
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
          new Walker(p, this.scene, this.labels, this.dress, () => {
            this.invalidate();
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

// Xiang'an and Zhangzhou use compatible articulated riders. Feed their own
// animators in local space so that wheel, pedal and foot phases stay in sync.
export type RiderMotion = {
  mode: "walk" | "fly" | "bike";
  eye: { x: number; z: number; yaw: number };
  heading: number;
  feet: number;
  altitude: number;
  inAir: boolean;
  speed: number;
  travelled: number;
  bikeSteer: number;
  wheelAngle: number;
  crankAngle: number;
};
type Rider = { root: T.Object3D; update(pose: RiderMotion, time: number): unknown };
export function riderCostume(body: Rider, bike?: Rider): Costume {
  const model = new T.Group();
  model.add(body.root);
  body.root.visible = true;
  if (bike) {
    bike.root.visible = true;
    model.add(bike.root);
  }
  const pose: RiderMotion = {
    mode: "walk",
    eye: { x: 0, z: 0, yaw: 0 },
    heading: 0,
    feet: 0,
    altitude: 0,
    inAir: false,
    speed: 0,
    travelled: 0,
    bikeSteer: 0,
    wheelAngle: 0,
    crankAngle: 0,
  };
  let time = 0;
  return {
    model,
    animate(p, dt) {
      time += dt;
      pose.mode = bike ? "bike" : p.mode === "flight" ? "fly" : "walk";
      pose.inAir = pose.mode === "fly";
      pose.altitude = pose.inAir ? 1 : 0;
      pose.speed = Math.abs(p.speed);
      pose.travelled += pose.speed * dt;
      pose.wheelAngle -= (p.speed * dt) / 0.335;
      pose.crankAngle -= (p.speed * dt) / 1.29;
      body.update(pose, time);
      bike?.update(pose, time);
    },
    dispose: () => disposeModel(model),
  };
}
