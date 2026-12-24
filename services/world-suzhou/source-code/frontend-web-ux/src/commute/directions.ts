import type * as T from "three";
import type { Place, Pose } from "../geography";
import { delta } from "./routes";

export type Hooks = {
  canvas: HTMLCanvasElement;
  scene: T.Scene;
  material: T.Material;
  p: Pose;
  active(): boolean;
  aerial(): boolean;
  invalidate(): void;
  reset(): void;
  release(): void;
  ground(x: number, z: number, under?: boolean): number;
  loaded(x: number, z: number): boolean;
  look(p: Pose, yaw: number, pitch: number): void;
  move(p: Pose, forward: number, side: number, distance: number): void;
  drive(dt: number, forward: number, side: number, boost: boolean): boolean;
  travel(place: Place, signal: AbortSignal): Promise<void>;
  notice(s: string): void;
};
export const el = (id: string) => document.getElementById(id) as HTMLButtonElement;
export const metres = (m: number) =>
  m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.round(m) + " m";
export type Show = (
  stage: string,
  title: string,
  note: string,
  label: string,
  click: () => void,
  angle?: number,
  alt?: string,
  second?: () => void,
  disabled?: boolean,
) => void;
export function directions(h: Hooks) {
  const { canvas, p } = h;
  let action = () => {},
    alternate = () => {},
    last = "";
  const strip = document.createElement("section");
  strip.id = "directions";
  strip.setAttribute("aria-label", "通勤指引");
  strip.hidden = true;
  strip.innerHTML =
    '<div id="trip-arrow" aria-hidden="true">↑</div><div id="trip-info"><strong></strong><span></span></div><button id="trip-action"></button><button id="trip-other" hidden></button>';
  document.body.append(strip);
  const header = strip.querySelector("strong")!,
    sub = strip.querySelector("span")!;
  const button = el("trip-action"),
    other = el("trip-other"),
    arrow = el("trip-arrow");
  const show: Show = (stage, title, note, label, click, angle, alt, second, disabled = false) => {
    action = click;
    alternate = second ?? (() => {});
    const key = [stage, title, note, label, alt, angle === undefined, disabled].join("|");
    if (last !== key || strip.hidden) {
      last = key;
      strip.hidden = false;
      header.textContent = title;
      sub.textContent = note;
      button.textContent = label;
      button.disabled = !label || disabled;
      button.hidden = !label;
      other.hidden = !alt;
      other.disabled = disabled;
      other.textContent = alt ?? "";
      strip.dataset.stage = canvas.dataset.stage = stage;
      arrow.hidden = angle === undefined;
    }
    if (angle !== undefined) arrow.style.transform = "rotate(" + delta(angle - p.yaw) + "rad)";
  };
  const press = () => {
    if (h.active() && !strip.hidden && !button.disabled) action();
  };
  button.onclick = press;
  other.onclick = () => {
    if (h.active() && !strip.hidden && !other.hidden && !other.disabled) alternate();
  };
  return {
    strip,
    show,
    press,
    hide() {
      strip.hidden = true;
      delete canvas.dataset.stage;
    },
  };
}
export function clearPin() {
  const url = new URL(location.href);
  if (url.pathname === "/" && (url.searchParams.has("place") || url.searchParams.has("at"))) {
    for (const key of ["place", "at", "side", "view"]) url.searchParams.delete(key);
    history.replaceState(null, "", url);
  }
}
