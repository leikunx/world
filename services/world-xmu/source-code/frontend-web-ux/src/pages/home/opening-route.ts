import type { Character, SaveData } from "../../../../backend-service/save";
import { needsLibrary } from "./library-frame";
import { gateRadius } from "./siming-transfer";

// Shared by the tiny launcher and the actual scene. Don't import the map or
// Three.js here. They can still be downloading when we select the models.
export const spawn = {
  player: { x: -763.11, z: -518.05, yaw: 1.972 },
  car: { x: -759.92, z: -514.71, yaw: 1.972 },
};

export function nearGate(p: { x: number; z: number }) {
  // The library steps now face the gate road, inside the opening radius.
  // Leave room for the camera before handing off to their fitted surface.
  return (
    Math.hypot(p.x - spawn.player.x, p.z - spawn.player.z) < gateRadius - 30 &&
    !needsLibrary(p.x, p.z, 4)
  );
}

// A save retains both poses. While driving the pedestrian is still at
// the last boarding point. On foot the car may be across the campus.
export function subjectOf(state: Pick<SaveData, "player" | "car" | "driving">) {
  return state.driving ? state.car : state.player;
}

function needsStructure(state: SaveData) {
  return (
    state.boating ||
    state.walkLevel !== undefined ||
    state.rooftop ||
    state.bridgeId !== undefined ||
    state.flightY !== undefined ||
    state.onOverpass
  );
}

// Return the active ground position only when a single surface can serve
// the whole opening. Tours and stacked surfaces require the full survey.
export function openingPoint(state: SaveData | null | undefined, tour: boolean) {
  if (tour || (state && needsStructure(state))) return;
  return state ? subjectOf(state) : spawn.player;
}

export const dockModel = "watersports";
export const lanyuGameModel = "lanyu-lite";
export function heroModel(armor: boolean, character: Character = "lanyu", gameLod = false) {
  if (character !== "lanyu") return character;
  if (armor) return "egret";
  return gameLod ? lanyuGameModel : "lanyu";
}
// A direct photo or guided tour can begin anywhere on campus. Both the
// early fetch and the loader must use the same choice of building layers.
export function directView(search: string | URLSearchParams = location.search) {
  const params = new URLSearchParams(search);
  return ["place", "gate", "scene", "college"].some((key) => params.has(key));
}

// Keep the existing four camera key and the five paired photograph views
// ("思源谷 · 水上训练基地") distinct. The map label should reach the former.
export const dockView = "情人谷水上训练基地";
export function viewpointName(search: URLSearchParams) {
  const name = search.get("place");
  // The campus directory uses 雕像 and the paired photographs use 铜像.
  if (name?.startsWith("陈嘉庚雕像")) return name.replace("陈嘉庚雕像", "陈嘉庚铜像");
  switch (name) {
    case "水上运动中心":
    case "思源谷水上运动中心":
    case "水上训练基地":
    case "水上运动基地":
      return dockView;
    default:
      return name;
  }
}

export function dockRequested(search = new URLSearchParams(location.search)) {
  return viewpointName(search) === dockView;
}

// The photo views and boating tour share the same dock model.
export function needsDockModel(search = new URLSearchParams(location.search)) {
  const scene = search.get("scene");
  return (
    dockRequested(search) ||
    search.get("place") === "思源谷 · 水上训练基地" ||
    scene === "water-centre" ||
    scene === "水上运动中心 · 舟艇训练"
  );
}
