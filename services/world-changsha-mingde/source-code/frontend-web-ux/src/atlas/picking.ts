import { editionQuery } from "../edition";
import { extent } from "../district/extent";
import { pitchSurface } from "../field-plan";
import { base, wings } from "../south-bend";
import { el } from "./shell";
import * as T from "three";
import { inside, type Point, type Footprint } from "../site";
import { catalog, type Landmark } from "./catalog";
import { offset, southGate, type Frame } from "../fixtures";

function rect(frame: Frame, w: number, d: number): Footprint {
  return [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
    [-w, -d],
  ].map(([u, v]) => offset(frame, u! * 0.5, v! * 0.5));
}
function footprint(l: Landmark): Footprint {
  if (l.place.id === "gate") return rect([155, -34, 0], 7, 40);
  if (l.place.id === "south") return rect(southGate, 14, 3.6);
  if (l.place.id === "garden") return rect([37, -54, 0], 49, 22);
  if (l.place.id === "walk") return rect([69, -114, 0], 5, 41);
  const [x, , z] = l.place.pin;
  if (l.hit) return rect([x, z, l.hit[3] ?? 0], l.hit[0], l.hit[1]);
  // Room locations are points inside their parent shells, not another roof.
  return l.outline ?? rect([x, z, 0], 3.25, 3.25);
}
const point = ([x, z]: Point, h: number) => new T.Vector3(x, h, z);
function volume(l: Landmark, p: Footprint, h: number, angle = 0, bottomY = 0) {
  const top = p.map((v) => point(v, h)),
    bottom = p.map((v) => point(v, bottomY));
  return { l, p, h, top, bottom, angle };
}
// Ray-test the footprint roofs and side walls, including the indentations
// between the classroom wings. Never enumerate thousands of window instances.
const solids = catalog.flatMap((l) =>
  l.place.id === "track-annex"
    ? wings.map(({ frame, w, d, height }) => volume(l, rect(frame, w, d), height, 0, base))
    : volume(
        l,
        footprint(l),
        l.hit?.[2] ??
          l.height ??
          (l.category === "校门" ? l.place.pin[1] : l.place.id === "walk" ? 5 : 0.25),
      ),
);
// Both gate guardians share a directory entry. Picking the opposite plinth
// opens its own camera and preserves that side when entering the walk.
for (const l of catalog) {
  if (!l.alternate || !l.hit) continue;
  const {
    pin: [x, , z],
    yaw,
  } = l.alternate;
  solids.push(volume(l, rect([x, z, yaw], l.hit[0], l.hit[1]), l.hit[2], 2));
}
const tower = catalog.find((l) => l.place.id === "clock")!;
solids.push(volume(tower, rect([76, -34, 0], 18, 23), 26.5));

export function picker(canvas: HTMLCanvasElement, camera: T.OrthographicCamera) {
  const ray = new T.Raycaster(),
    pixel = new T.Vector2(),
    v = new T.Vector3();
  function cast(x: number, y: number) {
    pixel.set((2 * x) / canvas.clientWidth - 1, 1 - (2 * y) / canvas.clientHeight);
    ray.setFromCamera(pixel, camera);
    return ray.ray;
  }
  // The new outlines at grade indicate the extent of a plaza, yard or
  // pitch. Their pins can focus the place, but a tap on clear paving
  // still belongs to the free landing tool. Keep the old area picks.
  const selectable = solids.filter(({ l }) =>
    l.hit
      ? l.hit[2] > 0.3
      : l.outline ||
        l.place.id === "garden" ||
        l.place.id === "walk" ||
        l.place.id === "track-annex",
  );
  function at(x: number, y: number) {
    const r = cast(x, y);
    let best: (typeof solids)[number] | undefined,
      nearest = Infinity;
    for (const hit of selectable) {
      const { p, h, top, bottom } = hit;
      const t = (h - r.origin.y) / r.direction.y;
      if (t >= nearest || t < 0) continue;
      r.at(t, v);
      if (inside(v.x, v.z, p)) {
        best = hit;
        nearest = t;
        continue;
      }
      for (let i = 1; i < p.length; i++) {
        const a = top[i - 1]!,
          b = top[i]!,
          c = bottom[i]!,
          d = bottom[i - 1]!;
        if (!r.intersectTriangle(a, b, c, false, v) && !r.intersectTriangle(a, c, d, false, v))
          continue;
        const dist = v.distanceTo(r.origin);
        if (dist < nearest) {
          nearest = dist;
          best = hit;
        }
      }
    }
    return best && { landmark: best.l, angle: best.angle };
  }
  // Selection is a lightweight line over the documented outline, never a
  // mutation to a shared material or a tint applied to the whole campus.
  const line = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({
      color: 0xb44127,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.94,
    }),
  );
  line.renderOrder = 1000;
  line.frustumCulled = false;
  line.visible = false;
  let active: Landmark | undefined;
  function select(l?: Landmark) {
    if (active === l) return;
    active = l;
    line.visible = !!l && l.area !== "周边街区";
    if (!l || !line.visible) return;
    // Separate the stepped roofs. Do not draw a diagonal across the open yard.
    const roofs = solids.filter((s) => s.l === l && s.angle === 0);
    const points = (l.place.id === "track-annex" ? roofs : roofs.slice(0, 1)).flatMap(({ top }) =>
      top.slice(1).flatMap((end, i) => [top[i]!, end]),
    );
    line.geometry.dispose();
    line.geometry = new T.BufferGeometry().setFromPoints(points);
  }
  // Unproject against the rendered ground. The playing field has its own
  // datum. Wall/roof clearance belongs to the walk route's collision index.
  function ground(x: number, y: number) {
    const r = cast(x, y);
    r.at(-r.origin.y / r.direction.y, v);
    const floor = pitchSurface(v.x, v.z);
    if (floor !== undefined) r.at((floor - r.origin.y) / r.direction.y, v);
    if (v.x < extent.left || v.x > extent.right || v.z < extent.top || v.z > extent.bottom) return;
    // Camera yaw describes the eye around the target. The walk camera's
    // yaw is the forward bearing, including at a vertical plan view.
    const yaw = -camera.rotation.y;
    return [v.x, v.z, yaw].map((n) => +n.toFixed(5)).join(",");
  }
  return { at, line, select, ground };
}

