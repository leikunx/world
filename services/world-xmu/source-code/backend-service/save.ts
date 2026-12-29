import {
  type Character,
  type Experience,
  type Styles,
  isCharacter,
  validStyles,
  validProgress,
} from "./characters";
export type { Character } from "./characters";
import { stops, bounds } from "./landmarks";

type Position = { x: number; z: number };
type Pose = Position & { yaw: number };
export const flightCeiling = 650;
export const orbitLimit = 1.56;
export const fallGravity = 9.81;
// Old saves could already have a downward speed of 76 m/s at the ceiling.
// Bound the conserved energy so a resumed descent can always be saved again.
const fallEnergyLimit = 76 ** 2 + 2 * fallGravity * (flightCeiling + 0.15) + 0.01;
export const fallLimit = Math.sqrt(fallEnergyLimit);
// Append only. Car saves use the slug, visiting drivers use a one-based index.
export const carEditions = [
  "astrag",
  "orielle",
  "lyric",
  "kestrel",
  "coralle",
  "auric",
  "gale",
  "rift",
  "zenit",
  "tidal",
  "firecrest",
  "pulsar",
  "alba",
  "sunbay",
  "cove",
  "siren",
  "swift",
  "mist",
  "meridian",
  "nacre",
  "celadon",
  "cedar",
  "arcadia",
  "solis",
] as const;
export type CarEdition = (typeof carEditions)[number];
export type CarModel = "gt3" | "electric" | CarEdition;
function isCarModel(id: unknown): id is CarModel {
  return id === "gt3" || id === "electric" || carEditions.includes(id as CarEdition);
}
export const defaultCarModel: CarModel = "gt3";
// Ground and the entry floor are inferred. Above-grade hints are identifiers,
// never saved altitudes. The Arts plaza is already one level above the drive.
export type InteriorLevel = 2 | 3 | 4 | 5 | 6 | 7 | 8;
export function inArtsBuilding(p: Position) {
  return p.x >= 418 && p.x <= 542 && p.z >= 322 && p.z <= 444;
}
export interface SaveData {
  version: 1;
  player: Pose;
  car: Pose;
  carModel?: CarModel;
  driving: boolean;
  boating?: boolean;
  biking?: boolean;
  // Only a go-around can restore the previous powered mode.
  resumeWing?: boolean;
  rooftop?: boolean;
  walkLevel?: InteriorLevel;
  // Keep v1 outfit and mechSkin independent of newer characters.
  styles?: Styles;
  experiences?: Experience[];
  character?: Character;
  mechSkin?: number;
  outfit?: number;
  daylight?: number;
  afterglow?: true;
  fallSpeed?: number;
  canopyProgress?: number;
  launchTarget?: number;
  approachPoint?: Position;
  onOverpass?: boolean;
  // Identify the span at multi-level crossings. Never trust a saved deck height.
  bridgeId?: number;
  flightY?: number;
  takeoff?: Pose;
  firstPerson?: boolean;
  // The walking view is independent of the vehicle camera flags.
  roomView?: true;
  // Keep car views separate. Older clients reject firstPerson in a car.
  hoodView?: true;
  view: number;
  pitch: number;
  visited: number[];
  furongTunnelCrossed?: true;
}
export interface SaveRecord {
  revision: number;
  state: SaveData | null;
}

function position(p: unknown): p is Position {
  if (!p || typeof p !== "object") return false;
  const pos = p as Position;
  return (
    Number.isFinite(pos.x) &&
    pos.x >= bounds.west &&
    pos.x <= bounds.east &&
    Number.isFinite(pos.z) &&
    pos.z >= bounds.north &&
    pos.z <= bounds.south
  );
}

function pose(p: unknown): p is Pose {
  return position(p) && "yaw" in p && Number.isFinite(p.yaw);
}

export function hasRoomView(s: SaveData) {
  return (
    s.roomView === true &&
    !s.firstPerson &&
    !s.driving &&
    !s.biking &&
    !s.boating &&
    !s.rooftop &&
    !s.onOverpass &&
    s.bridgeId === undefined &&
    s.flightY === undefined
  );
}

