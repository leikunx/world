import * as T from "three";
import { boundary, inside, theta } from "../site";
import { lionPlinth, forecourtStones } from "../fixtures";
import { extent } from "../district/extent";
import type { Landmark, Topic } from "./catalog";

export type Preset = "overview" | "plan" | "arrival";
export interface Pose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  span: number;
}
const clamp = T.MathUtils.clamp;
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const maxPitch = Math.PI / 2;
const limits = boundary.map(([x, z]) => new T.Vector3(x, 0, z));
const edges = limits.slice(1).map((p, i) => new T.Line3(limits[i]!, p));
const shape = limits.flatMap((p) => [p.clone().setY(-6), p.clone().setY(23)]);
export const defaults: Pose = { x: 0, y: 0, z: 0, yaw: 0.45, pitch: 0.78, span: 430 };

const { left, top, right, bottom } = extent;
const districtShape = [
  [left, top],
  [right, top],
  [right, bottom],
  [left, bottom],
].flatMap(([x, z]) => [new T.Vector3(x, -6, z), new T.Vector3(x, 66, z)]);
const carvings = [
  lionPlinth(-1).frame,
  lionPlinth(1).frame,
  ...forecourtStones.map((s) => s.frame),
];
// Ease back to the campus zoom limit when panning away from a small carving.
function minimumSpan({ x, z }: Pose) {
  let best = 18;
  for (const [a, b] of carvings) best = Math.min(best, Math.max(5, Math.hypot(x - a, z - b)));
  return best;
}
function constrain(pose: Pose, district = false) {
  pose.yaw = turn(pose.yaw);
  pose.pitch = clamp(pose.pitch, 0.24, maxPitch);
  pose.span = clamp(pose.span, minimumSpan(pose), district ? 4500 : 750);
  pose.y = clamp(pose.y, 0, 26);
  if (district) {
    pose.x = clamp(pose.x, left + 5, right - 5);
    pose.z = clamp(pose.z, top + 5, bottom - 5);
    return;
  }
  if (inside(pose.x, pose.z, boundary)) return;
  // The gate's stone seats stand on the street side of the OSM line.
  // The camera centre must survive sharing and reloading either close-up.
  const [x, z] = lionPlinth(pose.z < -34 ? -1 : 1).frame;
  if (Math.hypot(pose.x - x, pose.z - z) < 0.9) return;
  const p = new T.Vector3(pose.x, 0, pose.z),
    v = new T.Vector3();
  let distance = Infinity;
  for (const edge of edges) {
    edge.closestPointToPoint(p, true, v);
    const d = v.distanceToSquared(p);
    if (d < distance) {
      distance = d;
      pose.x = v.x;
      pose.z = v.z;
    }
  }
}

// Bound shared links as carefully as live gestures. The grid yaw includes
// the survey rotation, so geographic north stays vertical in the plan view.
export function readPose(value: string | null, district = false): Pose | undefined {
  if (!value || value.length > 100) return;
  const a = value.split(",");
  if (
    a.length !== 6 ||
    a.some((n) => !n.trim() || !Number.isFinite(+n) || Math.abs(+n) > (district ? 4500 : 1000))
  )
    return;
  const [x, y, z, yaw, pitch, span] = a.map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const pose = { x, y, z, yaw, pitch, span };
  constrain(pose, district);
  return pose;
}
export function serialize(p: Pose) {
  return [p.x, p.y, p.z, p.yaw, p.pitch, p.span].map((n) => +n.toFixed(5)).join(",");
}

