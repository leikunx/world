import { placeDirectory, type PlaceEntry, type Point } from "@libraries/campus-ui/places";
import sites from "../../data/places.json";

export { bearing, distance, type Point } from "@libraries/campus-ui/places";
export type Place = PlaceEntry & {
  kind?: string;
  framing?: { yaw: number; pitch: number };
};
export const eyeLevel = 1.9;
export const spawn = { x: -393, z: 572, yaw: 0, mode: "walk" as const };
export const saveKey = "nju-suzhou:route:v1";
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

export const { findPlace, searchPlaces, nearest, approach } = placeDirectory(
  places,
  landmarks,
  inside,
);
export type Ground = (x: number, z: number) => number | null;
export function formatDistance(m: number) {
  return m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
}