export function isSaveData(input: unknown): input is SaveData {
  if (!input || typeof input !== "object") return false;
  const s = input as SaveData;
  return (
    s.version === 1 &&
    pose(s.player) &&
    pose(s.car) &&
    (s.carModel === undefined || isCarModel(s.carModel)) &&
    typeof s.driving === "boolean" &&
    (s.biking === undefined ||
      (typeof s.biking === "boolean" && (!s.biking || (!s.boating && !s.driving)))) &&
    (s.walkLevel === undefined ||
      ((s.walkLevel === 2 ||
        s.walkLevel === 3 ||
        (Number.isInteger(s.walkLevel) &&
          s.walkLevel >= 4 &&
          s.walkLevel <= 8 &&
          inArtsBuilding(s.player))) &&
        !s.driving &&
        !s.biking &&
        !s.boating &&
        !s.rooftop &&
        !s.onOverpass &&
        s.bridgeId === undefined &&
        s.flightY === undefined)) &&
    (s.rooftop === undefined ||
      (s.rooftop === true &&
        !s.driving &&
        !s.biking &&
        !s.boating &&
        !s.onOverpass &&
        (s.flightY === undefined ||
          (s.fallSpeed !== undefined && s.approachPoint !== undefined)))) &&
    (s.resumeWing === undefined ||
      (s.resumeWing === true && !s.biking && s.fallSpeed !== undefined)) &&
    (s.character === undefined || isCharacter(s.character)) &&
    (s.styles === undefined || validStyles(s.styles)) &&
    (s.experiences === undefined || validProgress(s.experiences)) &&
    (s.mechSkin === undefined || [0, 1, 2].includes(s.mechSkin)) &&
    (s.outfit === undefined || [0, 1, 2].includes(s.outfit)) &&
    (s.daylight === undefined || [0, 1, 2, 3].includes(s.daylight)) &&
    (s.afterglow === undefined || (s.afterglow === true && s.daylight === 1)) &&
    (s.firstPerson === undefined || typeof s.firstPerson === "boolean") &&
    (s.roomView === undefined || hasRoomView(s)) &&
    (s.hoodView === undefined || (s.hoodView === true && s.driving)) &&
    (s.boating === undefined || typeof s.boating === "boolean") &&
    (!s.boating || (!s.driving && !s.onOverpass && s.flightY === undefined)) &&
    (s.fallSpeed === undefined ||
      (s.flightY !== undefined &&
        Number.isFinite(s.fallSpeed) &&
        s.fallSpeed >= 0 &&
        s.fallSpeed <= fallLimit &&
        s.fallSpeed ** 2 + 2 * fallGravity * (s.flightY + 0.15) <= fallEnergyLimit)) &&
    (s.launchTarget === undefined ||
      (s.flightY !== undefined &&
        s.fallSpeed === undefined &&
        Number.isFinite(s.launchTarget) &&
        s.launchTarget > s.flightY &&
        s.launchTarget <= flightCeiling)) &&
    (s.canopyProgress === undefined ||
      (s.fallSpeed !== undefined &&
        Number.isFinite(s.canopyProgress) &&
        s.canopyProgress >= 0 &&
        s.canopyProgress <= 1)) &&
    (s.approachPoint === undefined ||
      (s.fallSpeed !== undefined &&
        position(s.approachPoint) &&
        Math.hypot(s.approachPoint.x - s.player.x, s.approachPoint.z - s.player.z) <= 80.001)) &&
    (s.onOverpass === undefined || typeof s.onOverpass === "boolean") &&
    (s.bridgeId === undefined ||
      (Number.isSafeInteger(s.bridgeId) &&
        s.bridgeId > 0 &&
        !s.biking &&
        !s.boating &&
        !s.driving &&
        !s.rooftop &&
        (s.flightY === undefined
          ? s.onOverpass === true
          : s.fallSpeed !== undefined && s.approachPoint !== undefined))) &&
    Number.isFinite(s.view) &&
    Number.isFinite(s.pitch) &&
    (s.flightY === undefined
      ? (!s.firstPerson || (!s.driving && (!!s.biking || !!s.boating))) &&
        s.takeoff === undefined &&
        s.pitch >= -0.7 &&
        s.pitch <= 0.85
      : !s.driving &&
        !s.onOverpass &&
        (s.takeoff === undefined || pose(s.takeoff)) &&
        (s.firstPerson === undefined || typeof s.firstPerson === "boolean") &&
        Number.isFinite(s.flightY) &&
        // The sea is 15 cm below the map datum during takeoff and final approach.
        s.flightY >= (s.fallSpeed === undefined && s.launchTarget === undefined ? 0 : -0.15) &&
        s.flightY <= flightCeiling &&
        Math.abs(s.pitch) <= orbitLimit) &&
    (s.furongTunnelCrossed === undefined || s.furongTunnelCrossed === true) &&
    Array.isArray(s.visited) &&
    s.visited.length <= stops.length &&
    new Set(s.visited).size === s.visited.length &&
    s.visited.every((i) => Number.isInteger(i) && i >= 0 && i < stops.length)
  );
}