// The walking direction alone cannot frame small landmarks in an
// orthographic view. Look past neighbouring roofs and into entrance courts.
// These bearings never move a visitor, an anchor or a saved manual camera.
type Framing = readonly [yaw: number, pitch: number, span: number, y: number, dx?: number];
const frames: Partial<Record<string, readonly Framing[]>> = {
  chuci: [
    [1.285, 0.55, 18, 3.5],
    [-0.84, 1.12, 23, 4],
    [1.8, 0.64, 21, 3],
  ],
  academicians: [
    [0.27, 1.125, 39, 1.45],
    [-1.17, 0.85, 28, 1.5, -5.5],
    [0.69, 1.06, 21, 1.6, 11.1],
  ],
  taibai: [[0.61, 1.3, 49, 1, -3.25]],
  "lakeside-steps": [[1.38, 0.61, 22, 1.45]],
  passage: [[Math.PI / 2, 0.26, 35, 5.5, 6]],
  book: [[1.19, 0.36, 18, 1.6]],
  "gate-lions": [
    [1.39, 0.28, 5.75, 1.3],
    [0.88, 0.34, 6.35, 1.4],
    [1.76, 0.28, 5.75, 1.3],
  ],
  "motto-stone": [
    [0.08, 0.44, 8.65, 1.2],
    [0.48, 0.46, 9.3, 1.2],
    [-0.47, 0.47, 9.2, 1.2],
  ],
  "history-stone": [
    [1.27, 0.31, 7.1, 1.35],
    [0.89, 0.36, 7.8, 1.35],
    [2.11, 0.43, 7.8, 1.35],
  ],
  "virtue-stone": [
    [1.87, 0.36, 7.6, 1.05],
    [1.01, 0.68, 8.7, 1.05],
    [2.23, 0.39, 8.7, 1.05],
  ],
  poem: [[-1.42, 1.07, 32, 1.05]],
  "arts-path": [[1.76, 1.16, 38, 0.46]],
  "sizhen-link": [[-1.97, 1.18, 32, 1.7]],
  "lab-west": [[-1.49, 1.33, 43, 0.1]],
  "hall-staff": [[-2.98, 1.1, 27, 2.5]],
  "hall-dorm-north": [[-1.41, 0.64, 28, 2.5]],
  "hall-dorm-middle": [[-2.84, 1.07, 34, 2.5]],
  "hall-dorm-south": [[-2.89, 0.81, 34, 2.5]],
};
export function viewpoint(l: Landmark, index: number, topic?: Topic): Pose {
  if (topic) {
    const {
      target: [x, y, z],
      yaw,
      pitch,
      span,
    } = topic;
    return { x, y, z, yaw, pitch, span };
  }
  const [x, height, z] = index === 2 && l.alternate ? l.alternate.pin : l.place.pin;
  const shot = frames[l.place.id]?.[index];
  if (shot) {
    const [yaw, pitch, span, y, dx = 0] = shot;
    return { x: x + dx, y, z, yaw, pitch, span };
  }
  const [eyeX, eyeZ] = l.viewpoints[index]!;
  const pitch =
    l.category === "校门"
      ? 0.4
      : l.category === "园景"
        ? 0.8
        : l.category === "场馆" && l.span > 115
          ? 0.97
          : 0.57;
  const pose = {
    x,
    y: height * 0.46,
    z,
    yaw: Math.atan2(eyeX - x, eyeZ - z),
    pitch: pitch + (index === 1 ? 0.23 : index === 2 ? 0.1 : 0),
    span: l.span,
  };
  constrain(pose, l.area === "周边街区");
  // Straight paths can have three collinear approaches. Preserve the
  // difference between the low, high and opposite overviews.
  if (l.category === "道路" && l.area !== "周边街区")
    pose.pitch = index === 0 ? 0.88 : index === 1 ? 1.19 : 1.01;
  else if (l.category === "道路") pose.pitch = Math.max(0.88, pose.pitch);
  return pose;
}

