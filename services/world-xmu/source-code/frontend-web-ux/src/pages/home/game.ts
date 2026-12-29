import type { StampBook } from "./stamp-book";
import { ExteriorDiscovery } from "./exterior-discovery";
import { haiyunRoomAt, haiyunRoomDoorAt, haiyunLibraryLook } from "./haiyun-rooms";
import { chemistryLinkRecovery } from "./chemistry-link-status";
import { atSanjiaPlaza } from "./sanjia-plaza-location";
import { sanjiaPlazaStopId } from "./sanjia-plaza";
import type { Floor, Support, WalkSurfaces } from "./walk-surfaces";
import { stairCameraHeight } from "./stair-profile";
import { subjectOf } from "./opening-route";
import { DriveMotion } from "./drive-motion";
import { BoardFlightMotion, type BoardFlightState } from "./board-flight-motion";
import { plazaBikeYaw, savedPlazaView } from "./chen-plaza";
import type { Crowd } from "./crowd";
import type { Character } from "../../../../backend-service/save";
import { type Experience, type Styles, seriesOf } from "../../../../backend-service/characters";
import { suitClock } from "./ironman-motion";
import { characterForSave, defaultCharacter, defaultOutfit, egret, outfitForSave } from "./outfits";
import type { BridgeContact, BridgeDecks } from "./bridge-decks";
import type { BaichengWalk } from "./baicheng-walk";
import { nearbyObstacles } from "./obstacle-grid";
import { library, libraryHeight } from "./library-steps";
import { stairSurface } from "./hillside-steps";
import { kindergartenSurface, onEntranceSteps } from "./kindergarten-steps";
import { pathHeight, trailLevels } from "./reservoir-path";
import { furongLaunch, isFurongWater, nearFurong } from "./shore-boarding";
import {
  platformHeading,
  dockHeight,
  mooringBlocked,
  wasOnOldDock,
  atDockShelter,
} from "./training-dock";
import { FurongTunnelProgress, furongTunnelLandmarkId } from "./tunnel-progress";
import { furongWaterRestBlocked, furongWaterRestSeat } from "./tunnel-bench-plan";
import { terrainHeight, tunnelFloor, inPassage, tunnelYaw, tunnelZ, slopeAlong } from "./relief";
import {
  elevation,
  wasInletSpur,
  changedBeach,
  distanceToSegment,
  edgeDistance,
  furong,
  furongIslands,
  onIsland,
  inside,
  mainland,
  wasSurveyCutWater,
  lakeLevel,
  reservoir,
  spawn,
  underBridge,
  underLingyun,
  waterHeight,
  type Outline,
} from "./geography";
import {
  stops,
  bounds,
  nanputuoApproach,
  nanputuoIndex,
  haiyunStudentApproach,
  haiyunStudentIndex,
} from "../../../../backend-service/landmarks";
import {
  defaultCarModel,
  fallGravity,
  flightCeiling,
  hasRoomView,
  type CarModel,
  type SaveData,
} from "../../../../backend-service/save";
import { boxesOverlap, carBounds, cars, type VehicleBox } from "./cars";
export { stops };
export type Point = { x: number; z: number };
type LandingTarget = Point & { freePin?: boolean };
export type WalkTarget = Point & {
  floor?: Floor;
  surface?: "ground" | "bore";
  name: string;
  key?: string;
  entrance?: Point;
  // A survey outline can guide the view without implying a known entrance.
  outlineCenter?: Point;
  // A point of interest can lie along the path past an unnamed building.
  lookAt?: Point;
  arrivalHint?: string;
  // A bus stop may have less room to turn than a normal walk target.
  waitingRadius?: number;
  // At these meeting points, framing is a separate opt-in action.
  manualEntrance?: boolean;
  pitch?: number;
  // An outdoor stop for a facility with no playable interior.
  outside?: string;
  reference?: { label: string; hint: string; hostKey?: string; hideStamp?: boolean };
  next?: { name: string; start: () => void };
};
export type Obstacle = Point & {
  w: number;
  d: number;
  height: number;
  outline?: Outline;
  newFootprint?: boolean;
  vehicleBox?: VehicleBox;
  wall?: boolean;
  gateLeaf?: boolean;
  retainingWall?: boolean;
  // One top in world metres on both sides of a vertical terrain cut.
  wallTop?: number;
  // A projecting part can leave space below its underside.
  wallBottom?: number;
};
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const stampRadius = (id: number) =>
  id === 0 ? 10 : id === 4 || id === 5 ? 45 : id === 1 ? 14 : 21;
export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const approach = (a: number, b: number, delta: number) => a + clamp(b - a, -delta, delta);
const footSpeed = (sprint: boolean) => (sprint ? 10 : 4.35);
// Keep the wall test and the slide on the same line, even at very small timesteps.
const tunnelClearance = 3.54;
// Broad-phase bound of the longest four-door, including walking clearance.
const carRadius = Math.hypot(1.57, 2.87);
const frontAxle = 0.78;
const forkLevels = trailLevels(terrainHeight);
export function groundLevel(x: number, z: number, smooth = false) {
  const deck = dockHeight(x, z);
  if (deck !== undefined) return lakeLevel + 0.018 + deck;
  const stair = libraryHeight(x, z, smooth);
  if (stair !== undefined) return stair;
  const ground = kindergartenSurface(x, z, terrainHeight(x, z));
  const dais = elevation(x, z, ground, smooth);
  if (dais > 0) return ground + dais;
  return stairSurface(x, z, pathHeight(x, z, ground, forkLevels), smooth);
}

export class Game {
  readonly exteriorDiscovery = new ExteriorDiscovery();
  crowd?: Crowd;
  // Passenger journeys use the coach deck even above elevated roads.
  // Only the last safe walking or driving position is saved during a ride.
  passengerY?: number;
  // A concert seat is inside a solid row. Keep the original aisle and
  // walking level for standing up, saving and reloading the session.
  private aisle?: {
    player: typeof spawn.player;
    view: number;
    pitch: number;
    height: number;
    roomView: boolean;
    saveWalkingView: boolean;
  };
  get seated() {
    return !!this.aisle;
  }
  occupy(
    chair: Point & { y: number; yaw: number; rememberWalkingView?: boolean },
    view: number,
    pitch: number,
  ) {
    if (!this.seated && !this.walkingOnGround) return;
    this.aisle ??= {
      player: { ...this.player },
      view: this.view,
      pitch: this.pitch,
      height: chair.y,
      roomView: this.roomView,
      // Reload resumes on the aisle. Keep its eligible walking view, never
      // a temporary seat camera, when the seating activity requests it.
      saveWalkingView: !!chair.rememberWalkingView && this.roomView && this.canPersistRoomView,
    };
    this.aisle.height = chair.y;
    this.player = { x: chair.x, z: chair.z, yaw: -chair.yaw };
    this.view = view;
    this.pitch = pitch;
    this.closeCamera = true;
    this.speed = this.steer = this.stride = 0;
  }
  standUp() {
    if (!this.aisle) return;
    this.player = this.aisle.player;
    this.view = this.aisle.view;
    this.pitch = this.aisle.pitch;
    this.roomView = this.aisle.roomView;
    this.closeCamera = false;
    this.aisle = undefined;
    this.relocations++;
  }
  walks?: WalkSurfaces;
  private storey: Floor = 0;
  get footSupport() {
    if (
      this.seated ||
      !this.walks ||
      this.passengerY !== undefined ||
      this.flying ||
      this.onRoof ||
      this.boating ||
      this.driving ||
      this.biking ||
      this.onBridge ||
      this.underground
    )
      return;
    return this.walks.sample(this.player.x, this.player.z, this.storey);
  }
  player = { ...spawn.player };
  car = { ...spawn.car };
  carModel: CarModel = defaultCarModel;
  driving = false;
  biking = false;
  boosted = false;
  character: Character = defaultCharacter;
  mechSkin = 0;
  // Passport rewards never change the legacy save format.
  rewardFinish = 0;
  waterPass?: Pick<StampBook, "paddle">;
  get paddle() {
    // Timed outings use identical equipment for every competitor.
    return this.boating && !this.onOuting ? this.waterPass?.paddle : undefined;
  }
  waveAt = -Infinity;
  outfit: number = defaultOutfit;
  styles: Styles = {};
  experiences: Experience[] = [];
  // The simulation owns the gesture so a paused render loop or a first-person
  // camera can never make the suit finish before (or after) the launch.
  readonly armor = suitClock();
  preparingFlight = false;
  get canChangeArmor() {
    return (
      this.character === "ironman" &&
      !this.flying &&
      !this.driving &&
      !this.seated &&
      this.passengerY === undefined &&
      !this.onOuting
    );
  }
  syncArmor(snap = false) {
    if (snap || this.character !== "ironman") this.preparingFlight = false;
    if (this.character !== "ironman") return;
    if (this.flying && !this.biking && this.styles.ironman !== 1) this.styles.ironman = 1;
    this.armor.set(this.styles.ironman === 1, snap);
  }
  toggleArmor() {
    if (!this.canChangeArmor) return;
    this.preparingFlight = false;
    this.syncArmor();
    this.styles.ironman = this.armor.forward ? 0 : 1;
    this.syncArmor();
    return this.armor.forward ? "正在着甲" : "正在解除战甲";
  }
  get flightName() {
    if (this.character === "ironman") return "红金战甲";
    return {
      jet: "喷气背包",
      mech: this.character === "changfeng" ? "长风机甲" : "凛翎机甲",
      sword: "御剑",
      fox: "折扇",
      night: "黑翼",
      sea: "浪板",
    }[seriesOf[this.character]];
  }
  private get launchMessage() {
    return this.character === "changfeng" ? "长风双引擎启动" : this.flightName + "启动";
  }
  daylight = 0;
  toggleBike(steering = false) {
    if (this.seated) return "请先起身";
    if (this.driving) return "请先下车";
    if (this.boating) return "靠岸后可骑摩托";
    if (this.falling) return "请先重新腾云";
    if (this.onRoof) return "屋顶只能步行或腾云";
    if (this.indoorRoom) return "室内请步行，走到门外可骑车";
    if (this.footSupport) return "请走到室外平地再骑车";
    if (this.onBridge) return this.bridgeName + "请步行通过";
    if (!this.biking && !this.flying) {
      const { x, z, yaw } = this.player;
      if (this.blocked(x + frontAxle * Math.sin(yaw), z - frontAxle * Math.cos(yaw), yaw)) {
        const along = steering ? undefined : plazaBikeYaw(this, frontAxle);
        if (along === undefined) return "前轮放不下，转向再骑";
        this.player.yaw = along;
      }
    }
    this.biking = !this.biking;
    this.preparingFlight = false;
    if (this.flying && !this.biking) this.syncArmor(true);
    this.boardMotion.reset();
    this.inflation = 0;
    // Movement is camera-relative in all four modes. Turning the camera to
    // the rider here would apply the same stick angle a second time.
    this.stride = 0;
    if (!this.flying) {
      this.firstPerson = false;
      if (!this.biking) this.speed = Math.min(this.speed, footSpeed(this.boosted));
      // Ease only the pitch while moving. Respect an explicit look gesture.
      this.arrivalView = this.speed > 0.1;
      if (!this.arrivalView && this.manualView <= 0) this.pitch = this.biking ? 0.16 : 0.025;
    }
    return this.flying
      ? this.biking
        ? "飞翼已展开"
        : this.launchMessage
      : this.biking
        ? "骑行中 · 腾云展开飞翼"
        : "已收起摩托";
  }
  private boatY?: number;
  private fallSpeed?: number;
  private resumeWing = false;
  // Radians about the pilot's local right axis, independent of camera pitch.
  flightTilt = 0;
  private readonly boardMotion = new BoardFlightMotion();
  private get ridingBoard() {
    return (
      this.flying &&
      !this.falling &&
      !this.biking &&
      this.launchSpeed === undefined &&
      seriesOf[this.character] === "sea"
    );
  }
  get boardFlight(): BoardFlightState | undefined {
    return this.ridingBoard ? this.boardMotion : undefined;
  }
  // The same damped inputs move the harness and the touchdown point.
  glideRight = 0;
  glideForward = 0;
  get boating() {
    return this.boatY !== undefined;
  }
  get falling() {
    return this.fallSpeed !== undefined;
  }
  private flightY?: number;
  private launchTarget = 0;
  private launchSpeed?: number;
  private approachPoint?: Point;
  private inflation = 0;
  // The canopy displays descent independently of the two powered flight modes.
  // Its lines go slack for a moment after touchdown as the fabric folds.
  get canopy() {
    const t = this.inflation;
    return t * t * (3 - 2 * t);
  }
  get touchdownClearance() {
    if (!this.falling) return Infinity;
    const { x, z } = this.approachPoint ?? this.player;
    const surface =
      this.bridge?.y ??
      this.roofY ??
      (this.approachPoint ? this.landingGround(x, z) : waterHeight(x, z));
    return surface === undefined ? Infinity : Math.max(0, this.height - surface);
  }
  private takeoff = { ...spawn.player };
  firstPerson = false;
  // Walking eye level can continue outdoors after leaving an interior.
  roomView = false;
  private get canPersistRoomView() {
    return this.walkingOnGround && !this.onOverpass && !this.firstPerson && !this.onOuting;
  }
  get indoorRoom() {
    const { x, z } = this.player;
    if (x < 1044 || x > 1294 || z < -477 || z > -270 || !this.walkingOnGround) return;
    return haiyunRoomAt(x, z, this.height);
  }
  get dismountHint() {
    if (!this.biking || this.flying) return;
    const { x, z } = this.player;
    const entry = haiyunRoomDoorAt(x, z, this.height);
    if (entry) return "请先下车 · 步行进入" + entry.room.name;
  }
  get canWalkView() {
    // A walking camera is a player choice, independent of the current
    // perspective, room boundary and temporary camera collision response.
    return this.walkingOnGround;
  }
  hoodView = false;
  changeView() {
    if (this.driving) {
      this.hoodView = !this.hoodView;
      this.recenter();
    } else if (this.flying || this.biking || this.boating) this.firstPerson = !this.firstPerson;
    else if (this.canWalkView) {
      this.roomView = !this.roomView;
      if (this.roomView) {
        const { x, z } = this.player;
        const aim = haiyunLibraryLook(x, z, this.height, this.view);
        if (aim) {
          this.view = aim.view;
          this.pitch = aim.pitch;
          this.manualView = 1.8;
        }
      }
    }
  }
  // Temporary camera clearance, never part of the saved control mode.
  closeCamera = false;
  roofHeight?: (x: number, z: number) => number;
  // Only the roof flag is serialized. The surface is re-sampled from the
  // current building mesh both during a saved glide and after touchdown.
  roofSurface?: (x: number, z: number, requireClearance?: boolean) => number | undefined;
  private roofY?: number;
  get onRoof() {
    return this.roofY !== undefined && !this.flying;
  }
  get approachingRoof() {
    return this.roofY !== undefined && this.falling;
  }
  get flying() {
    return this.flightY !== undefined;
  }
  get inMotion() {
    return (
      this.speed !== 0 ||
      this.falling ||
      this.canopy > 0 ||
      (this.ridingBoard && this.boardMotion.settling) ||
      (this.flying && (this.launchSpeed !== undefined || this.launchTarget > this.height))
    );
  }
  speed = 0;
  stride = 0;
  steer = 0;
  readonly drive = new DriveMotion();
  wheel = 0;
  view = spawn.player.yaw;
  pitch = 0.025;
  manualView = 0;
  relocations = 0;
  // Filled only by an actual successful map arrival, not a hover or trial.
  stampArrival?: string | number;

