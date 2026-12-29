import * as T from "three";
import type { Peer } from "./social-protocol";

/** Model coordinates are local to the carrier at the player's feet. */
export type Costume = {
  model: T.Object3D;
  animate?(peer: Peer, seconds: number, nearby: boolean, wave?: number): boolean | void;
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
  label: HTMLElement;
  private waveAt = -Infinity;
  private waveTimer?: number;
  wave() {
    this.waveAt = performance.now();
    this.label.toggleAttribute("data-waving", true);
    clearTimeout(this.waveTimer);
    // A dialog pauses scene frames but the greeting still expires on time.
    this.waveTimer = window.setTimeout(() => this.label.removeAttribute("data-waving"), 2000);
  }
  private speechTimer?: number;
  speak(text: string) {
    clearTimeout(this.speechTimer);
    this.label.dataset.speech = text;
    this.speechTimer = window.setTimeout(() => delete this.label.dataset.speech, 6000);
  }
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
    contact?: (peer: Peer) => void,
  ) {
    this.label = document.createElement(contact ? "button" : "span");
    if (contact) {
      this.label.onclick = () => contact(this.peer);
      this.label.title = "私聊或打招呼";
    }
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
    clearTimeout(this.waveTimer);
    clearTimeout(this.speechTimer);
    this.label.remove();
    release(this.rig);
    this.root.removeFromParent();
  }
  private prepare() {
    const p = this.peer;
    const k =
      p.mode === "car"
        ? "car" + (p.edition ?? p.electric)
        : (p.character ?? p.avatar) + ":" + p.skin;
    const extra = p.mode === "bike" || p.mode === "boat" || p.mode === "chute" ? p.mode : undefined;
    const next = k + (extra ?? "") + (p.paddle ?? "");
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
      let offset = sign * Math.min(1.35 + row * 1.03, half * (0.54 + 0.06 * row)) * amount;
      // The portrait chase camera looks over one shoulder. Give the two
      // greeters at a shared spawn the open side of the screen.
      if (camera.aspect < 0.85 && !row && boom > 1) {
        const right = camera.matrixWorld.elements;
        const side =
          (local.x - camera.position.x) * right[0]! + (local.z - camera.position.z) * right[2]!;
        if (Math.abs(side) > half * 0.28) {
          const slot = index === 0 ? 0.11 : 0.65;
          offset = (-Math.sign(side) * slot * half - side) * amount;
        }
      }
      const advance = forward * amount;
      v.x += camera.matrixWorld.elements[0]! * offset - camera.matrixWorld.elements[8]! * advance;
      v.z += camera.matrixWorld.elements[2]! * offset - camera.matrixWorld.elements[10]! * advance;
    }
    const d = camera.position.distanceTo(v);
    this.point.copy(v);
    this.point.y += p.paddle === "kayak" ? 1.61 : 2.25;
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
    const projectedX = Math.round((1 + this.point.x) * innerWidth * 0.5);
    const edge = this.label.dataset.speech
      ? Math.min(132, innerWidth * 0.215 + 16)
      : Math.min(110, 22 + p.name.length * 7);
    const pos =
      "translate3d(" +
      T.MathUtils.clamp(projectedX, edge, innerWidth - edge) +
      "px," +
      Math.round((1 - this.point.y) * innerHeight * 0.5) +
      "px,0) translate(-50%,-100%)";
    if (this.label.style.transform !== pos) this.label.style.transform = pos;
    const wave = (now - this.waveAt) / 1000;
    const waving = wave >= 0 && wave < 2;
    if (waving && p.mode === "foot" && Math.abs(p.speed) < 0.1) {
      const facing =
        Math.atan2(v.x - camera.position.x, v.z - camera.position.z) - this.root.rotation.y;
      const amount =
        T.MathUtils.smoothstep(wave, 0, 0.5) * (1 - T.MathUtils.smoothstep(wave, 1.48, 2));
      this.root.rotation.y += Math.atan2(Math.sin(facing), Math.cos(facing)) * amount;
    }
    const finished = wave >= 2 && Number.isFinite(this.waveAt);
    if (finished) this.waveAt = -Infinity;
    const animating =
      this.detail && this.rig?.animate?.(p, dt, nearby, waving ? wave : undefined) === true;
    return animating || t < 1 || waving || finished;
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
    private contact?: (peer: Peer) => void,
  ) {
    this.labels.id = "campusVisitors";
    host.prepend(this.labels);
  }
  wave(id: string) {
    const actor = this.walkers.get(id);
    if (!actor) return;
    actor.wave();
    this.dirty = true;
    this.invalidate();
  }
  speak(id: string, text: string) {
    this.walkers.get(id)?.speak(text);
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
          new Walker(
            p,
            this.scene,
            this.labels,
            this.dress,
            () => {
              this.invalidate();
              this.dirty = true;
            },
            this.contact,
          ),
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
