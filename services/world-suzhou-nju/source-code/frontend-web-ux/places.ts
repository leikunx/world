import sites from "../../data/places.json";

export type Point = { x: number; z: number };
export type Place = Point & {
  key: string;
  name: string;
  category: string;
  kind?: string;
  w: number;
  d: number;
  angle?: number;
  landing?: Point;
  framing?: { yaw: number; pitch: number };
  aliases?: string;
};
export const eyeLevel = 1.9;
export const spawn = { x: -393, z: 572, yaw: 0, mode: "walk" as const };
export const saveKey = "nju-suzhou:route:v1";
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const bearing = (a: Point, b: Point) => Math.atan2(b.x - a.x, a.z - b.z);
export const inside = (x: number, z: number) => x > -740 && x < 740 && z > -607 && z < 605;
export const modes = { walk: "步行", bike: "骑行", car: "驾驶", fly: "飞行" };
export type Mode = keyof typeof modes;
export type Pose = Point & {
  yaw: number;
  mode: Mode;
  height?: number;
  pitch?: number;
  gliding?: { open: number; sink: number };
};
export function getSaved(): Pose | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(saveKey) ?? "null");
    if (
      s &&
      [s.x, s.z, s.yaw].every(Number.isFinite) &&
      inside(s.x, s.z) &&
      typeof s.mode === "string" &&
      Object.hasOwn(modes, s.mode)
    ) {
      const pose: Pose = { x: s.x, z: s.z, yaw: s.yaw, mode: s.mode };
      if (s.mode === "fly" && Number.isFinite(s.height)) {
        if (Number.isFinite(s.gliding?.open) && Number.isFinite(s.gliding?.sink)) {
          pose.gliding = {
            open: Math.max(0, Math.min(1, s.gliding.open)),
            sink: Math.max(0, Math.min(36, s.gliding.sink)),
          };
        }
        pose.height = Math.max(pose.gliding ? eyeLevel : 8, Math.min(220, s.height));
      }
      if (Number.isFinite(s.pitch)) pose.pitch = Math.max(-1.42, Math.min(1.22, s.pitch));
      return pose;
    }
  } catch {}
}

export function route(url: URL) {
  const query = url.searchParams;
  const mode = query.get("mode")?.toLowerCase();
  const map = url.pathname === "/campus" || /^\/sky[-_]view\/?$/.test(url.pathname);
  const color =
    mode === "sandbox" ||
    mode === "sandsandbox" ||
    (url.pathname === "/campus" && mode !== "whitebox");
  return {
    map,
    color,
    view: query.get("view"),
    place: query.get("place") ?? query.get("site") ?? query.get("building"),
  };
}
export const options: Place[] = sites;
export const landmarks = [
  "24",
  "s11",
  "04",
  "s04",
  "s03",
  "01",
  "02",
  "s02",
  "15",
  "29",
  "s05",
  "43",
  "s06",
  "37",
  "36",
  "s01",
  "40",
  "45",
  "34",
  "33",
].map((key) => options.find((p) => p.key === key)!);
export const places = [...landmarks, ...options.filter((p) => !landmarks.includes(p))];
export function findPlace(raw: string | null) {
  if (!raw) return;
  const term = raw.trim().toLowerCase();
  return (
    places.find((p) => p.key === term || p.name === term || p.aliases?.split(" ").includes(term)) ??
    places.find((p) => term && p.name.startsWith(term))
  );
}
export function searchPlaces(input: string, category = "") {
  const needle = input.trim().toLowerCase().replace(/\s+/g, "");
  return places.filter(
    (p) =>
      (!category || p.category === category) &&
      (p.name + " " + p.key + " " + (p.aliases ?? ""))
        .toLowerCase()
        .replace(/\s+/g, "")
        .includes(needle),
  );
}
export function nearest(at: Point, list: Place[] = landmarks) {
  let closest = list[0],
    dist = Infinity;
  for (const p of list) {
    const d = distance(p.landing ?? p, at);
    if (d < dist) {
      dist = d;
      closest = p;
    }
  }
  return { place: closest, dist };
}
export type Ground = (x: number, z: number) => number | null;
export function approach(p: Place, valid: (x: number, z: number) => boolean) {
  const a = p.angle ?? 0;
  const door = p.landing ?? {
    x: p.x + Math.sin(a) * (p.d / 2 + 8),
    z: p.z + Math.cos(a) * (p.d / 2 + 8),
  };
  const good = (u: Point) => inside(u.x, u.z) && valid(u.x, u.z);
  if (good(door)) return door;
  // Check the other faces before looking further away. Never put a visitor on a roof.
  for (const k of [1, -1, 2]) {
    const angle = a + (k * Math.PI) / 2,
      d = (Math.abs(k) === 1 ? p.w : p.d) / 2 + 7;
    const point = { x: p.x + Math.sin(angle) * d, z: p.z + Math.cos(angle) * d };
    if (good(point)) return point;
  }
  for (let r = 3; r <= 90; r += 3)
    for (let j = 0; j < 16; j++) {
      const t = (j * Math.PI) / 8,
        point = { x: door.x + Math.sin(t) * r, z: door.z + Math.cos(t) * r };
      if (good(point)) return point;
    }
}
export function formatDistance(m: number) {
  return m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
}