  private arrivalView:
    | boolean
    | (Point & { yaw: number })
    | { lookAt: Point; offset: number; pitch: number; bore: boolean } = false;
  get framingArrival() {
    return typeof this.arrivalView === "object";
  }
  visited = new Set<number>();
  private readonly tunnelProgress = new FurongTunnelProgress();
  get furongTunnelCrossed() {
    return this.tunnelProgress.completed;
  }
  // Append static footprints or replace the array when swapping districts.
  obstacles: Obstacle[] = [];
  walls: Outline[] = [];
  // Local area names and map shading are independent of the numbered
  // landmarks. Adding a site must not renumber a player's discoveries.
  areas: {
    name: string;
    en: string;
    outline: Outline;
    color?: string;
    holes?: Outline[];
    rebuilt?: boolean;
    specificLocation?: boolean;
  }[] = [];
  kerbHeight?: (x: number, z: number) => number | undefined;
  pavementHeight(x: number, z: number) {
    return this.kerbHeight?.(x, z) ?? this.walks?.pavingHeight(x, z);
  }
  coachBlocksCar?: (x: number, z: number, yaw: number, model: CarModel) => boolean;
  busAt?: (x: number, z: number, r: number, height: number) => boolean;
  passingBus?: (
    x: number,
    y: number,
    z: number,
    fx: number,
    fz: number,
    rise: number,
    ideal: number,
  ) => number;
  // During streaming the player may turn, climb and retreat even if the
  // next road is not loaded yet. No restriction after the district swap.
  canTravel?: (p: Point) => boolean;
  // Pure bounds check, unlike canTravel which can also request a destination.
  loadedAt?: (p: Point) => boolean;
  requestRoofs?: () => boolean;
  get subject() {
    return subjectOf(this);
  }
  // The walk graph includes the tunnel but not elevated decks or rooftops.
  get walkingOnGround() {
    return (
      !this.seated &&
      this.passengerY === undefined &&
      !this.flying &&
      !this.driving &&
      !this.boating &&
      !this.biking &&
      !this.onBridge &&
      !this.onRoof
    );
  }
  get underground() {
    return (
      this.passengerY === undefined &&
      !this.flying &&
      !this.onRoof &&
      !this.driving &&
      inPassage(this.player.x, this.player.z) &&
      !this.onOverpass
    );
  }
  // Keep the existing flag for the tunnel crossing and the curved stair.
  // Multi-level interchanges also need the identity of the current span.
  onOverpass = false;
  footbridge?: BaichengWalk;
  bridges?: BridgeDecks;
  private bridge?: BridgeContact;
  get onBridge() {
    return this.onOverpass && (!!this.bridge || this.onFootbridge);
  }
  get bridgeName() {
    return this.bridge?.span?.name ?? "白城天桥";
  }
  get approachingBridge() {
    return this.falling && !!this.bridge;
  }
  get waitingForBus() {
    if (!this.bridge || !this.falling || !this.busAt) return false;
    const { x, z } = this.approachPoint!;
    return this.busAt(x, z, 0.42, this.bridge.y - terrainHeight(x, z));
  }
  // Once the lane is clear, let the driver brake for the landing spot
  // before the pilot enters the coach's vertical envelope.
  get trafficHeight() {
    return this.approachingBridge && !this.waitingForBus ? this.bridge!.y : this.height;
  }
  get overBridge() {
    return this.flying && !this.falling && !!this.bridgeTarget();
  }
  get onFootbridge() {
    return (
      this.onOverpass &&
      !this.bridge &&
      !this.driving &&
      !!this.footbridge?.deck(this.player.x, this.player.z)
    );
  }
  // A camera must stay on the current storey even over another staircase.
  // Never use this value to choose collisions, vehicles, saves or a floor.
  walkCameraHeight(support = this.footSupport) {
    const { x, z } = this.player;
    if (support) return stairCameraHeight(support, x, z);
    if (this.walkingOnGround && !this.underground)
      return this.pavementHeight(x, z) ?? groundLevel(x, z, true);
    if (this.onFootbridge) {
      const bridge = this.footbridge!;
      return bridge.level(bridge.deck(x, z)!.t);
    }
    return this.height;
  }
  get height() {
    if (this.aisle) return this.aisle.height;
    if (this.passengerY !== undefined) return this.passengerY;
    const { x, z } = this.subject;
    if (this.flightY !== undefined) return this.flightY;
    if (this.roofY !== undefined) return this.roofY;
    if (this.boatY !== undefined) return this.boatY;
    if (this.bridge) return this.bridge.y;
    if (this.onOverpass && !this.driving) {
      const deck = this.footbridge?.deck(x, z);
      if (deck) return deck.y;
    }
    if (this.underground) return tunnelFloor;
    return this.footSupport?.y ?? this.pavementHeight(x, z) ?? groundLevel(x, z);
  }
  get canEnter() {
    if (
      this.flying ||
      this.onRoof ||
      this.boating ||
      this.underground ||
      this.biking ||
      this.footSupport ||
      this.onBridge
    )
      return false;
    return distance(this.player, this.car) < 4.95 && this.doorPath(this.player, this.car);
  }
  // A clear landing across a thin fence does not make a usable door.
  // Apply the same segment check when getting in and stepping out.
  private doorPath(from: Point, to: Point) {
    const steps = Math.ceil(distance(from, to) / 0.29);
    for (let i = 1; i < steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const z = from.z + ((to.z - from.z) * i) / steps;
      if (this.hitsObstacle(x, z, 0.164, 0)) return false;
    }
    return true;
  }

  landmarkDistance(id: number, point: Point = this.subject) {
    if (id !== 1) return distance(point, stops[id]!);
    const { x, z } = point;
    let nearest = edgeDistance(furong, x, z);
    for (const island of furongIslands) nearest = Math.min(nearest, edgeDistance(island, x, z));
    return nearest;
  }
  areaAt(x: number, z: number) {
    return this.areas.find(
      (area) => inside(area.outline, x, z) && !area.holes?.some((ring) => inside(ring, x, z)),
    );
  }
  nearest(unvisited = false) {
    let best = Infinity,
      id = -1;
    stops.forEach((_, i) => {
      if (unvisited && this.visited.has(i)) return;
      const d = this.landmarkDistance(i);
      if (d < best) {
        best = d;
        id = i;
      }
    });
    return id;
  }

  solid(x: number, z: number, r: number, height = 0) {
    return this.collides(x, z, r, height, false);
  }
  private collides(
    x: number,
    z: number,
    r: number,
    height: number,
    allowWater: boolean,
    driving = this.driving,
  ) {
    if (this.busAt?.(x, z, r, height)) return true;
    if (height === 0) {
      if ((this.biking || driving) && !this.flying && x > 1044 && z < -270 && haiyunRoomAt(x, z))
        return true;
      if (this.footbridge?.obstructs(x, z, r)) return true;
      if (this.walks?.nearby(x, z)) {
        const deck = this.walks.sample(x, z);
        if ((driving || this.biking) && deck) return true;
        if (driving || this.biking) {
          const y = groundLevel(x, z);
          if (this.walks.blocked(x, z, y + 0.04, y + 1.8, r)) return true;
        }
      }
      if (driving && onEntranceSteps(x, z, r)) return true;
      if (mooringBlocked(x, z, r) || (driving && dockHeight(x, z) !== undefined)) return true;
      if (
        driving &&
        Math.abs(x - library.x) < library.halfWidth + r &&
        z > library.z &&
        z < library.z + library.lower.first + r
      )
        return true;
      if (
        x < bounds.west + r ||
        x > bounds.east - r ||
        z < bounds.north + r ||
        z > bounds.south - r ||
        (!allowWater && !inside(mainland, x, z))
      )
        return true;
    }
    return this.hitsObstacle(x, z, r, height, allowWater);
  }
  private hitsObstacle(x: number, z: number, r: number, height: number, allowWater = false) {
    return nearbyObstacles(this.obstacles, x, z, r).some((b) => {
      if (Math.abs(x - b.x) > b.w / 2 + r || Math.abs(z - b.z) > b.d / 2 + r) return false;
      if (b.wallTop === undefined) {
        if (b.height <= height) return false;
      } else if (height > 0 || b.wallBottom !== undefined) {
        const ground = terrainHeight(x, z);
        if (height > 0) {
          const y = ground + height;
          if (y >= b.wallTop || (b.wallBottom !== undefined && y <= b.wallBottom)) return false;
        } else if (
          b.wallBottom !== undefined &&
          (b.wallTop <= ground + 0.04 || b.wallBottom >= ground + 1.78)
        ) {
          return false;
        }
      }
      // Only the two lake polygons created by ground() are traversable.
      if (b.outline === reservoir && dockHeight(x, z) !== undefined) return false;
      if (allowWater && b.height === 0.01 && (b.outline === furong || b.outline === reservoir))
        return false;
      if (b.outline && onIsland(b.outline, x, z, r)) return false;
      return !b.outline || inside(b.outline, x, z) || edgeDistance(b.outline, x, z) < r;
    });
  }
  touchesCar(x: number, z: number, margin = 0, model = this.carModel) {
    const { footWidth: carHalfWidth, footHalf: carHalfLength } = carBounds(model);
    const dx = x - this.car.x,
      dz = z - this.car.z,
      c = Math.cos(this.car.yaw),
      s = Math.sin(this.car.yaw);
    return (
      Math.abs(dx * c + dz * s) < carHalfWidth + margin &&
      Math.abs(dx * s - dz * c) < carHalfLength + margin
    );
  }
  private blocked(x: number, z: number, yaw: number, relocating = false) {
    // The two tunnels cross in plan. Only entering a Furong portal changes levels.
    if (!relocating && this.underground) {
      return (
        x >= -198.4 &&
        x <= 805.4 &&
        (Math.abs(z - tunnelZ(x)) > tunnelClearance || furongWaterRestBlocked(x, z))
      );
    }
    if (relocating && !this.driving && inPassage(x, z) && Math.abs(x - 187) >= 8)
      return Math.abs(z - tunnelZ(x)) > tunnelClearance || furongWaterRestBlocked(x, z);
    if (inPassage(x, z, 1.1) && (x < -195 || x > 802)) {
      if (this.driving || Math.abs(z - tunnelZ(x)) > 3.55) return true;
    }
    if (!this.driving) return this.collides(x, z, 0.34, 0, !relocating) || this.touchesCar(x, z);
    return this.carBlocked(x, z, yaw, this.carModel);
  }

  canPark(model: CarModel) {
    const { x, z, yaw } = this.car;
    return (
      !this.touchesCar(this.player.x, this.player.z, 0, model) && !this.carBlocked(x, z, yaw, model)
    );
  }

  private carBlocked(x: number, z: number, yaw: number, model: CarModel) {
    if (this.coachBlocksCar?.(x, z, yaw, model)) return true;
    // When browsing on foot, still check the new car as a vehicle.
    return this.carHits(x, z, yaw, model, (u, v, r) => this.collides(u, v, r, 0, false, true));
  }