export function lens(canvas: HTMLCanvasElement, card: HTMLElement) {
  const view = new T.OrthographicCamera(-300, 300, 300, -300, 1, 7100);
  let w = 1,
    h = 1,
    cx = 0,
    cy = 0,
    reach = 1;
  const pose = { ...defaults };
  const v = new T.Vector3();
  let fitted: Preset | undefined;
  let district = false;
  // This is the shared east-gate composition. The orthographic lens already
  // fits the viewport, so phone rotation must not replace the selected pose.
  function arrival(): Pose {
    return { x: 79.83258, y: 0, z: -43.53431, yaw: 2.15196, pitch: 0.47407, span: 245.0464 };
  }
  function fit(plan: boolean): Pose {
    const narrow = w < 0.86 * h;
    const yaw = plan ? theta : district ? 0.24 : narrow ? 0.95 : 0.435,
      pitch = plan ? maxPitch : district ? (narrow ? 1.23 : 0.91) : narrow ? 1.12 : 0.758;
    const inverse = new T.Quaternion().setFromEuler(new T.Euler(-pitch, yaw, 0, "YXZ")).invert();
    const box = new T.Box3();
    for (const pt of district ? districtShape : shape)
      box.expandByPoint(v.copy(pt).applyQuaternion(inverse));
    const size = box.getSize(new T.Vector3());
    const center = box.getCenter(v);
    const a = center.x,
      b = -center.y / Math.sin(pitch);
    const x = Math.cos(yaw) * a + Math.sin(yaw) * b,
      z = Math.cos(yaw) * b - Math.sin(yaw) * a;
    const maxW = w * (w < 640 ? 0.955 : 0.845);
    const maxH =
      sky && narrow && h > 540
        ? Math.max(h * 0.47, h - 310)
        : h * (narrow ? 0.75 : h < 405 ? (sky ? 0.79 : 0.94) : 0.9);
    return { x, y: 0, z, yaw, pitch, span: reach * Math.max(size.x / maxW, size.y / maxH) };
  }
  const sky = ["/sky-view", "/sky_view"].includes(globalThis.location?.pathname ?? "");
  function resize() {
    w = Math.max(1, canvas.clientWidth);
    h = Math.max(1, canvas.clientHeight);
    const active = !card.hidden;
    const vertical = matchMedia("(max-width:700px) and (min-height:541px)").matches;
    const wide = w > 700 && innerHeight > 540;
    let x0 = 0,
      x1 = w,
      top = 0,
      bottom = h;
    if (active && vertical) {
      top = 60;
      bottom = h - Math.min(card.offsetHeight + 16, h * 0.44);
      x1 -= 34;
    } else if (active) {
      x0 = Math.min(card.offsetWidth + 22, w * 0.4);
      x1 -= wide ? 74 : 43;
      top = wide ? 70 : 24;
    } else if (vertical) {
      top = Math.max(64, Math.min(94, h * 0.15));
      bottom -= 65;
    } else if (wide) {
      top = 31;
      bottom -= 12;
      x0 = Math.min(w * 0.095, 140);
    } else if (w > h * 1.45) {
      x0 = Math.min(w * 0.16, 143);
    }
    if (sky) {
      if (vertical) {
        top = active ? 105 : 133;
        bottom = h - (active ? card.offsetHeight + 26 : 155);
        x1 = w;
      } else if (!active) {
        x0 = 0;
        x1 = w;
        top = 0;
        bottom = h;
      }
    }
    cx = (x0 + x1) / 2;
    cy = (top + bottom) / 2;
    reach = Math.max(85, Math.min(x1 - x0, bottom - top));
    if (fitted) Object.assign(pose, fitted === "arrival" ? arrival() : fit(fitted === "plan"));
  }
  function apply(p: Pose, auto?: typeof fitted) {
    fitted = auto;
    Object.assign(pose, p);
    constrain(pose, district || p.span > 750);
  }
  function update() {
    const { x, y, z, yaw, pitch, span } = pose;
    const metres = span / reach;
    view.left = -cx * metres;
    view.right = (w - cx) * metres;
    view.top = cy * metres;
    view.bottom = (cy - h) * metres;
    view.rotation.set(-pitch, yaw, 0, "YXZ");
    view.position
      .set(0, 0, 3400)
      .applyQuaternion(view.quaternion)
      .add(v.set(x, y, z));
    view.updateProjectionMatrix();
    view.updateMatrixWorld();
    return view;
  }
  function orbit(dx: number, dy: number) {
    fitted = undefined;
    pose.yaw = turn(pose.yaw + dx);
    pose.pitch = clamp(pose.pitch + dy, 0.24, maxPitch);
  }
  function adjust(factor: number, px = cx, py = cy, dx = 0, dy = 0) {
    fitted = undefined;
    const old = pose.span / reach;
    pose.span = clamp(pose.span / factor, minimumSpan(pose), 4500);
    const difference = old - pose.span / reach;
    const a = (px - cx) * difference - dx * old;
    const b = ((py - cy) * difference - dy * old) / Math.sin(pose.pitch);
    const s = Math.sin(pose.yaw),
      c = Math.cos(pose.yaw);
    pose.x += c * a + s * b;
    pose.z += c * b - s * a;
    constrain(pose, true);
  }
  function bearing() {
    const a = pose.yaw - theta;
    return Math.atan2(Math.sin(a), Math.cos(a) * Math.sin(pose.pitch));
  }
  return {
    view,
    setDistrict(value: boolean) {
      district = value;
    },
    resize,
    fit,
    arrival,
    apply,
    pose,
    update,
    orbit,
    north() {
      fitted = undefined;
      pose.yaw = theta;
    },
    adjust,
    bearing,
    pixels: () => reach / pose.span,
    center: () => ({ cx, cy }),
    fitted: () => fitted,
    project: (p: T.Vector3) => {
      v.copy(p).project(view);
      return { x: ((v.x + 1) * w) / 2, y: ((1 - v.y) * h) / 2 };
    },
  };
}
export type Lens = ReturnType<typeof lens>;