// A transient target uses the existing canvas. It does not move the camera,
// rewrite the location, load the walk scene or change a saved game.
export function groundPicker(canvas: HTMLCanvasElement, pick: ReturnType<typeof picker>) {
  const mount = el("atlas"),
    overlay = el("groundPicker"),
    pin = el("landingPin"),
    menu = el("landingMenu");
  const land = el<HTMLAnchorElement>("landHere"),
    fly = el<HTMLAnchorElement>("flyHere");
  const hint = el("landingHint");
  let x = 0.5,
    y = 0.5;
  let last: string | undefined | null = null;
  let w0 = 0,
    h0 = 0,
    u0 = 0,
    v0 = 0;
  const active = () => !overlay.hidden;
  function update() {
    if (!active()) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const u = x * w,
      v = y * h;
    const point = pick.ground(u, v);
    if (last !== point) {
      last = point;
      if (point) {
        land.href = "/?land=" + point + editionQuery;
        fly.href = "/?fly=" + point + editionQuery;
      } else {
        land.removeAttribute("href");
        fly.removeAttribute("href");
      }
      hint.textContent = point ? "轻点调整落点，遇阻就近落脚" : "超出地图范围，请重新选点";
    }
    // Camera motion can change the links without moving the controls.
    if (w === w0 && h === h0 && u === u0 && v === v0) return;
    w0 = w;
    h0 = h;
    u0 = u;
    v0 = v;
    pin.style.left = u + "px";
    pin.style.top = v + "px";
    // The stage can be shorter than the screen on a landscape phone.
    // Place the actions on the side with room and keep the target visible.
    const width = menu.offsetWidth,
      height = menu.offsetHeight;
    menu.style.left = Math.max(6, Math.min(w - width - 6, u - width / 2)) + "px";
    const top = v >= height + 39 ? v - height - 33 : v + 22;
    menu.style.top = Math.max(6, Math.min(h - height - 6, top)) + "px";
  }
  function show(px: number, py: number, keyboard = false) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    x = Math.max(0, Math.min(w, px)) / w;
    y = Math.max(0, Math.min(h, py)) / h;
    overlay.hidden = false;
    mount.classList.add("selecting-ground");
    update();
    if (keyboard)
      (land.hasAttribute("href") ? land : el("cancelPoint")).focus({ preventScroll: true });
  }
  function close() {
    if (!active()) return;
    const refocus = overlay.contains(document.activeElement);
    overlay.hidden = true;
    mount.classList.remove("selecting-ground");
    if (refocus) canvas.focus({ preventScroll: true });
  }
  el("cancelPoint").onclick = close;
  function nudge(dx: number, dy: number) {
    if (!active()) return false;
    show(x * canvas.clientWidth + dx * 5, y * canvas.clientHeight + dy * 5);
    return true;
  }
  return { show, active, close, update, nudge };
}