  // Driving, checking a new selection and recovering a previously valid
  // parking space must inspect exactly the same bumpers and corners.
  private carHits(
    x: number,
    z: number,
    yaw: number,
    model: CarModel,
    hit: (u: number, v: number, r: number) => boolean,
  ) {
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw);
    // Narrow new fixtures can slip between the legacy bumper discs.
    // Use the full catalogue envelope and allow for the projecting trim.
    for (const b of nearbyObstacles(this.obstacles, x, z, 3)) {
      if (!b.vehicleBox) continue;
      const { half, width } = cars[model].bounds;
      if (boxesOverlap({ dx, dz, half, width }, b.vehicleBox, b.x - x, b.z - z, 0.03)) return true;
    }
    if (model === "gt3" || model === "electric") {
      for (const offset of [-1.18, 0, 1.18]) {
        if (hit(x + dx * offset, z + dz * offset, 1.05)) return true;
      }
      return false;
    }
    const { half, width } = carBounds(model);
    if (hit(x, z, width)) return true;
    // Five discs span the cabin up to the mirrors. Smaller discs at the
    // four corners follow the narrower bumper and steered front tyres.
    for (const sign of [-1, 1]) {
      const a = (half - width) * sign;
      if (hit(x + dx * a * 0.5, z + dz * a * 0.5, width)) return true;
      if (hit(x + dx * a, z + dz * a, width)) return true;
      const corner = 0.52;
      const reach = (half - corner) * sign;
      const offset = width - corner - 0.1;
      if (
        hit(x + dx * reach - dz * offset, z + dz * reach + dx * offset, corner) ||
        hit(x + dx * reach + dz * offset, z + dz * reach - dx * offset, corner)
      )
        return true;
    }
    return false;
  }

  private travelBlocked(x: number, z: number, yaw: number) {
    return (
      (!this.boating && !this.driving && isFurongWater(x, z) && !this.underground) ||
      this.blocked(x, z, yaw)
    );
  }

  // Test the same patch of ground used by footsteps and bike wheels.
  clearFootstep(x: number, z: number) {
    return (
      !this.travelBlocked(x, z, this.player.yaw) &&
      (!this.walks || this.walkingLevel(x, z) !== undefined)
    );
  }

  private exitPoint({ x, z }: Point, yaw: number, steppingOut = false) {
    const dx = Math.sin(yaw),
      dz = -Math.cos(yaw);
    let fallback: Point | undefined;
    // A door can open beside a pillar yet leave no room for the next
    // step. Prefer the other door or the nose when the pavement ends.
    for (const [side, ahead] of [
      [-1.85, 0],
      [1.85, 0],
      [0, 3],
      [0, -3],
    ] as const) {
      const px = x - dz * side + dx * ahead;
      const pz = z + dx * side + dz * ahead;
      if (this.solid(px, pz, 0.4) || !this.doorPath({ x: px, z: pz }, { x, z })) continue;
      // A map preview only needs a viable position. Passing people must
      // never change where a teleport lands or invalidate a saved car.
      if (!steppingOut) return { x: px, z: pz };
      if (this.crowd?.people.some((p) => !p.tunnel && (p.x - px) ** 2 + (p.z - pz) ** 2 < 0.7 ** 2))
        continue;
      fallback ??= { x: px, z: pz };
      if (ahead < 0) continue;
      let clear = true;
      for (let d = 0.35; d <= 1.8; d += 0.35) {
        if (this.solid(px + dx * d, pz + dz * d, 0.38)) {
          clear = false;
          break;
        }
      }
      if (
        clear &&
        !this.crowd?.people.some((p) => {
          if (p.tunnel) return false;
          const u = p.x - px,
            v = p.z - pz;
          const along = u * dx + v * dz;
          return along > 0 && along < 2.5 && Math.abs(v * dx - u * dz) < 0.82;
        })
      )
        return { x: px, z: pz };
    }
    return fallback;
  }

  // A single centre hit could be the tip of a spire. Require support under
  // both feet, allowing pitched tile faces but excluding unsupported edges.
  private roofSupport(x: number, z: number) {
    const surface = this.roofSurface;
    if (!surface || x < bounds.west || x > bounds.east || z < bounds.north || z > bounds.south)
      return;
    const y = surface(x, z, true);
    if (y === undefined || y <= groundLevel(x, z) + 1.8 || y >= flightCeiling - 2) return;
    if (
      this.walks?.roofFloor(x, z, y) !== undefined &&
      this.walks.blocked(x, z, y + 0.04, flightCeiling, 0.34)
    )
      return;
    for (const d of [-0.22, 0.22]) {
      const a = surface(x + d, z);
      const b = surface(x, z + d);
      if (a === undefined || b === undefined || Math.abs(y - a) > 0.34 || Math.abs(y - b) > 0.34)
        return;
    }
    return y;
  }

  private standOnRoof(y: number) {
    const { x, z } = this.player;
    const floor = this.walks?.roofFloor(x, z, y);
    this.storey = floor ?? 0;
    this.roofY = floor === undefined ? y : undefined;
  }

  get overRoof() {
    if (!this.flying || this.falling) return false;
    return !!this.roofLanding();
  }

  private roofLanding() {
    const p = this.player;
    const top = this.roofSurface?.(p.x, p.z);
    // Do not pull a street landing sideways onto a neighbouring building.
    if (top === undefined || top > this.height || top <= groundLevel(p.x, p.z) + 1.8) return;
    for (let ring = 0; ring <= 10; ring++) {
      const steps = ring ? 12 : 1;
      for (let i = 0; i < steps; i++) {
        const a = this.view + (2 * Math.PI * i) / steps;
        const x = p.x + ring * 0.35 * Math.cos(a);
        const z = p.z + ring * 0.35 * Math.sin(a);
        const y = this.roofSupport(x, z);
        if (
          y !== undefined &&
          y <= this.height &&
          (ring === 0 || this.airFloor(x, z) <= this.height)
        )
          return { point: { x, z }, y };
      }
    }
  }

  // Use the actual edge of the viaduct. Before its collision data is
  // available the first section of the curved staircase stays protected.
  private coveredStair(x: number, z: number, stair: { t: number; y: number }) {
    return this.bridges?.blocked(x, z, stair.y + 0.3) ?? stair.t < 0.24;
  }
  private bridgeLanding(x: number, z: number) {
    const stair = this.footbridge?.deck(x, z, 0.82);
    // The north flight runs under the viaduct. Always land on the upper
    // surface, never through its floor or just inside a guard rail.
    const deck =
      stair && !this.coveredStair(x, z, stair)
        ? { id: this.footbridge!.id, y: stair.y }
        : this.bridges?.sample(x, z);
    if (!deck) return;
    // The conservative flight grid includes the empty corners of rotated
    // buildings. Test actual roof triangles before rejecting a touchdown.
    const roof = this.roofSurface ? this.roofSurface(x, z) : this.roofHeight?.(x, z);
    if (
      (roof !== undefined && roof > deck.y + 0.3) ||
      this.hitsObstacle(x, z, 0.34, Math.max(0.05, deck.y - terrainHeight(x, z)))
    )
      return;
    return deck;
  }
  private bridgeTarget() {
    const { x, z } = this.player;
    const deck = this.bridgeLanding(x, z);
    if (deck && deck.y <= this.height) return { deck, point: { x, z } };
    // A pilot over a railing can still set both feet down just inside.
    // Never pull a flight above the adjacent water or road onto a bridge.
    if (
      !(this.footbridge?.deck(x, z, 1.27) || this.bridges?.blocked(x, z, -Infinity)) ||
      this.height < this.airFloor(x, z)
    )
      return;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const point = { x: x + 0.65 * Math.sin(angle), z: z + 0.65 * Math.cos(angle) };
      const safe = this.bridgeLanding(point.x, point.z);
      if (
        safe &&
        safe.y + 0.4 < this.height &&
        !this.bridges?.blocked(x, z, safe.y + 0.35) &&
        this.airFloor(point.x, point.z) <= this.height
      )
        return { deck: safe, point };
    }
  }

  private standOnBridge(deck: BridgeContact) {
    this.onOverpass = true;
    // Stair movement already tracks the exact tread via onOverpass.
    this.bridge = deck.span ? deck : undefined;
  }

  private clearLanding(x: number, z: number, yaw: number, surfaceOnly: boolean, fromAir: boolean) {
    if (waterHeight(x, z) !== undefined) return false;
    if (surfaceOnly && inPassage(x, z, 1.1) && Math.abs(x - 187) >= 8) return false;
    if (this.blocked(x, z, yaw, true)) return false;
    if (this.walks?.nearby(x, z)) {
      const floor = this.walks.sample(x, z);
      const y = floor?.y ?? groundLevel(x, z);
      if (this.walks.blocked(x, z, y + 0.04, y + 1.78, 0.34)) return false;
    }
    // A path under a cornice or viaduct may be walkable but unsafe for vertical descent.
    if (
      fromAir &&
      (underBridge(x, z) ||
        this.bridges?.blocked(x, z, -Infinity) ||
        (this.roofHeight?.(x, z) ?? 0) > groundLevel(x, z) + 1.2)
    )
      return false;
    return !this.driving || !!this.exitPoint({ x, z }, yaw);
  }

  private landing(
    point: LandingTarget,
    yaw: number,
    surfaceOnly = false,
    fromAir = false,
    avoid?: Point,
  ) {
    if (!Number.isFinite(point.x) || !Number.isFinite(point.z) || !Number.isFinite(yaw)) return;
    // Try the exact position first, then sample concentric rings. Cap the
    // search so a click far out at sea cannot redirect across the campus.
    for (let radius = 0; radius <= 80; radius += radius < 8 ? 0.5 : 2) {
      const steps = radius ? Math.min(40, 8 + Math.ceil(radius * 2)) : 1;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2 + radius;
        const x = point.x + radius * Math.cos(a);
        const z = point.z + radius * Math.sin(a);
        // Leave room for the pedestrian when relocating a parked car.
        if (avoid && Math.hypot(x - avoid.x, z - avoid.z) < 3) continue;
        // The flat map cannot select a storey. Keep an unlabelled click on
        // outdoor ground, while guided walks and saved interiors stay exact.
        if (point.freePin && this.walks?.sample(x, z)?.floor) continue;
        if (this.clearLanding(x, z, yaw, surfaceOnly, fromAir)) return { x, z, yaw };
      }
    }
  }
  // A footpath arrival leaves the car where it was. A failed search
  // must not change the player, current vehicle, or the saved position.
  walkTo(point: Point, yaw: number, pitch?: number) {
    const driving = this.driving;
    this.driving = false;
    if (this.teleport(point, yaw, pitch)) {
      if (pitch !== undefined) this.arrivalView = { ...this.player };
      return true;
    }
    this.driving = driving;
    return false;
  }
  // Preview a click by the gate without changing the current vehicle or
  // position. A blocked pin can resolve to ground outside the loaded area.
  teleportLanding(point: LandingTarget, yaw: number) {
    return this.landing(point, yaw);
  }
  teleport(point: LandingTarget, yaw = this.subject.yaw, pitch?: number, level?: Floor) {
    // Only guided walking stops may request a storey. Refuse a missing or
    // occupied deck without resetting the player's vehicle, altitude or pose.
    if (level) {
      const { x, z } = point;
      const deck = this.walks?.sample(x, z, level);
      if (
        this.driving ||
        !Number.isFinite(yaw) ||
        !deck ||
        deck.floor !== level ||
        this.walks!.blocked(x, z, deck.y + 0.04, deck.y + 1.78, 0.34) ||
        this.solid(x, z, 0.34)
      )
        return false;
    }
    const landing = level ? { x: point.x, z: point.z, yaw } : this.teleportLanding(point, yaw);
    if (!landing) return false;
    this.cancelFlight();
    this.storey = level ?? 0;
    this.biking = this.boosted = false;
    this.boatY = undefined;
    if (!this.driving) this.hoodView = false;
    Object.assign(this.subject, landing);
    this.onOverpass = inPassage(landing.x, landing.z) && Math.abs(landing.x - 187) < 8;
    this.drive.reset();
    this.speed = this.steer = this.stride = this.wheel = 0;
    this.recenter();
    this.arrivalView = pitch !== undefined;
    if (pitch !== undefined) this.pitch = pitch;
    this.relocations++;
    this.discover();
    return true;
  }
  private cancelFlight(pack = false) {
    this.preparingFlight = false;
    if (this.character === "ironman" && this.flying && !this.biking) {
      this.styles.ironman = 0;
      this.armor.set(false);
    }
    this.standUp();
    this.roomView = false;
    this.storey = 0;
    this.flightY = this.roofY = this.bridge = undefined;
    this.resumeWing = false;
    this.glideRight = this.glideForward = this.flightTilt = 0;
    this.boardMotion.reset();
    this.fallSpeed = undefined;
    this.firstPerson = false;
    this.launchTarget = 0;
    this.launchSpeed = this.approachPoint = undefined;
    if (!pack) this.inflation = 0;
  }

  get flightBlockedReason() {
    if (this.seated) return "请先起身";
    if (this.driving) return "请先下车再腾云";
    if (this.indoorRoom) return "室内请步行，走到门外可腾云";
    if (
      this.underground ||
      (!this.flying && !this.onRoof && underLingyun(this.player.x, this.player.z))
    )
      return "请走出隧道再腾云";
    const support = this.footSupport;
    if (support && (support.floor || support.deck.roof)) {
      const { x, z } = this.player;
      if (
        this.walks?.roofFloor(x, z, support.y) === undefined ||
        Math.abs((this.roofSupport(x, z) ?? Infinity) - support.y) >= 0.04
      ) {
        const dining = this.areas.some((a) => a.name.endsWith("餐厅") && inside(a.outline, x, z));
        return dining ? "请先离开楼梯或餐厅再腾云" : "请走到室外无遮挡处再腾云";
      }
    }
    if (!this.flying) {
      const { x, z } = this.player;
      const stair = this.footbridge?.deck(x, z, 1.67);
      if (
        stair && !this.bridge
          ? !this.onFootbridge || this.coveredStair(x, z, stair)
          : this.bridges?.blocked(x, z, this.height + 0.3)
      )
        return "请先走出桥下再腾云";
    }
  }

  toggleFlight() {
    if (this.preparingFlight) {
      this.preparingFlight = false;
      return "已取消起飞";
    }
    const blocked = this.flightBlockedReason;
    if (blocked) return blocked;
    if (this.falling) {
      // Re-engage only the original powered vehicle. Accelerate smoothly even
      // when a last-second go-around begins below normal flight clearance.
      this.fallSpeed = this.approachPoint = this.roofY = this.bridge = undefined;
      this.glideRight = this.glideForward = 0;
      this.biking = this.resumeWing;
      this.resumeWing = false;
      this.inflation = 0;
      const floor = this.airFloor(this.player.x, this.player.z);
      if (this.height < floor) {
        this.takeoff = { ...this.player };
        this.launchSpeed = 0;
      }
      this.launchTarget = Math.max(this.height, floor) + 4;
      this.speed = 0;
      this.relocations++;
      return "已重新腾云";
    }
    if (this.flying) {
      const bridge = this.bridgeTarget();
      if (bridge) {
        const { deck, point } = bridge;
        if (this.height <= deck.y + 0.02) {
          this.cancelFlight();
          this.standOnBridge(deck);
          this.pitch = clamp(this.pitch, -0.7, 0.85);
          this.relocations++;
          return "已取消起飞";
        }
        this.bridge = deck;
        this.beginLanding(point);
        return "正在滑翔至桥面";
      }
      const roof = this.roofLanding();
      if (roof) {
        if (this.height <= roof.y + 0.02) {
          this.cancelFlight();
          this.standOnRoof(roof.y);
          this.pitch = clamp(this.pitch, -0.7, 0.85);
          this.relocations++;
          return "已取消起飞";
        }
        this.roofY = roof.y;
        this.beginLanding(roof.point);
        return "正在滑翔至屋顶";
      }
      if (this.waterBelow() !== undefined) {
        this.beginLanding();
        return "正在落向水面";
      }
      const target = this.landing(this.player, this.view, true, true);
      if (!target) return "上方有遮挡，请移至空地降落";
      const offset = distance(this.player, target);
      if (!offset && this.height <= this.landingGround(target.x, target.z) + 0.02) {
        this.cancelFlight();
        this.onOverpass = inPassage(target.x, target.z);
        this.pitch = clamp(this.pitch, -0.7, 0.85);
        this.relocations++;
        return "已取消起飞";
      }
      // A clear, level approach carries the pilot forward, even from hover.
      // Narrow decks, islands and water keep their exact touchdown point.
      if (!offset && !this.preciseApproach()) {
        const y = this.landingGround(target.x, target.z);
        const available = Math.max(0, this.height - y - 3);
        const run = Math.min(
          5,
          2.4 + this.speed * 0.1,
          available * (0.13 + Math.min(0.1, this.speed * 0.004)),
        );
        for (let d = 0.3; d <= run; d += 0.3) {
          const x = this.player.x + Math.sin(this.player.yaw) * d;
          const z = this.player.z - Math.cos(this.player.yaw) * d;
          if (
            Math.abs(this.landingGround(x, z) - y) > 0.2 ||
            !this.clearLanding(x, z, this.view, true, true) ||
            this.airFloor(x, z) > y + 2.8
          )
            break;
          target.x = x;
          target.z = z;
        }
      }
      this.beginLanding(target);
      return offset > 1 ? "滑翔至附近空地降落" : "正在滑翔降落";
    }
    if (this.character === "ironman" && !this.biking && !this.onOuting) {
      this.syncArmor();
      this.styles.ironman = 1;
      this.armor.set(true);
      if (this.armor.changing) {
        this.preparingFlight = true;
        return "着甲后自动腾云 · 再按可取消";
      }
    }
    this.takeoff = { ...this.player };
    const floor = Math.max(this.height + 1.8, this.airFloor(this.player.x, this.player.z));
    const support = this.footSupport;
    // Only an ordinary moving ground launch can carry momentum. A precise
    // takeoff stays directly over its roof, deck, island or water surface.
    if (
      this.onRoof ||
      support?.floor ||
      support?.deck.roof ||
      this.onOverpass ||
      this.boating ||
      this.preciseApproach()
    )
      this.speed = 0;
    this.flightY = this.height;
    this.storey = 0;
    this.roomView = false;
    this.roofY = this.bridge = undefined;
    this.launchSpeed = this.inflation = 0;
    this.boatY = undefined;
    this.launchTarget = floor + 16;
    this.onOverpass = false;
    this.arrivalView = false;
    this.stride = 0;
    this.manualView = 0;
    this.relocations++;
    if (this.biking) return "飞翼已展开 · 松开即可悬停";
    return this.launchMessage + " · 松开即可悬停";
  }

  private preciseApproach() {
    const { x, z } = this.player;
    return (
      dockHeight(x, z) !== undefined || onIsland(furong, x, z) || waterHeight(x, z) !== undefined
    );
  }

  private beginLanding(target?: Point) {
    // Reveal the opening canopy even when the pilot was in the cockpit.
    // The camera eases back, and the perspective button remains available.
    this.firstPerson = false;
    this.resumeWing = this.biking;
    this.biking = false;
    if (this.resumeWing) this.syncArmor(true);
    this.launchSpeed = undefined;
    this.launchTarget = this.speed = this.inflation = 0;
    this.boardMotion.reset();
    // Apply the downward push once when the pilot starts a landing.
    this.fallSpeed = 7.5;
    this.approachPoint = target;
    this.boosted = false;
    this.relocations++;
  }

  private waterBelow(x = this.player.x, z = this.player.z) {
    const y = waterHeight(x, z);
    if (
      y === undefined ||
      underBridge(x, z) ||
      this.bridges?.blocked(x, z, -Infinity) ||
      this.blocked(x, z, this.player.yaw) ||
      (this.roofHeight?.(x, z) ?? 0) > y + 1
    )
      return;
    return y;
  }

  private steerCanopy(dt: number, lateral: number, forward: number) {
    // Use camera axes for the stick as well as the keyboard. A small dead
    // zone leaves a neutral stick on the original automatic approach.
    const length = Math.hypot(lateral, forward);
    const gain = length > 0.08 ? clamp((length - 0.08) / 0.92, 0, 1) / length : 0;
    const clearance = this.touchdownClearance;
    const authority = this.canopy * clamp((clearance - 0.45) / 2.65, 0, 1);
    const response = 1 - Math.exp(-dt * (gain ? 7.5 : 11));
    this.glideRight += (lateral * gain * authority - this.glideRight) * response;
    this.glideForward += (forward * gain * authority - this.glideForward) * response;
    const strength = Math.hypot(this.glideRight, this.glideForward);
    if (strength < 0.001 || clearance < 0.45 || dt <= 0) return 0;
    const p = this.player;
    const sin = Math.sin(this.view),
      cos = Math.cos(this.view);
    const speed = 6.8;
    const x = p.x + dt * speed * (cos * this.glideRight + sin * this.glideForward);
    const z = p.z + dt * speed * (sin * this.glideRight - cos * this.glideForward);
    if (this.canTravel && !this.canTravel({ x, z })) return 0;

    // The saved destination must be valid even if the player releases now.
    // A roof approach stays supported by both feet up to the final flare.
    // At an obstruction keep the last safe target, including escape paths
    // already chosen while opening over a gate or a bridge.
    const deck = this.approachingRoof ? undefined : this.bridgeLanding(x, z);
    if (this.bridge && (!deck || Math.abs(deck.y - this.bridge.y) > 0.4)) return 0;
    const roof = deck ? undefined : this.roofSupport(x, z);
    let water: number | undefined;
    if (this.approachingRoof && (roof === undefined || Math.abs(roof - this.roofY!) > 0.4))
      return 0;
    if (!deck && roof === undefined) {
      water = this.waterBelow(x, z);
      if (water === undefined && !this.clearLanding(x, z, this.view, true, true)) {
        // The clearance zone extends beyond the rails. Only cross it
        // towards an actual supported target, high enough to clear the deck.
        if (underBridge(x, z) && this.height >= this.airFloor(x, z)) {
          for (let d = 0.3; d <= 3.1; d += 0.3) {
            const u = x + ((x - p.x) * d) / (dt * speed * strength);
            const v = z + ((z - p.z) * d) / (dt * speed * strength);
            const safe = this.bridgeLanding(u, v);
            if (
              !safe ||
              this.height < this.airFloor(u, v) ||
              (this.canTravel && !this.canTravel({ x: u, z: v }))
            )
              continue;
            this.bridge = safe;
            this.approachPoint = { x: u, z: v };
            break;
          }
        }
        return 0;
      }
    }
    const floor = deck?.y ?? roof ?? water ?? this.landingGround(x, z);
    if (floor + 0.4 > this.height) return 0;
    if (deck && floor + 4.5 > this.height && this.busAt?.(x, z, 0.42, floor - terrainHeight(x, z)))
      return 0;
    p.x = x;
    p.z = z;
    this.bridge = deck;
    this.roofY = roof;
    this.approachPoint = water === undefined ? { x, z } : undefined;
    return speed * strength;
  }

  private landingGround(x: number, z: number) {
    return this.walks?.sample(x, z)?.y ?? this.pavementHeight(x, z) ?? groundLevel(x, z);
  }

  private descentSupport(
    x: number,
    z: number,
  ): { y: number; deck?: BridgeContact; roof?: true; water?: true } | undefined {
    if (this.bridge) {
      const deck = this.bridgeLanding(x, z);
      if (deck?.id === this.bridge.id) return { y: deck.y, deck };
    }
    if (this.roofY !== undefined) {
      const y = this.roofSupport(x, z);
      if (y !== undefined) return { y, roof: true };
    }
    if (this.clearLanding(x, z, this.view, true, true)) return { y: this.landingGround(x, z) };
    const y = this.waterBelow(x, z);
    if (y !== undefined) return { y, water: true };
  }

  private descend(dt: number, lateral: number, forward: number) {
    const p = this.player;
    const drift = this.steerCanopy(dt, lateral, forward);
    const target = this.approachPoint;
    let support = this.descentSupport(p.x, p.z);
    if (!target && !support) {
      // A new obstruction can invalidate a landing over water.
      this.toggleFlight();
      return -1;
    }
    p.yaw += angleDiff(this.view, p.yaw) * (1 - Math.exp(-4 * dt));
    const y = this.height;
    const fallSpeed = this.fallSpeed!;
    const nextSpeed = fallSpeed + fallGravity * dt;
    const drop = ((fallSpeed + nextSpeed) / 2) * dt;
    const offset = target ? distance(p, target) : 0;
    if (target && offset > 0 && dt > 0) {
      // Keep the gentle forward lead on an unobstructed approach. Use the
      // actual support under the moving pilot, including below flight clearance.
      const gap = this.touchdownClearance;
      const glide =
        gap > 3 && offset <= (gap - 3) * 0.32 && this.airFloor(p.x, p.z) < y - gap + 3
          ? Math.max(0.2, (nextSpeed * offset) / (gap - 3))
          : 16;
      this.speed = approach(this.speed, Math.min(glide, Math.sqrt(32 * offset)), 18 * dt);
      const move = offset <= 0.001 ? offset : Math.min(offset, dt * this.speed);
      const samples = Math.ceil(move / 0.24);
      const startX = p.x,
        startZ = p.z;
      for (let i = 1; i <= samples; i++) {
        const fraction = ((move / offset) * i) / samples;
        const x = startX + (target.x - startX) * fraction;
        const z = startZ + (target.z - startZ) * fraction;
        if (this.canTravel && !this.canTravel({ x, z })) break;
        const next = this.descentSupport(x, z);
        if ((next?.y ?? this.airFloor(x, z)) > y) break;
        p.x = x;
        p.z = z;
        support = next;
      }
      this.speed = Math.hypot(p.x - startX, p.z - startZ) / Math.max(dt, 1e-6);
    } else {
      this.speed = drift;
    }

    const roadOccupied = !support && this.busAt?.(p.x, p.z, 0.42, 0);
    const coachY = this.waitingForBus
      ? this.bridge!.y
      : roadOccupied
        ? this.landingGround(p.x, p.z)
        : undefined;
    const floor = support?.y ?? Math.min(flightCeiling, this.airFloor(p.x, p.z));
    const limit = coachY === undefined ? floor : Math.max(floor, coachY + 4.5);
    if (y - drop > limit) {
      this.flightY = y - drop;
      this.fallSpeed = nextSpeed;
      return -1;
    }
    if (!support && coachY === undefined && target && distance(p, target) <= 0.001) {
      // Geometry may finish streaming after the target was chosen. Reopen
      // powered flight instead of hovering forever over an invalid landing.
      this.toggleFlight();
      return -1;
    }
    if (!support || coachY !== undefined) {
      // There is no touchdown on a clearance plane. Hold only while the
      // glide crosses an obstruction or traffic occupies the safe surface.
      this.flightY = Math.min(y, limit);
      this.fallSpeed = 0;
      return -1;
    }
    const roof = support.roof ? support.y : undefined;
    const deck = support.deck;
    const water = support.water ? support.y : undefined;
    this.cancelFlight(water === undefined);
    if (roof !== undefined) {
      this.standOnRoof(roof);
      this.onOverpass = false;
      this.pitch = clamp(this.pitch, -0.7, 0.85);
      this.manualView = 0;
      this.relocations++;
      return -1;
    }
    if (water !== undefined) {
      this.boatY = water;
    }
    if (deck) this.standOnBridge(deck);
    else this.onOverpass = water === undefined && inPassage(p.x, p.z) && Math.abs(p.x - 187) < 8;
    this.pitch = clamp(this.pitch, -0.7, 0.85);
    this.manualView = 0;
    this.relocations++;
    return this.discover();
  }

  // Flight uses absolute world height. Follow terrain only when clearance runs out.
  private airFloor(x: number, z: number) {
    const land = terrainHeight(x, z);
    let top = Math.max(
      atDockShelter(x, z, 1.4) ? 4.6 : 0,
      groundLevel(x, z) - land,
      this.touchesCar(x, z) ? 1.6 : 0,
    );
    let wall = 0;
    for (const b of nearbyObstacles(this.obstacles, x, z, 0.86)) {
      if (
        (b.wallTop === undefined && b.height <= top) ||
        Math.abs(x - b.x) > b.w / 2 + 0.86 ||
        Math.abs(z - b.z) > b.d / 2 + 0.86
      )
        continue;
      if (b.outline && !inside(b.outline, x, z) && edgeDistance(b.outline, x, z) >= 0.86) continue;
      if (b.outline && onIsland(b.outline, x, z, 0.86)) continue;
      if (b.wallTop !== undefined) wall = Math.max(wall, b.wallTop + 1.8);
      else top = b.height;
    }
    return Math.max(
      wall,
      land + top + (top > 4 ? 4.5 : 1.8),
      (this.roofHeight?.(x, z) ?? 0) + 1.4,
      underBridge(x, z) || this.bridges?.blocked(x, z, -Infinity) ? 18 : 0,
    );
  }

  // Look up to half a second along the actual stick direction. Check at
  // most six points, spaced no farther apart than the 2 m roof grid.
  // Allow one sample interval to finish the climb before the leading edge.
  private climbAhead(heading: number, speed: number, dt: number, rate: number) {
    const reach = Math.min(speed * 0.5, 12);
    const count = Math.ceil(reach / 2);
    const stride = reach / count;
    const dx = Math.sin(heading) * stride;
    const dz = -Math.cos(heading) * stride;
    const { x, z } = this.player;
    const y = this.height;
    const highest = Math.min(flightCeiling, y + (rate * reach) / speed);
    let climb = 0;
    for (let i = 1; i <= count; i++) {
      const u = x + dx * i;
      const v = z + dz * i;
      if (u < bounds.west || u > bounds.east || v < bounds.north || v > bounds.south) break;
      const floor = this.airFloor(u, v);
      if (floor <= y || floor > highest) continue;
      const seconds = Math.max(dt, ((i - 1) * stride) / speed);
      climb = Math.max(climb, (floor - y) / seconds);
    }
    return y + dt * Math.min(rate, climb);
  }

  // Below flight clearance the nose still needs the same room as on the
  // road. Sweep both the pilot and the leading edge, even on a boosted ride.
  private rollIntoFlight(dt: number, heading: number) {
    const p = this.player;
    const dx = Math.sin(heading),
      dz = -Math.cos(heading);
    const move = dt * this.speed;
    const reach = move + (this.biking ? frontAxle : 0);
    const samples = Math.ceil(reach / 0.3);
    for (let i = 1; i <= samples; i++) {
      const d = (reach * i) / samples;
      const x = p.x + dx * d,
        z = p.z + dz * d;
      if (
        !this.clearLanding(x, z, heading, true, true) ||
        (this.canTravel && !this.canTravel({ x, z })) ||
        this.airFloor(x, z) > groundLevel(x, z) + 1.9 ||
        this.crowd?.people.some(
          (person) => !person.tunnel && (person.x - x) ** 2 + (person.z - z) ** 2 < 1,
        )
      ) {
        this.speed = 0;
        return;
      }
    }
    const x = p.x + dx * move,
      z = p.z + dz * move;
    // The first centimetres of climb are relative to the road. Carry
    // its uphill component, without snapping over a step or a ledge.
    const rise = groundLevel(x, z) - groundLevel(p.x, p.z);
    if (rise > move * 0.25) {
      this.speed = 0;
      return;
    }
    if (rise > 0) this.flightY = Math.min(flightCeiling, this.height + rise);
    p.x = x;
    p.z = z;
    // Old saves identify a launch below the flight floor by the position
    // directly underneath it. Keep that point current until we are clear.
    this.takeoff = { ...p };
  }

  private fly(dt: number, lateral: number, forward: number, fast: boolean, lift: number) {
    const p = this.player;
    const strength = Math.min(1, Math.hypot(lateral, forward));
    const heading = this.view + Math.atan2(lateral, forward);
    const speed = strength * (fast ? 86 : 26);
    if (this.launchSpeed !== undefined) {
      if (this.manualView <= 0) this.pitch = approach(this.pitch, 0.42, dt * 1.1);
      this.launchSpeed = Math.min(21, this.launchSpeed + 42 * dt);
      this.flightY = Math.min(flightCeiling, this.height + dt * this.launchSpeed);
      this.speed = Math.min(this.speed, speed);
      if (this.speed > 0) {
        p.yaw += angleDiff(heading, p.yaw) * (1 - Math.exp(-dt * 9));
        this.rollIntoFlight(dt, heading);
      }
      const floor = this.airFloor(p.x, p.z);
      if (this.height >= floor || this.height >= flightCeiling) this.launchSpeed = undefined;
      return -1;
    }
    const board = this.ridingBoard ? this.boardMotion : undefined;
    if (board) board.advance(dt, heading, speed);
    else {
      this.boardMotion.reset();
      if (strength) p.yaw += angleDiff(heading, p.yaw) * (1 - Math.exp(-dt * 9));
    }
    const y = this.height;
    if (lift) this.launchTarget = 0;
    let ascent = lift
      ? y + lift * dt * (fast ? 60 : 17)
      : this.launchTarget > y
        ? approach(
            y,
            this.launchTarget,
            dt * (this.biking ? 18 : Math.min(22, Math.sqrt(88 * (this.launchTarget - y)))),
          )
        : y;
    let x = p.x,
      z = p.z;
    const step = board ? Math.hypot(board.dx, board.dz) : speed * dt;
    // Recompute every step so steering, hovering or explicit vertical
    // controls immediately take over. Keep the wall check for taller roofs.
    if (step && strength && !lift && !this.canTravel && y < flightCeiling) {
      const direction = board ? Math.atan2(board.dx, -board.dz) : heading;
      ascent = Math.max(
        ascent,
        this.climbAhead(direction, board ? step / dt : speed, dt, fast ? 60 : 24),
      );
    }
    if (ascent >= this.launchTarget) this.launchTarget = 0;
    if (step) {
      x = clamp(p.x + (board?.dx ?? Math.sin(heading) * step), bounds.west, bounds.east);
      z = clamp(p.z + (board?.dz ?? -Math.cos(heading) * step), bounds.north, bounds.south);
    } else if ((!board || !strength) && ascent !== y && !this.preciseApproach()) {
      // Lead a vertical input by about six degrees once clear of the surface.
      // Use actual altitude change so hovering, a ceiling or a wall never
      // translates the pilot. Explicit steering always takes precedence.
      const nextY = clamp(ascent, this.airFloor(x, z), flightCeiling);
      const drift = Math.min(0.11 * Math.abs(nextY - y), 2.6 * dt);
      const nx = x + Math.sin(p.yaw) * drift;
      const nz = z - Math.cos(p.yaw) * drift;
      if (
        drift &&
        this.clearLanding(nx, nz, p.yaw, true, true) &&
        this.airFloor(nx, nz) <= Math.min(y, nextY)
      ) {
        x = nx;
        z = nz;
      }
    }
    if (this.canTravel && !this.canTravel({ x, z })) {
      x = p.x;
      z = p.z;
    }
    let floor = this.airFloor(x, z);
    // A fast board step, including its braking tail, can cross a narrow
    // obstruction between two clear samples. Probe the actual travel segment.
    if (board && step) {
      const samples = Math.ceil(step / 0.72);
      for (let i = 1; i < samples; i++) {
        const point = { x: p.x + ((x - p.x) * i) / samples, z: p.z + ((z - p.z) * i) / samples };
        if (this.canTravel && !this.canTravel(point)) {
          x = p.x;
          z = p.z;
          floor = this.airFloor(x, z);
          break;
        }
        floor = Math.max(floor, this.airFloor(point.x, point.z));
      }
    }
    // Stop at a façade and climb along it, instead of clipping or jumping to the roof.
    const hitWall = floor > Math.max(y, ascent) + dt * 45 && step > 0;
    if (hitWall) {
      this.flightY = clamp(
        lift < 0 || !strength ? ascent : y + dt * (fast ? 60 : 24),
        this.airFloor(p.x, p.z),
        flightCeiling,
      );
      x = p.x;
      z = p.z;
    } else {
      this.flightY = clamp(ascent, floor, flightCeiling);
    }
    const dx = x - p.x,
      dz = z - p.z;
    this.speed = Math.hypot(dx, dz) / Math.max(dt, 1e-6);
    if (board) p.yaw = board.finish(dt, dx, dz, p.yaw, heading, lateral, speed);
    p.x = x;
    p.z = z;
    if (!hitWall && lift < 0 && ascent <= floor && this.waterBelow() !== undefined) {
      this.beginLanding();
    }
    return -1;
  }

  private furongBoardingPoint() {
    const { x, z, yaw } = this.player;
    if (
      !nearFurong(x, z) ||
      !this.walkingOnGround ||
      this.underground ||
      this.onFootbridge ||
      this.footSupport
    )
      return;
    return furongLaunch(this.player, (x, z) => !this.blocked(x, z, yaw));
  }

  get canBoardFurong() {
    return this.furongBoardingPoint() !== undefined;
  }

  private setBoatSurface(water: number | undefined) {
    if (this.boatY === water) return;
    this.boatY = water;
    this.inflation = 0;
    this.biking = this.firstPerson = false;
    this.pitch = water !== undefined ? 0.16 : 0.025;
    this.stride = 0;
    this.relocations++;
    if (!this.boating) this.speed = Math.min(10, this.speed);
  }

  interact() {
    if (this.seated) return "请先起身";
    if (this.onRoof) return "请先从屋顶腾云离开";
    if (this.onBridge) return "请先走下" + this.bridgeName;
    if (this.biking) return this.toggleBike();
    if (this.flying) return "请先降落再上车";
    if (this.boating) return "请先靠岸再上车";
    if (!this.driving) {
      if (!this.canEnter) {
        const launch = this.furongBoardingPoint();
        if (!launch) return "走近可互动的位置时会显示提示";
        if (this.canTravel && !this.canTravel(launch)) return "正在载入湖面…";
        this.player = { ...this.player, ...launch };
        this.speed = 0;
        this.boosted = this.roomView = this.arrivalView = false;
        this.setBoatSurface(waterHeight(launch.x, launch.z));
        return "";
      }
      if (this.canTravel && !this.canTravel(this.car)) return "正在载入停车位置…";
      this.driving = true;
    } else {
      if (Math.abs(this.speed) > 1) return "请先刹车停稳";
      const a = this.car.yaw;
      const exit = this.exitPoint(this.car, a, true);
      if (!exit) return "请换个位置停车";
      if (this.canTravel && !this.canTravel(exit)) return "正在载入停车位置…";
      this.player = { ...exit, yaw: a };
      this.onOverpass = inPassage(exit.x, exit.z);
      this.driving = this.hoodView = false;
    }
    this.drive.reset();
    this.speed = this.steer = 0;
    this.recenter();
    return "";
  }
  recenter() {
    this.arrivalView = false;
    this.view = this.subject.yaw;
    this.pitch = this.flying ? 0.42 : this.driving || this.boating || this.biking ? 0.16 : 0.025;
    this.manualView = 0;
  }
  reset() {
    this.passengerY = undefined;
    this.cancelFlight();
    this.biking = this.boosted = false;
    this.boatY = undefined;
    this.takeoff = { ...spawn.player };
    this.onOverpass = false;
    this.player = { ...spawn.player };
    this.car = { ...spawn.car };
    this.driving = this.hoodView = false;
    this.drive.reset();
    this.speed = this.steer = this.stride = this.wheel = 0;
    this.recenter();
    // Invalidate the previous approach on the first frame back at the gate.
    this.relocations++;
  }

  private onOuting = false;

  // A temporary event borrows the controls and the world, never the tour.
  // Keep even a mid-glide landing target. Restoring a disk save would have
  // to validate it against traffic that has moved since the event started.
  suspendTrip() {
    const trip = {
      player: this.player,
      car: this.car,
      driving: this.driving,
      biking: this.biking,
      boosted: this.boosted,
      boatY: this.boatY,
      fallSpeed: this.fallSpeed,
      resumeWing: this.resumeWing,
      flightTilt: this.flightTilt,
      glideRight: this.glideRight,
      glideForward: this.glideForward,
      flightY: this.flightY,
      launchTarget: this.launchTarget,
      launchSpeed: this.launchSpeed,
      approachPoint: this.approachPoint,
      inflation: this.inflation,
      takeoff: this.takeoff,
      firstPerson: this.firstPerson,
      roomView: this.roomView,
      hoodView: this.hoodView,
      storey: this.storey,
      roofY: this.roofY,
      stride: this.stride,
      wheel: this.wheel,
      view: this.view,
      pitch: this.pitch,
      manualView: this.manualView,
      arrivalView: this.arrivalView,
      visited: this.visited,
      onOverpass: this.onOverpass,
      bridge: this.bridge,
      daylight: this.daylight,
      character: this.character,
      styles: { ...this.styles },
      mechSkin: this.mechSkin,
      outfit: this.outfit,
    };
    this.onOuting = true;
    this.reset();
    return () => {
      // Ground vehicles wait with the brake on. A moving vehicle would drive
      // straight through the place where the player expects to return.
      this.reset();
      Object.assign(this, trip);
      this.syncArmor(true);
      this.onOuting = false;
    };
  }

  snapshot(): SaveData {
    const target = Math.min(flightCeiling, this.launchTarget);
    return {
      version: 1,
      carModel: this.carModel,
      ...(this.character !== "lanyu" ? { character: this.character } : {}),
      ...(this.experiences.length ? { experiences: [...this.experiences] } : {}),
      ...(Object.keys(this.styles).length ? { styles: { ...this.styles } } : {}),
      ...(this.mechSkin ? { mechSkin: this.mechSkin } : {}),
      ...(this.outfit !== egret ? { outfit: this.outfit } : {}),
      // Earlier clients can still open a blue-hour save at sunset.
      ...(this.daylight === 4
        ? { daylight: 1, afterglow: true as const }
        : this.daylight
          ? { daylight: this.daylight }
          : {}),
      ...(this.biking ? { biking: true } : {}),
      ...(this.falling && this.resumeWing ? { resumeWing: true } : {}),
      ...(this.firstPerson ? { firstPerson: true } : {}),
      ...((this.aisle?.saveWalkingView ?? (this.roomView && this.canPersistRoomView))
        ? { roomView: true as const }
        : {}),
      ...(this.hoodView && this.driving ? { hoodView: true as const } : {}),
      ...(this.boating ? { boating: true } : {}),
      ...(this.roofY !== undefined ? { rooftop: true } : {}),
      ...(this.storey !== 0 && this.storey !== 1 ? { walkLevel: this.storey } : {}),
      ...(this.bridge ? { bridgeId: this.bridge.id } : {}),
      ...(this.falling ? { fallSpeed: this.fallSpeed, canopyProgress: this.inflation } : {}),
      ...(this.flightY !== undefined && target > this.flightY && !this.falling
        ? { launchTarget: target }
        : {}),
      ...(this.approachPoint
        ? { approachPoint: { x: this.approachPoint.x, z: this.approachPoint.z } }
        : {}),
      ...(this.flying
        ? { flightY: this.flightY, takeoff: { ...this.takeoff }, firstPerson: this.firstPerson }
        : {}),
      ...(this.onOverpass && !this.driving ? { onOverpass: true } : {}),
      player: { ...(this.aisle?.player ?? this.player) },
      car: { ...this.car },
      driving: this.driving,
      view: this.aisle?.view ?? this.view,
      pitch: this.aisle?.pitch ?? this.pitch,
      visited: [...this.visited],
      ...(this.furongTunnelCrossed ? { furongTunnelCrossed: true as const } : {}),
    };
  }
  // Only recover saves inside new walls and relocated buildings. A car
  // can touch a wall at either end while its centre is still clear.
  private newFootprintAt(x: number, z: number, radius: number) {
    return nearbyObstacles(this.obstacles, x, z, radius).some(
      (b) =>
        b.newFootprint &&
        (b.outline
          ? inside(b.outline, x, z) || edgeDistance(b.outline, x, z) < radius
          : Math.abs(b.x - x) <= b.w / 2 + radius && Math.abs(b.z - z) <= b.d / 2 + radius),
    );
  }
  private rebuilt({ x, z }: Point) {
    return (
      this.areas.some(
        (a) => a.rebuilt && inside(a.outline, x, z) && !a.holes?.some((h) => inside(h, x, z)),
      ) && waterHeight(x, z) === undefined
    );
  }
  // Interior barriers are storey-specific and excluded from solid().
  // A legacy save on the old apron can now intersect a column or handrail.
  private inNewBarrier({ x, z }: Point) {
    if (!this.walks?.nearby(x, z)) return false;
    const y = this.walks.sample(x, z)?.y ?? groundLevel(x, z);
    return this.walks.blocked(x, z, y + 0.04, y + 1.78, 0.34);
  }
  // Called on a freshly reset game or the district's collision scratch game.
  private validCar(car: SaveData["car"], avoid?: Point) {
    this.driving = true;
    if (this.blocked(car.x, car.z, car.yaw)) {
      // The new tide line can cover the nose of a car whose centre is dry.
      // Move only a previously dry, otherwise unobstructed car back onto sand.
      const { x, z, yaw } = car;
      let flooded = false;
      const clear = !this.carHits(x, z, yaw, this.carModel, (u, v, r) => {
        const wet = !inside(mainland, u, v);
        // Each disc must be either newly flooded or still on dry land.
        if (wet !== changedBeach(u, v)) return true;
        flooded ||= wet;
        return this.collides(u, v, r, 0, true);
      });
      return (
        ((flooded && clear) ||
          this.rebuilt(car) ||
          this.carHits(
            x,
            z,
            yaw,
            this.carModel,
            (u, v, r) => this.newFootprintAt(u, v, r) || !!this.walks?.sample(u, v),
          )) &&
        this.landing(car, yaw, true, false, avoid)
      );
    }
    return car;
  }
  validateParking(collision: Game) {
    if (!this.driving && this.loadedAt && !this.loadedAt(this.car)) {
      // Check a distant parked car only after its actual roads have arrived.
      // A changed lot must never teleport the active player back to spawn.
      const avoid = this.flying ? undefined : this.player;
      collision.carModel = this.carModel;
      const car =
        collision.validCar(this.car, avoid) ||
        collision.landing(this.car, this.car.yaw, true, false, avoid) ||
        collision.landing(spawn.car, spawn.car.yaw, true, false, avoid);
      if (car) this.car = { ...car };
    }
    this.loadedAt = undefined;
  }
  restore(saved: SaveData) {
    this.reset();
    const roomView = hasRoomView(saved);
    this.carModel = saved.carModel ?? defaultCarModel;
    this.character = characterForSave(saved);
    this.mechSkin = saved.mechSkin ?? 0;
    this.outfit = outfitForSave(saved);
    this.experiences = [...(saved.experiences ?? [])];
    this.styles = { ...saved.styles };
    this.syncArmor(true);
    this.visited = new Set(saved.visited);
    this.tunnelProgress.restore(saved.furongTunnelCrossed);
    const deferred = !saved.driving && this.loadedAt && !this.loadedAt(saved.car);
    const car = deferred
      ? saved.car
      : this.validCar(
          saved.car,
          saved.driving || saved.flightY !== undefined ? undefined : saved.player,
        );
    if (!car) {
      this.reset();
      return;
    }
    this.car = { ...car };
    this.driving = saved.driving;
    if (saved.bridgeId && saved.onOverpass && saved.flightY === undefined) {
      const { x, z } = saved.player;
      const deck = this.bridges?.sample(x, z, undefined, saved.bridgeId);
      if (deck) {
        this.player = { ...saved.player };
        this.standOnBridge(deck);
        this.view = saved.view;
        this.pitch = saved.pitch;
        this.daylight = saved.afterglow ? 4 : (saved.daylight ?? 0);
        return;
      }
      // A removed span cannot leave a player suspended above open water.
      saved = {
        ...saved,
        onOverpass: undefined,
        bridgeId: undefined,
        boating: waterHeight(x, z) !== undefined,
      };
    }
    if (saved.rooftop && saved.flightY === undefined) {
      const { x, z, yaw } = saved.player;
      const roof = this.roofSupport(x, z);
      if (roof !== undefined) {
        this.player = { ...saved.player };
        this.standOnRoof(roof);
        this.view = saved.view;
        this.pitch = saved.pitch;
        this.daylight = saved.afterglow ? 4 : (saved.daylight ?? 0);
        return;
      }
      // A replaced model can remove a roof. Keep progress and choose a safe
      // street nearby instead of keeping a stale airborne elevation.
      const player = this.landing(saved.player, yaw, true, true);
      if (player) saved = { ...saved, player, rooftop: undefined };
      else return;
    }
    // A moved hull, rail, shelter or building may occupy a previously valid save.
    // Put the player on the nearest walkable surface and keep their progress.
    if (
      !saved.driving &&
      saved.flightY === undefined &&
      (mooringBlocked(saved.player.x, saved.player.z, 0.34) ||
        (!saved.boating &&
          (this.rebuilt(saved.player) ||
            this.newFootprintAt(saved.player.x, saved.player.z, 0.34)) &&
          (this.solid(saved.player.x, saved.player.z, 0.34) ||
            (!saved.walkLevel && this.inNewBarrier(saved.player)))))
    ) {
      const player = this.landing(saved.player, saved.player.yaw, true);
      if (player) saved = { ...saved, player, boating: false, biking: false, firstPerson: false };
    }
    if (!saved.driving && saved.flightY === undefined && !saved.boating) {
      const { x, z } = saved.player;
      const support = this.walks?.sample(x, z, saved.walkLevel);
      // A floor hint never supplies height or opens a wall. Re-query the
      // current mesh schedule, including the interior stair landings.
      if (
        (saved.walkLevel && !support) ||
        (support && this.walks!.blocked(x, z, support.y + 0.04, support.y + 1.78, 0.34))
      ) {
        this.reset();
        return;
      }
      // Older saves can have a motorcycle on a formerly flat doorstep.
      if (saved.biking && (support || haiyunRoomAt(x, z)))
        saved = { ...saved, biking: false, firstPerson: false };
      this.storey = support?.floor ?? 0;
    }
    const insideTunnel = inPassage(saved.player.x, saved.player.z) && !saved.onOverpass;
    if (
      insideTunnel &&
      !saved.driving &&
      saved.flightY === undefined &&
      furongWaterRestBlocked(saved.player.x, saved.player.z)
    ) {
      saved = { ...saved, player: { ...saved.player, ...furongWaterRestSeat.approach } };
    }
    const onFootbridge =
      !!saved.onOverpass &&
      !saved.biking &&
      !saved.driving &&
      saved.flightY === undefined &&
      !!this.footbridge?.deck(saved.player.x, saved.player.z);
    // A pre-fix boat can be on grass beyond the cropped survey. Reuse the
    // original dry position, or a nearby clear spot if an obstacle now covers it.
    if (
      saved.boating &&
      !saved.driving &&
      saved.flightY === undefined &&
      wasSurveyCutWater(saved.player.x, saved.player.z) &&
      waterHeight(saved.player.x, saved.player.z) === undefined
    ) {
      const player = this.landing(saved.player, saved.player.yaw, true);
      if (player) saved = { ...saved, player, boating: false, firstPerson: false };
    }
    const surface = waterHeight(saved.player.x, saved.player.z);
    if (
      !saved.driving &&
      saved.flightY === undefined &&
      (surface !== undefined) !== !!saved.boating &&
      changedBeach(saved.player.x, saved.player.z)
    ) {
      saved = { ...saved, boating: surface !== undefined, biking: false, firstPerson: false };
    }
    if (
      surface !== undefined &&
      !saved.boating &&
      !saved.driving &&
      saved.flightY === undefined &&
      (wasOnOldDock(saved.player.x, saved.player.z) || wasInletSpur(saved.player.x, saved.player.z))
    ) {
      saved = { ...saved, boating: true, biking: false, firstPerson: false };
    }
    // Saves from before the island was mapped can place a boat on dry land.
    const wasBoatOnIsland =
      saved.boating &&
      (onIsland(furong, saved.player.x, saved.player.z) ||
        dockHeight(saved.player.x, saved.player.z) !== undefined);
    if (wasBoatOnIsland) saved = { ...saved, boating: false, firstPerson: false };
    if (
      saved.flightY === undefined &&
      !saved.driving &&
      !insideTunnel &&
      !onFootbridge &&
      ((surface !== undefined) !== !!saved.boating ||
        this.blocked(saved.player.x, saved.player.z, saved.player.yaw))
    ) {
      this.reset();
      return;
    }
    this.player = { ...saved.player };
    this.boatY = saved.boating ? surface : undefined;
    // Older saves kept the motorcycle equipped throughout the descent.
    this.biking = !!saved.biking && saved.fallSpeed === undefined;
    this.firstPerson = !!saved.firstPerson;
    this.hoodView = this.driving && saved.hoodView === true;
    this.daylight = saved.afterglow ? 4 : (saved.daylight ?? 0);
    this.onOverpass =
      onFootbridge || (!!saved.onOverpass && inPassage(saved.player.x, saved.player.z));
    if (saved.flightY !== undefined) {
      const water = saved.fallSpeed === undefined ? undefined : this.waterBelow();
      const { x, z } = this.player;
      const floor = this.airFloor(x, z);
      // A glide to shore may cross open water. Recheck the destination against
      // the current geometry before resuming, and recompute if it has changed.
      const destination = saved.approachPoint;
      let land: Point | undefined;
      if (saved.fallSpeed !== undefined) {
        const roof =
          saved.rooftop && destination ? this.roofSupport(destination.x, destination.z) : undefined;
        const deck =
          saved.bridgeId && destination
            ? this.bridgeLanding(destination.x, destination.z)
            : undefined;
        if (destination && deck && deck.id === saved.bridgeId && saved.flightY >= deck.y) {
          this.bridge = deck;
          land = { ...destination };
        } else if (destination && roof !== undefined && saved.flightY >= roof) {
          this.roofY = roof;
          land = { ...destination };
        } else if (
          destination &&
          this.clearLanding(destination.x, destination.z, saved.view, true, true)
        )
          land = { ...destination };
        else if (water === undefined || destination)
          land = this.landing(this.player, saved.view, true, true);
      }
      const surface =
        (saved.fallSpeed === undefined ? undefined : this.descentSupport(x, z)?.y) ??
        waterHeight(x, z) ??
        this.landingGround(x, z);
      const starting =
        saved.fallSpeed === undefined &&
        saved.takeoff?.x === x &&
        saved.takeoff.z === z &&
        saved.flightY < floor &&
        saved.flightY >= surface;
      this.flightY = Math.max(saved.flightY, land || starting ? surface : (water ?? floor));
      this.syncArmor(true);
      if (land || water !== undefined) {
        this.approachPoint = land;
        this.fallSpeed = saved.fallSpeed;
        this.resumeWing = !!(saved.resumeWing || saved.biking);
      }
      if (starting) this.launchSpeed = 0;
      this.launchTarget = saved.launchTarget ?? (starting ? floor + 16 : 0);
      this.inflation = this.falling ? (saved.canopyProgress ?? 1) : 0;
      this.firstPerson = saved.firstPerson === true;
      const start = saved.takeoff;
      this.takeoff = (start &&
        (this.bridgeLanding(start.x, start.z) ||
        this.roofSupport(start.x, start.z) !== undefined ||
        (waterHeight(start.x, start.z) !== undefined && !this.blocked(start.x, start.z, start.yaw))
          ? { ...start }
          : this.landing(start, start.yaw, true))) ??
        this.landing(this.player, this.player.yaw, true) ?? { ...spawn.player };
    }
    this.view = saved.view;
    this.pitch = saved.pitch;
    this.roomView = roomView && this.canPersistRoomView;
    const recovery = this.roomView && chemistryLinkRecovery(this);
    if (recovery) {
      this.view = recovery.yaw;
      this.pitch = recovery.pitch;
    }
    if (savedPlazaView(this)) this.arrivalView = { ...this.player };
  }

  // A guided walk ends where the player actually stopped. Once braking
  // finishes, turn towards the exhibit without relocating the walker.
  faceArrival(lookAt: Point, offset: number, pitch: number, bore = false) {
    if (this.walkingOnGround && this.underground === bore && this.manualView <= 0)
      this.arrivalView = { lookAt, offset, pitch, bore };
  }
  private resumeView(dt: number, moving: boolean) {
    if (!this.arrivalView) return;
    if (this.manualView > 0) this.arrivalView = false;
    else if (this.arrivalView !== true && "lookAt" in this.arrivalView) {
      if (moving || !this.walkingOnGround || this.underground !== this.arrivalView.bore) {
        this.arrivalView = true;
        return;
      }
      if (Math.abs(this.speed) > 0.1) return;
      const { lookAt, offset, pitch } = this.arrivalView;
      const yaw = Math.atan2(lookAt.x - this.player.x, this.player.z - lookAt.z) - offset;
      const turn = (a: number) => {
        const delta = angleDiff(yaw, a);
        return Math.abs(delta) < 0.002
          ? yaw
          : a + clamp(delta * (1 - Math.exp(-dt * 6)), -dt * 2.65, dt * 2.65);
      };
      this.view = turn(this.view);
      this.player.yaw = turn(this.player.yaw);
      this.pitch = approach(this.pitch, pitch, dt * 0.42);
      if (this.view === yaw && this.player.yaw === yaw && this.pitch === pitch)
        this.arrivalView = { ...this.player };
    } else if (Math.abs(this.speed) > 0.1) {
      // Keep a framed walk-in steady for the first step. Turning away or
      // leaving the spot releases it, even if the player comes straight back.
      const origin = this.arrivalView;
      if (origin !== true) {
        if (
          distance(this.player, origin) < 0.85 &&
          Math.abs(angleDiff(this.player.yaw, origin.yaw)) < 0.45
        )
          return;
        this.arrivalView = true;
      }
      const pitch = this.driving || this.boating || this.biking ? 0.16 : 0.025;
      this.pitch = approach(this.pitch, pitch, dt * 0.78);
      if (this.pitch === pitch) this.arrivalView = false;
    }
  }
  tick(dt: number, lateral: number, forward: number, sprint: boolean, brake: boolean, lift = 0) {
    this.crowd?.step(dt, this);
    if (this.character === "ironman") {
      this.syncArmor();
      this.armor.advance(dt);
      if (this.preparingFlight) {
        if (!this.canChangeArmor || !this.armor.forward || this.biking || this.flightBlockedReason)
          this.preparingFlight = false;
        else if (!this.armor.changing) {
          this.preparingFlight = false;
          // Repeat all clearance checks at the actual point of takeoff.
          this.toggleFlight();
        }
      }
    } else this.preparingFlight = false;
    if (!this.walkingOnGround || this.onOuting) this.tunnelProgress.interrupt();
    if (this.seated) return -1;
    this.boosted =
      this.launchSpeed === undefined &&
      !this.falling &&
      sprint &&
      Math.hypot(forward, lateral) > 0.1;
    if (this.falling) {
      this.inflation = Math.min(1, this.inflation + dt / 0.9);
      // Ease back from a vertical aerial view before switching to the ground camera.
      this.manualView -= dt;
      if (this.manualView <= 0 && !this.firstPerson)
        this.pitch = approach(this.pitch, 0.27, dt * 0.72);
    } else if (this.inflation > 0) {
      this.inflation = this.driving ? 0 : Math.max(0, this.inflation - dt / 0.76);
      if (this.manualView <= 0)
        this.pitch = approach(this.pitch, this.biking || this.boating ? 0.16 : 0.025, dt * 0.65);
    }
    if (this.flying) {
      const y = this.height;
      const stamp = this.falling
        ? this.descend(dt, lateral, forward)
        : this.fly(dt, lateral, forward, sprint, lift);
      if (this.flying && dt > 0) {
        // Measure actual vertical motion so the nose levels off at a ceiling
        // or over a roof even with the climb or descent control still held.
        const climb = (this.height - y) / dt;
        // Give the harness time to level before contact at higher speeds.
        const settlingTime = 0.6;
        const settlingDistance = Math.max(
          3,
          (this.fallSpeed ?? 0) * settlingTime + 0.5 * fallGravity * settlingTime ** 2,
        );
        const target = this.falling
          ? (-0.085 * this.canopy - 0.21 * this.glideForward) *
            Math.min(1, this.touchdownClearance / settlingDistance)
          : 0.21 * Math.tanh(climb / 15);
        this.flightTilt += (target - this.flightTilt) * (1 - Math.exp(-6.5 * dt));
      }
      return stamp;
    }
    this.resumeView(dt, !!(lateral || forward));
    const actor = this.subject;
    let heading = actor.yaw,
      requested = 0;
    const previousYaw = heading;
    const previousSpeed = this.speed;
    if (this.driving) {
      const v = this.speed;
      const drag = brake ? 21 : forward === 0 ? 4.6 : 0;
      // Resolve gravity along the chassis. Regenerative braking holds
      // the car at rest on steep slopes, including when reversing uphill.
      const grade = clamp(this.groundGrade(heading), -0.32, 0.32);
      const gravity = (9.81 * grade) / Math.hypot(1, grade);
      this.speed = drag
        ? approach(v, 0, dt * (drag + Math.sign(v) * gravity))
        : clamp(v + dt * (forward * (forward * v < 0 ? 15 : 8.4) - gravity), -7.5, 23);
      this.steer = approach(this.steer, lateral, dt * 4.1);
      const change = this.steer * clamp(this.speed / 5, -1, 1) * dt * 1.72;
      if (!this.blocked(actor.x, actor.z, actor.yaw + change)) actor.yaw += change;
      heading = actor.yaw;
      // A car-mounted camera turns with the chassis, including during a free look.
      if (this.hoodView) this.view += heading - previousYaw;
      this.manualView -= dt;
      if (this.manualView <= 0 && Math.abs(this.speed) > 0.1) {
        this.view += angleDiff(heading, this.view) * (1 - Math.exp(-dt * 5));
      }
    } else {
      const strength = Math.min(1, Math.hypot(lateral, forward));
      // Leave room to stop in a doorway or turn into a narrow aisle.
      // Existing stairs already get a grade-dependent speed below.
      const support = strength && this.footSupport;
      const room =
        support &&
        support.floor &&
        !support.deck.count &&
        this.walks?.roomAt(actor.x, actor.z, support.y);
      const paddle = this.paddle;
      const limit = this.boating
        ? paddle === "sup"
          ? sprint
            ? 3.8
            : 2.15
          : paddle === "kayak"
            ? sprint
              ? 5.9
              : 3.45
            : sprint
              ? 15
              : 7
        : this.biking
          ? sprint
            ? 39
            : 16
          : room && !room.openAir
            ? sprint
              ? 4.35
              : 2.15
            : footSpeed(sprint);
      if (strength > 0) {
        heading = this.view + Math.atan2(lateral, forward);
        actor.yaw += angleDiff(heading, actor.yaw) * (1 - Math.exp(-dt * 17));
      }
      // Use actual input direction for sidesteps. Uphill costs more
      // effort, while a steep descent calls for shorter, careful steps.
      const grade = strength ? this.groundGrade(heading) : 0;
      const effort = this.biking
        ? clamp(1 - grade * 0.55, 0.75, 1.055)
        : clamp(1 - grade * 1.65 - Math.max(0, -grade - 0.05) * 3.1, 0.5, 1.07);
      requested = strength * limit * effort;
      let acceleration = paddle === "kayak" ? 5.8 : paddle === "sup" ? 3.8 : 29;
      if (!strength && this.speed > 0 && this.walkingOnGround) {
        // Brake the last step more firmly than we accelerate. Blend in below
        // walking pace and back out near rest to keep short stick taps smooth.
        const pace = footSpeed(false);
        const brakeTime = 0.1;
        const blend = brakeTime / 2;
        const release = Math.min(
          pace / brakeTime,
          acceleration + (pace - this.speed) / blend,
          this.speed / blend,
        );
        acceleration = Math.max(acceleration, release);
      }
      this.speed = approach(
        paddle ? Math.min(this.speed, limit) : this.speed,
        requested,
        dt * acceleration,
      );
    }
    const stamp = this.travel(dt, heading, requested);
    if (this.driving)
      this.drive.step(dt, previousSpeed, this.speed, actor.yaw - previousYaw, brake);
    // A fractional step after a collision can still fit inside the gap.
    // Keep the exhaust idle until the rider actually starts moving.
    else if (this.speed < 0.1) this.boosted = false;
    return stamp;
  }
  // Use the same two contact samples as the vehicle mesh. The grade of
  // the hills over a tunnel and under a roof is unrelated to the rider.
  groundGrade(heading: number) {
    if (this.flying || this.underground || this.onRoof || this.boating) return 0;
    const { x, z } = this.subject;
    const span = this.bridge?.span;
    if (span) return span.grade * (span.ux * Math.sin(heading) - span.uz * Math.cos(heading));
    if (this.onFootbridge) return this.footbridge!.grade(x, z, heading);
    const deck = this.footSupport?.deck;
    if (deck?.arc && deck.count) {
      const dx = x - deck.arc.x,
        dz = z - deck.arc.z;
      return (
        ((dz * Math.cos(heading) - dx * Math.sin(heading)) * deck.rise) /
        (Math.hypot(dx, dz) * deck.run)
      );
    }
    if (deck)
      return deck.count
        ? ((deck.c * Math.cos(heading) - deck.s * Math.sin(heading)) * deck.rise) / deck.run
        : 0;
    if (dockHeight(x, z) !== undefined) return 0;
    return slopeAlong(x, z, heading);
  }
  // Clip the front wheel's path in the parked car's frame. An endpoint
  // test alone can skip a corner, especially on longer mobile frames.
  private parkedContact(u: number, v: number, step: number) {
    const dx = this.player.x + frontAxle * u - this.car.x;
    const dz = this.player.z + frontAxle * v - this.car.z;
    if (this.underground || Math.max(Math.abs(dx), Math.abs(dz)) > carRadius + step) return;
    const c = Math.cos(this.car.yaw),
      s = Math.sin(this.car.yaw);
    const interval = (start: number, rate: number, half: number): [number, number] => {
      if (!rate) return Math.abs(start) < half ? [-Infinity, Infinity] : [Infinity, -Infinity];
      const a = (-half - start) / rate,
        b = (half - start) / rate;
      return a < b ? [a, b] : [b, a];
    };
    const { footWidth: carHalfWidth, footHalf: carHalfLength } = carBounds(this.carModel);
    const [side, leaveSide] = interval(dx * c + dz * s, u * c + v * s, carHalfWidth);
    const [end, leaveEnd] = interval(dx * s - dz * c, u * s - v * c, carHalfLength);
    const hit = Math.max(side, end);
    // A turn or an old save may already overlap. Allow steering out.
    if (hit < 0 || hit >= Math.min(step, leaveSide, leaveEnd)) return;
    return { hit, side: side > end, c, s };
  }
  private moveBike(heading: number, step: number, requested: number) {
    const p = this.player;
    const u = Math.sin(heading),
      v = -Math.cos(heading);
    // The front axle sits 78 cm ahead of the pivot. Probe in the direction
    // of travel so a rider can turn out of a tight spot, even from an old save.
    const blocked = (x: number, z: number) =>
      this.travelBlocked(x, z, p.yaw) ||
      this.travelBlocked(x + frontAxle * u, z + frontAxle * v, p.yaw);
    const car = this.parkedContact(u, v, step);
    const x = p.x + u * step,
      z = p.z + v * step;
    if (!car && !blocked(x, z)) {
      p.x = x;
      p.z = z;
      return;
    }
    // Limit the throttle to the component along the wall. Projecting the
    // remaining speed again each frame would brake even a shallow graze.
    const slide = (a: number, b: number) => {
      const dot = a * u + b * v;
      const speed = Math.min(this.speed, Math.abs(dot) * requested);
      if (speed < 0.01) return false;
      const d = (Math.sign(dot) * step * speed) / this.speed;
      const x = p.x + a * d,
        z = p.z + b * d;
      if (blocked(x, z)) return false;
      p.x = x;
      p.z = z;
      this.speed = speed;
      return true;
    };
    if (car) {
      // Glide along the doors, but stop at either bumper.
      if (car.side && slide(car.s, -car.c)) return;
    } else {
      const below = this.underground;
      const angle = below ? -tunnelYaw : mooringBlocked(x, z, 0.34) ? platformHeading : 0;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      if (slide(c, s) || (!below && slide(s, -c))) return;
    }
    // Close the last fraction of a fast step. Otherwise the next frame
    // sees an open gap, accelerates again and flashes the exhaust.
    let lo = 0,
      hi = car?.hit ?? step;
    while (hi - lo > 0.0001) {
      const d = (lo + hi) / 2;
      if (blocked(p.x + d * u, p.z + d * v)) hi = d;
      else lo = d;
    }
    p.x += lo * u;
    p.z += lo * v;
    this.speed = 0;
  }
  // Shared by a real substep and the optional walking guide. An absent
  // support is open ground. Null means an impassable wall or drop.
  stepSupport(x: number, z: number, before: Support | undefined, y: number, r: number) {
    const walks = this.walks!;
    const after = walks.sample(x, z, before?.floor, y) ?? walks.sample(x, z);
    // A slab may continue under an enclosed first flight. Check the support
    // that the next frame and a restored save will actually select there.
    const actual = after && walks.sample(x, z, after.floor);
    const next = actual?.y ?? this.pavementHeight(x, z) ?? groundLevel(x, z);
    if ((before || after) && Math.abs(y - next) > 0.245) return null;
    if (walks.blocked(x, z, next + 0.04, next + 1.78, r)) return null;
    return actual;
  }
  private walkingLevel(x: number, z: number): Floor | undefined {
    const before = this.footSupport;
    const after = this.stepSupport(x, z, before, before?.y ?? this.height, 0.34);
    if (after !== null) return after?.floor ?? 0;
  }
  // Only after a blocked step, project the requested motion onto the
  // nearest face of a wall. Resolving X and Z separately can send someone
  // holding straight ahead sideways along a slanted railing.
  private wallSlide(dx: number, dz: number) {
    let { x, z } = this.player;
    const u = x + dx,
      v = z + dz;
    const radius = 0.34;
    let best = Infinity;
    let wall: Obstacle | undefined;
    for (const b of nearbyObstacles(this.obstacles, u, v, radius)) {
      if (
        !b.wall ||
        !b.outline ||
        Math.abs(u - b.x) > b.w / 2 + radius ||
        Math.abs(v - b.z) > b.d / 2 + radius
      )
        continue;
      if (!inside(b.outline, u, v) && edgeDistance(b.outline, u, v) >= radius) continue;
      const gap = edgeDistance(b.outline, x, z);
      if (gap < best) {
        best = gap;
        wall = b;
      }
    }
    const outline = wall?.outline;
    if (!wall || !outline) return;

    // The retaining slab is a continuous footprint. Consume the free part
    // of the step first so the standing gap does not depend on frame time.
    let contact: Point | undefined;
    if (wall.retainingWall && wall.wallTop !== undefined) {
      const length = Math.hypot(dx, dz);
      let clear = 0,
        blocked = 1;
      while ((blocked - clear) * length > 0.0005) {
        const t = (clear + blocked) / 2;
        const px = x + dx * t,
          pz = z + dz * t;
        if (inside(outline, px, pz) || edgeDistance(outline, px, pz) < radius) blocked = t;
        else clear = t;
      }
      if (clear > 0) {
        x += dx * clear;
        z += dz * clear;
        contact = { x, z };
        dx *= 1 - clear;
        dz *= 1 - clear;
      }
    }

    let a = outline.at(-1)!;
    let ax = 0,
      az = 0;
    best = Infinity;
    for (const end of outline) {
      const gap = distanceToSegment(x, z, a, end);
      if (gap < best) {
        best = gap;
        ax = end[0] - a[0];
        az = end[1] - a[1];
        if (wall.gateLeaf || wall.retainingWall) {
          const t = ((x - a[0]) * ax + (z - a[1]) * az) / (ax * ax + az * az || 1);
          if (t <= 0 || t >= 1) {
            // The rounded footprint follows the tangent at the corner.
            const corner = t <= 0 ? a : end;
            ax = corner[1] - z;
            az = x - corner[0];
          }
        }
      }
      a = end;
    }
    const projection = dx * ax + dz * az;
    const lengthSq = ax * ax + az * az || 1;
    // Survey vertices are rounded to centimetres. Ignore the tangential
    // motion caused by a sub-degree rounding error in a head-on approach.
    const t =
      projection * projection < 1e-6 * (dx * dx + dz * dz) * lengthSq ? 0 : projection / lengthSq;
    return { x: x + ax * t, z: z + az * t, contact };
  }
  // At a broadside traffic stop, sliding along a world axis each frame
  // can carry a walker away from the entrance they are facing. Sample
  // across the requested step, leaving glancing and lateral moves free.
  private waitingForTraffic(dx: number, dz: number) {
    const x = this.player.x + dx,
      z = this.player.z + dz;
    if (!this.busAt?.(x, z, 0.34, 0)) return false;
    const length = Math.hypot(dx, dz);
    if (!length) return false;
    const u = dx / length,
      v = dz / length;
    return (
      this.busAt(x + u * 0.12 - v * 0.28, z + v * 0.12 + u * 0.28, 0.34, 0) &&
      this.busAt(x + u * 0.12 + v * 0.28, z + v * 0.12 - u * 0.28, 0.34, 0)
    );
  }
  private walkStep(dx: number, dz: number) {
    const p = this.player;
    const tryMove = (x: number, z: number) => {
      if (this.travelBlocked(x, z, p.yaw)) return false;
      const floor = this.walkingLevel(x, z);
      if (floor === undefined) return false;
      p.x = x;
      p.z = z;
      this.storey = floor;
      return true;
    };
    // A slow frame must not skip a narrow tread, rail or threshold.
    const n = Math.ceil(Math.hypot(dx, dz) / 0.12);
    dx /= n;
    dz /= n;
    for (let i = 0; i < n; i++) {
      if (tryMove(p.x + dx, p.z + dz)) continue;
      if (this.waitingForTraffic(dx, dz)) {
        this.speed = 0;
        break;
      }
      const wall = this.wallSlide(dx, dz);
      if (wall) {
        if (tryMove(wall.x, wall.z) || (wall.contact && tryMove(wall.contact.x, wall.contact.z)))
          continue;
        this.speed = 0;
        break;
      }
      // Slide along the actual stair or room. World axes can pull a
      // head-on walker sideways along a rotated railing or glass door.
      const deck = this.footSupport?.deck;
      const c = deck?.c ?? 1,
        s = deck?.s ?? 0;
      const u = dx * c - dz * s,
        v = dx * s + dz * c;
      // A route ends within 40 cm of its target. Facing a closed door
      // from there can leave a few degrees of lateral input. Stop on the
      // outdoor landing instead of sliding across the glass until a post.
      const headOn = deck?.floor === 0 && !deck.count && Math.abs(u) < Math.abs(v) * 0.1;
      if (!headOn && Math.abs(u) > 1e-8 && tryMove(p.x + u * c, p.z - u * s)) continue;
      if (Math.abs(v) > 1e-8 && tryMove(p.x + v * s, p.z + v * c)) continue;
      this.speed = 0;
      break;
    }
  }
  // World-axis sliding would move the player sideways on a head-on
  // approach to a rotated deck or the seat along the tunnel wall.
  private slideOnAxes(actor: Point & { yaw: number }, dx: number, dz: number, yaw: number) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    const along = dx * c + dz * s,
      out = dx * s - dz * c;
    if (
      Math.abs(along) > 1e-8 &&
      !this.travelBlocked(actor.x + c * along, actor.z + s * along, actor.yaw)
    ) {
      actor.x += c * along;
      actor.z += s * along;
    } else if (
      Math.abs(out) > 1e-8 &&
      !this.travelBlocked(actor.x + s * out, actor.z - c * out, actor.yaw)
    ) {
      actor.x += s * out;
      actor.z -= c * out;
    }
  }
  private travel(dt: number, heading: number, requested: number) {
    const actor = this.subject;
    const below = this.underground;
    const slope = this.groundGrade(heading);
    const step = (this.speed * dt) / Math.hypot(1, slope);
    const dx = Math.sin(heading) * step,
      dz = -Math.cos(heading) * step;
    const oldX = actor.x,
      oldZ = actor.z;
    if (this.canTravel && !this.canTravel({ x: actor.x + dx, z: actor.z + dz })) {
      this.speed = this.stride = 0;
      return -1;
    }
    if (this.onRoof) {
      if (!step) {
        this.stride = 0;
        return -1;
      }
      // Small substeps keep a sprint from jumping across an eave or gap.
      const n = Math.ceil(Math.abs(step) / 0.16);
      for (let i = 0; i < n; i++) {
        const x = actor.x + dx / n,
          z = actor.z + dz / n;
        const y = this.roofSupport(x, z);
        if (y === undefined || Math.abs(y - this.roofY!) > 0.3) {
          this.speed = 0;
          break;
        }
        actor.x = x;
        actor.z = z;
        this.roofY = y;
      }
      this.stride += Math.hypot(actor.x - oldX, actor.z - oldZ) * 2.48;
      return -1;
    }
    // Walk through an open end, stay between the rails even on the bend,
    // and hand off to the ground only at the opposite landing or on return.
    // A car, bike or pedestrian already on the lower road keeps that level.
    if (!step && this.onBridge) {
      this.stride = 0;
      return -1;
    }
    if (
      this.bridges &&
      !this.onFootbridge &&
      !this.driving &&
      !this.biking &&
      !this.boating &&
      step
    ) {
      const move = this.bridges.step(actor, dx, dz, this.bridge);
      if (move) {
        const hit = move.deck
          ? this.busAt?.(move.x, move.z, 0.34, move.deck.y - terrainHeight(move.x, move.z))
          : this.travelBlocked(move.x, move.z, actor.yaw);
        if (hit) {
          this.speed = 0;
          return -1;
        }
        actor.x = move.x;
        actor.z = move.z;
        this.bridge = move.deck;
        this.onOverpass = !!move.deck;
        this.stride += 2.48 * Math.hypot(actor.x - oldX, actor.z - oldZ) * Math.hypot(1, slope);
        return this.discover();
      }
    }
    if (this.footbridge && !this.driving && !this.biking && !this.boating && step) {
      const move = this.footbridge.step(actor, dx, dz, this.onFootbridge);
      if (move) {
        if (!move.above && this.travelBlocked(move.x, move.z, actor.yaw)) {
          this.speed = 0;
          return -1;
        }
        actor.x = move.x;
        actor.z = move.z;
        this.onOverpass = move.above;
        this.stride += 2.48 * Math.hypot(actor.x - oldX, actor.z - oldZ) * Math.hypot(1, slope);
        return this.discover();
      }
    }
    if (this.biking && step > 0) this.moveBike(heading, step, requested);
    else if (
      step &&
      !below &&
      !this.driving &&
      !this.biking &&
      !this.boating &&
      this.walks &&
      (this.walks.nearby(oldX, oldZ) || this.walks.nearby(oldX + dx, oldZ + dz))
    ) {
      this.walkStep(dx, dz);
    } else if (!this.travelBlocked(actor.x + dx, actor.z + dz, actor.yaw)) {
      actor.x += dx;
      actor.z += dz;
    } else if (this.driving) this.speed = 0;
    else if (below && inPassage(actor.x + dx, tunnelZ(actor.x + dx))) {
      // Follow the diagonal passage wall on foot without crossing the vault.
      const z = tunnelZ(actor.x + dx);
      const nextZ = clamp(actor.z + dz, z - tunnelClearance, z + tunnelClearance);
      if (!furongWaterRestBlocked(actor.x + dx, nextZ)) {
        actor.x += dx;
        actor.z = nextZ;
      } else this.slideOnAxes(actor, dx, dz, -tunnelYaw);
    } else if (mooringBlocked(actor.x + dx, actor.z + dz, 0.34)) {
      this.slideOnAxes(actor, dx, dz, platformHeading);
    } else if (this.walkingOnGround && !below && this.waitingForTraffic(dx, dz)) {
      this.speed = 0;
    } else {
      const wall = this.wallSlide(dx, dz);
      if (wall) {
        for (const point of [wall, wall.contact]) {
          if (!point || this.travelBlocked(point.x, point.z, actor.yaw)) continue;
          actor.x = point.x;
          actor.z = point.z;
          break;
        }
      } else if (!this.travelBlocked(actor.x + dx, actor.z, actor.yaw)) actor.x += dx;
      else if (!this.travelBlocked(actor.x, actor.z + dz, actor.yaw)) actor.z += dz;
    }
    // A held stick can still steer out of a stop. Don't store throttle
    // against a wall, or slow a genuine slide along it on every substep.
    if (step > 0 && Math.hypot(actor.x - oldX, actor.z - oldZ) < step * 1e-6) this.speed = 0;
    this.crowd?.contact(this, oldX, oldZ);
    if (!this.driving) {
      const enteredPortal = oldX < -198.4 || oldX > 805.4;
      this.onOverpass = inPassage(actor.x, actor.z) && !below && !enteredPortal;
      const water = this.underground ? undefined : waterHeight(actor.x, actor.z);
      if (water !== undefined && !this.boating && isFurongWater(actor.x, actor.z)) {
        // A pedestrian contact can clip a successful step across a bend in the bank.
        actor.x = oldX;
        actor.z = oldZ;
        this.speed = 0;
      } else this.setBoatSurface(water);
    }
    const travel = Math.hypot(actor.x - oldX, actor.z - oldZ) * Math.hypot(1, slope);
    if (this.driving) this.wheel += (travel * Math.sign(this.speed)) / 0.38;
    // At sprint speed lengthen each step instead of doubling the footfall rate.
    else if (!this.boating && !this.biking && travel > 0)
      this.stride += travel * (2.48 - clamp(this.speed - 4.35, 0, 5.65) * 0.18);
    else this.stride = 0;
    if (!this.onOuting && this.walkingOnGround && (below || this.underground)) {
      const change = this.tunnelProgress.step(
        { x: oldX, z: oldZ, underground: below },
        { x: actor.x, z: actor.z, underground: this.underground },
        this.relocations,
        this.visited,
      );
      if (change === "discovered") return furongTunnelLandmarkId;
    }
    return this.discover();
  }
  atLandmark(id: number) {
    if (id === haiyunStudentIndex)
      return (
        this.walkingOnGround &&
        !this.underground &&
        !this.footSupport?.floor &&
        haiyunStudentApproach(this.player.x, this.player.z)
      );
    if (id === sanjiaPlazaStopId)
      return (
        this.walkingOnGround &&
        !this.underground &&
        !this.footSupport?.floor &&
        atSanjiaPlaza(this.player.x, this.player.z)
      );
    return this.landmarkDistance(id) < stampRadius(id);
  }
  private discover() {
    if (this.onOuting) return -1;
    const i = this.nearest();
    // The outdoor pin is a direction to the portal. Discovery belongs to
    // the first mural passed on foot, independently of the passport stamp.
    if (i === furongTunnelLandmarkId) return -1;
    // The historic map pin lies in the lawn, before the actual pond and forecourt.
    if (i === nanputuoIndex) {
      if (!this.walkingOnGround || !nanputuoApproach(this.player.x, this.player.z)) return -1;
    }
    if (stops[i] && !this.visited.has(i) && (i === nanputuoIndex || this.atLandmark(i))) {
      this.visited.add(i);
      return i;
    }
    return -1;
  }
}
