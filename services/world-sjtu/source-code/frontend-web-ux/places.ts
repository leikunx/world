import { modelBytes } from "./resources";
import { cell, origin, row } from "../../data/scene.json";
export interface Place {
  id: number;
  key: string;
  source: string;
  name: string;
  x: number;
  y: number;
  z: number;
  width: number;
  door: Pose;
  height: number;
  group: string;
  aliases: string[];
  terms: string;
}
export type Pose = { x: number; y: number; yaw: number; pitch: number };
export type Mode = "walk" | "bike" | "car" | "fly";
export type Saved = Pose & { mode: Mode; third: boolean; altitude: number };
export const SAVE = "world-sjtu:walk:v1";
export const PINS = "world-sjtu:visits:v1";
export const focus = [
  339, 369, 10, 8, 155, 7, 372, 23, 24, 340, 359, 17, 342, 349, 370, 343, 341, 166, 347, 4,
];
export const params = new URLSearchParams(location.search);
// Retain network, device and inspection settings on internal transitions.
// Shared URLs only describe the scene and do not include these flags.
export function routeUrl(path: string) {
  const url = new URL(path, location.href);
  for (const k of ["inspect", "prefetch", "quality"])
    if (params.has(k)) url.searchParams.set(k, params.get(k)!);
  return url.href;
}
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const wrap = (v: number) => Math.atan2(Math.sin(v), Math.cos(v));
export function near(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
export const tile = (x: number, y: number) =>
  Math.floor((x - origin) / cell) + row * Math.floor((y - origin) / cell);
export const area = (key: number) => Math.floor((key % row) / 3) + row * Math.floor(key / row / 3);
export const centre = (key: number) => ({
  x: origin + cell * ((key % row) + 0.5),
  y: origin + cell * (Math.floor(key / row) + 0.5),
});
export function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback;
  }
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function saved(): Saved | undefined {
  const v = read<Saved>(SAVE, undefined);
  if (
    !v ||
    ![v.x, v.y, v.yaw, v.pitch, v.altitude].every(Number.isFinite) ||
    v.x < -1140 ||
    v.x > 1500 ||
    v.y < -740 ||
    v.y > 1270 ||
    v.altitude < 0 ||
    v.altitude > 2000 ||
    Math.abs(v.pitch) > 1.56 ||
    !["walk", "car", "fly", "bike"].includes(v.mode) ||
    typeof v.third !== "boolean"
  )
    return;
  return v;
}
export async function jsonAsset<T>(file: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await modelBytes(file)));
}
export let places: Place[] = [];
export const place = (id: number) => places[id - 1];
export async function loadPlaces() {
  const data =
    await jsonAsset<
      [
        string,
        string,
        string,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        number,
        string,
        string[],
      ][]
    >("places.bin");
  places = data.map(
    ([key, source, name, x, y, z, width, dx, dy, yaw, pitch, height, group, aliases], i) => {
      const id = i + 1;
      const terms = [
        key,
        source,
        name,
        group,
        ...aliases,
        group === "学生公寓" ? "宿舍" : "",
        name.replace("餐饮大楼", "食堂"),
        String(id).padStart(3, "0"),
      ]
        .join(" ")
        .toLowerCase();
      return {
        id,
        key,
        source,
        name,
        x,
        y,
        z,
        width,
        door: { x: dx, y: dy, yaw, pitch },
        height,
        group,
        aliases,
        terms,
      };
    },
  );
}
export function match(input: string | null) {
  if (!input) return;
  const k = input.trim().toLowerCase();
  return (
    places.find(
      (p) =>
        p.key.toLowerCase() === k ||
        p.source.toLowerCase() === k ||
        p.name.toLowerCase() === k ||
        p.aliases.includes(k),
    ) ?? (/^\d+$/.test(k) ? place(Number(k)) : undefined)
  );
}
export function requested() {
  const alias: Record<string, string> = {
    "visit-main": "library",
    "visit-east": "east",
    "visit-lotus": "lotus",
    "visit-market": "w279495029",
    "visit-coffee": "w279302452",
    main: "library",
    south: "south-gate",
    siyuan: "gate",
    east: "east-gate",
  };
  const k = params.get("view") || params.get("gate") || "";
  return (
    match(params.get("place")) ??
    match(alias[k] ?? k.replace(/^visit-/, "")) ??
    (params.has("lake")
      ? place(369)
      : params.has("library")
        ? place(10)
        : params.has("third")
          ? place(8)
          : params.has("west")
            ? place(341)
            : undefined)
  );
}
export function closest(x: number, y: number) {
  let loc = place(339),
    d = Infinity;
  for (const p of places) {
    const r = Math.min(Math.hypot(p.door.x - x, p.door.y - y), Math.hypot(p.x - x, p.y - y));
    if (r < d) {
      loc = p;
      d = r;
    }
  }
  return { loc, d };
}
