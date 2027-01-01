import { diningWalk, diningYaw } from "./haiyun-dining-plan";
import {
  closeRouteRecovery,
  openRouteRecovery,
  walkRouteUnavailable,
  routeUnavailableLabel,
} from "./route-recovery";
import { requiresExteriorDiscovery } from "./exterior-discovery";
import { chemistryLinkStatus } from "./chemistry-link-status";
import { chemistryBuildingOrder } from "./chemistry-directory";
import { hallKey } from "./chemistry-plan";
import {
  sanjiaPlazaPlace,
  sanjiaPlazaStopId,
  sanjiaPlazaInscription,
  sanjiaPlazaWalk,
} from "./sanjia-plaza";
import { haiyunStudentIndex } from "../../../../backend-service/landmarks";
import { atNorthGate } from "./haiyun-gate-location";
import { haiyunStudentStop } from "./haiyun-student-stop";
import { tunnelFacilityCard } from "./tunnel-facilities";
import { sanjiaPlazaName, atSanjiaPlaza } from "./sanjia-plaza-location";
import { furongFacilityCard } from "./furong-facilities";
import { furongEastGateAt } from "./furong-east-gate";
import { furongTunnelCrossingCue, furongTunnelPortalNear } from "./tunnel-progress";
import { lingyunGateApproachAt } from "./lingyun-gates";
import { canOpenMailbox } from "./mailbox-approach";
import { walkingLocation } from "./walking-location";
import { walkingArea } from "./walking-area";
import {
  nanputuoApproach,
  nanputuoIndex,
  nanputuoKey,
} from "../../../../backend-service/landmarks";
import { nanputuoStop } from "./nanputuo-stop";
import { buildingApproach } from "./building-approach";
import { libraryFrame, libraryLocal } from "./library-frame";
import { touchActions } from "./touch-actions";
import { afterPlayable } from "./daylight";
import { canWarm, prepareModules, prepareTravel } from "../../shared/warm";
import { gameTitle } from "../../shared/site";
import { artsWalk, artsCourt, entranceView } from "./arts-plan";
import { dockOrigin, dockHeading } from "./training-dock";
import { gatePoint, gates } from "./gates";
import { orbitLimit, type CarModel } from "../../../../backend-service/save";
import { west, east } from "./relief";
import { completeGrid } from "./heightmap";
import { Game, distance, stops, type Point, type WalkTarget } from "./game";
import type { WalkingGuide } from "./walking-route";
import { chenPlaque, chenWalk } from "./chen-plaza";
import {
  arrivalFraming,
  mapContext,
  songenForecourt,
  songenTower,
  loadCoastalMap,
  guide,
  mapSelection,
  previewTravel,
  travelTo,
  travelTarget,
  type PrepareArrival,
} from "./atlas";
import { seriesOf } from "../../../../backend-service/characters";
import { cars } from "./cars";
import {
  galleryHomeAt,
  districtVisits,
  exteriorVisit,
  exteriorAt,
  exteriorName,
  exteriorHint,
  isCourtyardGate,
} from "./outdoor-visit";
import { wulaoGuideAt, wulaoTrailhead } from "./wulao-guide";
import { museumApproach } from "./museum-approach";
import { scienceProgramme } from "./science-programme";
import { ClassroomLectern, classroomActivityAt } from "./classroom-lectern";
const el = (id: string) => document.getElementById(id)!;
function libraryLocation(x: number, z: number) {
  if (Math.abs(x - libraryFrame.x) > 36 || Math.abs(z - libraryFrame.z) > 24) return;
  const { u, v } = libraryLocal(x, z);
  // Limit the label to the flight, the apron and the view across the road.
  if (v < -0.69 || v > 34) return;
  const halfWidth = v < 0 ? 2.45 : v <= 9.905 ? 11.55 : 7.28;
  if (Math.abs(u) > halfWidth) return;
  return v <= 12.64 ? "图书馆 · 正门" : "图书馆";
}
function text(id: string, value: string) {
  const node = el(id);
  if (node.textContent !== value) node.textContent = value;
}
function drawMap(g: Game, full: boolean, route?: WalkingGuide, compact = false) {
  const { ctx, x, z, circle, canvas, radius: r } = mapContext(g, full, compact);
  route?.draw(ctx, x, z, full);
  ctx.textBaseline = "middle";
  stops.forEach((s, i) => {
    if (route?.id === i) circle(s.x, s.z, r + 5, "#48f6e7");
    circle(s.x, s.z, r + 2, "#123147");
    circle(s.x, s.z, r, g.visited.has(i) ? "#67ecc1" : "#ffce4c");
    if (full) {
      ctx.fillStyle = "#0b3044";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText(String(i + 1), x(s.x), z(s.z) + 1);
    }
  });
  if (!g.driving) {
    circle(g.car.x, g.car.z, 11, "#fff");
    circle(g.car.x, g.car.z, 8, cars[g.carModel].color);
  }
  ctx.save();
  ctx.translate(x(g.subject.x), z(g.subject.z));
  ctx.rotate(g.view);
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#163853";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(14, 15);
  ctx.lineTo(0, 9);
  ctx.lineTo(-14, 15);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 26px sans-serif";
  ctx.fillText("N", canvas.width / 2, 22);
  if (compact) {
    ctx.font = "bold 21px sans-serif";
    ctx.fillText("点击地图传送   ·   M 收起", canvas.width / 2, canvas.height - 24);
  }
}

const oppositePorch = (key?: string) => key === "b391424" || key === "b391428";

const arrivalNotice = (target: WalkTarget) =>
  target.key && requiresExteriorDiscovery(target.key)
    ? "已在楼外 · 沿窗墙走近可记录"
    : target.reference
      ? "已到" + target.reference.label + " · " + target.reference.hint
      : target.outside
        ? "已到" + target.outside + " · 室内暂未开放"
        : "已抵达 · " + target.name;
type WalkRequest = { guide?: WalkingGuide; failed?: boolean; followOnReady?: boolean };
type CarSelection = Pick<ReturnType<typeof import("./actors").sportsCar>, "prepare" | "select">;
export class Input {
  openReward?: () => void;
  nearbyFront?: Point & { name: string; key?: string; hint?: string };
  ride?: import("./passenger").Passenger;
  trials?: import("./trials").Trials;
  constructor(
    readonly g: Game,
    readonly prepareArrival: PrepareArrival,
    private readonly district: () => Promise<unknown>,
    private readonly selection: CarSelection,
  ) {}
  menu = el("menu") as HTMLDialogElement;
  world = el("world");
  keys = new Set<string>();
  mobile = navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches;
  private dragTouch = false;
  private goal = -1;
  private walk?: WalkRequest;
  private revisit = false;
  get navigation() {
    return this.walk?.guide;
  }
  private lastWalk?: Point & { yaw: number };
  private selectGoal(id: number) {
    closeRouteRecovery();
    this.goal = id;
    this.nextStop = undefined;
    this.arrival = undefined;
    this.revisit = id >= 0 && this.g.visited.has(id);
    this.navigation?.dispose();
    this.walk = undefined;
    this.waypoint = undefined;
    this.mapTime = -1;
  }
  private updateRoute() {
    const { g, goal, waypoint } = this;
    const destination = goal >= 0 ? goal : waypoint?.navigate ? waypoint : undefined;
    if (destination === undefined) return;
    if (goal >= 0 && g.atLandmark(goal)) {
      if (this.revisit) this.notify("已抵达 · " + stops[goal]!.name);
      // The numbered plaza route finishes at discovery range. The map and
      // passport directory use the closer walking point at the steps.
      const tower = goal === 6 && g.walkingOnGround;
      if (tower && this.navigation?.following) {
        this.clearInput();
        if (!this.steadyView) g.faceArrival(songenTower, 0, songenForecourt.pitch);
      }
      this.selectGoal(-1);
      if (tower)
        this.arrival = {
          ...songenForecourt,
          x: g.player.x,
          z: g.player.z,
          name: stops[goal]!.name,
        };
      return;
    }
    if (!g.walkingOnGround) {
      this.navigation?.dispose();
      this.walk = undefined;
      return;
    }
    // At a ticket recovery point, steer right up to the safe waiting area.
    const wait = waypoint?.key === "p389932" || waypoint?.waitingRadius !== undefined;
    // Adjacent doors share a narrow lane. Finish the approach to the
    // selected side before turning to its sign, even after a sprint.
    const lookAt = waypoint?.lookAt ?? waypoint?.entrance ?? waypoint?.outlineCenter;
    const station = waypoint?.key === "p389923" || waypoint?.key === "p389913";
    const precise =
      wait ||
      station ||
      waypoint?.key === "b392867" ||
      !!waypoint?.outlineCenter ||
      !!waypoint?.arrivalHint ||
      !!((waypoint?.entrance || waypoint?.lookAt) && waypoint.reference) ||
      !!exteriorName(waypoint?.key) ||
      waypoint?.key === wulaoTrailhead.key;
    if (
      waypoint &&
      g.underground === (waypoint.surface === "bore") &&
      (waypoint.floor === undefined || g.footSupport?.floor === waypoint.floor) &&
      (waypoint.waitingRadius === undefined || !g.footSupport?.floor) &&
      distance(g.player, waypoint) <
        (waypoint.waitingRadius ?? (station ? 0.27 : precise ? 0.4 : 1.65))
    ) {
      // End an assisted approach at the entrance. A free walker keeps control.
      if (this.navigation?.following) {
        this.clearInput();
        // Braking from a sprint and a walk leaves different sight lines.
        if (distance(waypoint, chenWalk) < 0.1 && !this.steadyView)
          g.faceArrival(chenPlaque, chenPlaque.offset, chenWalk.pitch);
        else if (lookAt && !this.steadyView && !this.keepEntranceView) {
          const frame = arrivalFraming(waypoint.key, g.firstPerson, waypoint.pitch);
          g.faceArrival(lookAt, frame.offset, frame.pitch ?? 0, waypoint.surface === "bore");
        }
      }
      this.selectGoal(-1);
      this.arrival = waypoint;
      this.nextStop = waypoint.next;
      this.notify(arrivalNotice(waypoint), { duration: 4800 });
      return;
    }
    if (!this.walk) {
      const request: WalkRequest = {};
      this.walk = request;
      void Promise.all([import("./walking-route"), this.district()])
        .then(([mod]) => {
          if (request === this.walk) request.guide = new mod.WalkingGuide(g, destination, precise);
        })
        .catch(() => {
          if (request !== this.walk) return;
          request.failed = true;
          this.notify(routeUnavailableLabel);
        });
    }
    const route = this.walk.guide;
    route?.update();
    if (
      route?.state === "ready" &&
      route.aim &&
      !g.underground &&
      !g.footSupport &&
      !g.onBridge &&
      !g.onOverpass
    ) {
      const { x, z, yaw } = g.player;
      if (!this.lastWalk || distance(g.player, this.lastWalk) > 1) this.lastWalk = { x, z, yaw };
    }
    if (this.walk.followOnReady && route && route.state !== "planning") {
      this.walk.followOnReady = false;
      if (route.state === "ready" && !route.following) route.toggleFollow(this.keepEntranceView);
    }
  }
  private async recoverRoute() {
    const { g, waypoint, walk, goal, lastWalk } = this;
    const name = waypoint?.name ?? stops[goal]?.name;
    if (!walk || !name) return;
    const start = { x: g.player.x, z: g.player.z },
      epoch = g.relocations;
    const active = () =>
      this.walk === walk &&
      this.waypoint === waypoint &&
      this.goal === goal &&
      g.relocations === epoch &&
      g.walkingOnGround &&
      distance(g.player, start) < 0.1 &&
      !this.trials?.active &&
      !this.ride?.active &&
      walkRouteUnavailable(walk.guide?.state, walk.failed);
    if (!active()) return;
    const exact = (p: Point & { yaw: number }) => {
      const landing = g.teleportLanding(p, p.yaw);
      return !!landing && distance(landing, p) < 0.01;
    };
    const returnTo =
      lastWalk && distance(lastWalk, start) > 1 && exact(lastWalk) ? lastWalk : undefined;
    const look = waypoint?.lookAt ?? waypoint?.entrance ?? waypoint?.outlineCenter;
    const outside =
      waypoint &&
      !waypoint.floor &&
      waypoint.surface !== "bore" &&
      !waypoint.reference &&
      (waypoint.manualEntrance ||
        !!waypoint.outlineCenter ||
        (!!waypoint.key && requiresExteriorDiscovery(waypoint.key)))
        ? { ...waypoint, yaw: look ? Math.atan2(look.x - waypoint.x, waypoint.z - look.z) : g.view }
        : undefined;
    const restart = outside && exact(outside) ? outside : undefined;
    this.releaseMouse();
    this.clearInput();
    const choice = await openRouteRecovery({
      destination: name,
      canReturn: !!returnTo,
      canRestart: !!restart,
      canExit: !!walk.guide?.fieldExit(),
    });
    if (!choice || !active()) return;
    if (choice === "exit") {
      const exit = walk.guide?.fieldExit();
      if (!exit) return this.notify("开口前有阻挡，请稍后重试");
      this.followPoint(exit, false);
      this.updateRoute();
      if (this.walk) this.walk.followOnReady = true;
      this.notify("按住前进，经开口走向篮球场");
      return;
    }
    const point = choice === "return" ? returnTo : restart;
    if (!point) return;
    this.prepareArrival(point, () => {
      if (!active()) return;
      if (
        !exact(point) ||
        !g.walkTo(point, point.yaw, choice === "restart" ? waypoint?.pitch : undefined)
      )
        return this.notify("落脚点已被占用，仍在原处");
      g.stampArrival = undefined;
      if (choice === "restart" && waypoint) this.followPoint(waypoint, true);
      else this.finishTravel("已回到上次可导航位置");
    });
  }
  private waypoint?: WalkTarget & { navigate: boolean };
  openMural?: () => void;
  readInscription?: () => void;
  openMuseum?: (site: string) => void;
  captureClassroomWindow?: () => Promise<Blob>;
  private programme = scienceProgramme(this);
  recital?: ReturnType<typeof import("./arts/recital").recital>;
  nanguangMeal?: ReturnType<typeof import("./nanguang-meal").createNanguangMeal>;
  street?: ReturnType<typeof import("./street-visit").startStreetVisit>;
  furongSupper?: ReturnType<typeof import("./furong-supper").createFurongSupper>;
  furongWater?: ReturnType<typeof import("./furong-water-hud").createFurongWaterHud>;
  get diningChair() {
    return (
      this.haiyunDining?.chair ??
      this.furongSupper?.chair ??
      this.furongWater?.chair ??
      this.nanguangMeal?.chair ??
      this.qinyeSeat?.chair
    );
  }
  get diningSeatActive() {
    return !!this.diningChair;
  }
  reading?: ReturnType<typeof import("./reading-hud").createReadingHud>;
  haiyunDining?: ReturnType<typeof import("./haiyun-dining-hud").createHaiyunDining>;
  classWalk?: ReturnType<typeof import("./haiyun-class-walk-hud").createHaiyunClassWalkHud>;
  class202?: ReturnType<typeof import("./haiyun-202-hud").createHaiyun202Hud>;
  physics?: ReturnType<typeof import("./physics-hud").createPhysicsHud>;
  qinyeSeat?: ReturnType<typeof import("./qinye-seat-hud").createQinyeSeatHud>;
  private classroomLectern?: ClassroomLectern;
  // A named walk destination can be much closer than the nearest scored landmark.
  private arrival?: WalkTarget;
  get arrivalKey() {
    return this.arrival?.key;
  }
  lap?: ReturnType<typeof import("./haiyun-lap-hud").createHaiyunLapHud>;
  private get keepEntranceView() {
    return !!this.waypoint?.manualEntrance;
  }
  private nextStop?: WalkTarget["next"];
  get atExteriorReference() {
    const target = this.waypoint?.navigate ? this.waypoint : this.arrival;
    if (target?.reference?.hideStamp || (target?.key && districtVisits()?.bank(target.key)))
      return true;
    const g = this.g;
    return (
      g.walkingOnGround &&
      !g.underground &&
      !!(furongEastGateAt(g.player.x, g.player.z) ?? lingyunGateApproachAt(g.player.x, g.player.z))
        ?.place.noStamp
    );
  }
  get stampFocus() {
    return this.waypoint?.navigate ? this.waypoint.key : this.arrival?.key;
  }
  private facing(): WalkTarget | undefined {
    // A visitor can also reach these steps on foot or come back down the
    // stairs after the original route has ended.
    if (this.waypoint?.navigate || this.goal >= 0 || this.g.underground) return;
    const { x, z } = this.g.player;
    const home =
      this.g.walkingOnGround &&
      !this.g.footSupport?.floor &&
      districtVisits()?.shijingHomeApproach(x, z);
    if (home)
      return {
        key: home.key,
        name: home.name,
        x,
        z,
        entrance: { x: home.look[0], z: home.look[1] },
        pitch: home.pitch,
      };
    if (this.g.walkingOnGround && !this.g.footSupport?.floor && x < -980) {
      const key = exteriorAt(x, z);
      if (key && chemistryBuildingOrder.has(key)) {
        const front = exteriorVisit(key);
        const name = exteriorName(key);
        if (front && name)
          return {
            key,
            name,
            x,
            z,
            entrance: { x: front.look[0]!, z: front.look[1]! },
            pitch: front.pitch,
          };
      }
    }
    const target = this.arrival;
    if (
      (target?.entrance || target?.lookAt || target?.outlineCenter) &&
      this.g.walkingOnGround &&
      !this.g.footSupport?.floor &&
      (target.outside ||
        target.key === "b377588" ||
        target.key === "b382375" ||
        target.key === "b382373" ||
        target.key === "b382419" ||
        target.key === "b382417" ||
        target.key === "b382413" ||
        target.key === "b392865" ||
        target.key === "b392867" ||
        target.key === "p389923" ||
        target.key === "p389913" ||
        target.key === nanputuoKey ||
        !!target.reference ||
        !!target.outlineCenter ||
        !!target.arrivalHint ||
        !!exteriorName(target.key) ||
        target.key === wulaoTrailhead.key)
    )
      return target;
  }
  private cameraAction() {
    const button = el("center");
    const target = this.facing();
    const action = target
      ? "面向" + (target.outside ? "颂恩楼" : target.name.split("（")[0])
      : this.navigation?.canRecenter
        ? "沿路线回正"
        : "视角回正";
    if (button.getAttribute("aria-label") === action) return;
    button.setAttribute("aria-label", action);
    button.title = target && oppositePorch(target.key) ? action : action + " (C)";
    if (target?.key === hallKey) button.dataset.aim = "看楼梯";
    else if (
      target?.key &&
      (chemistryBuildingOrder.has(target.key) || districtVisits()?.bank(target.key))
    )
      button.dataset.aim = "看入口";
    else if (target)
      button.dataset.aim =
        target.key === sanjiaPlazaPlace.key
          ? "看题字"
          : target.key?.startsWith("nanguang-trail-") || target.key === "b382436"
            ? "看石阶"
            : oppositePorch(target.key)
              ? "看入口"
              : target.outside || target.key === songenForecourt.key
                ? "面向主楼"
                : target.key === wulaoTrailhead.key
                  ? "面向石阶"
                  : target.key === "p389923"
                    ? "看站牌"
                    : target.outlineCenter || target.reference
                      ? "面向楼体"
                      : isCourtyardGate(target.key)
                        ? "面向院门"
                        : target.key === "b389867"
                          ? "面向标识"
                          : "面向正门";
    else if (this.navigation?.canRecenter) button.dataset.aim = "回正";
    else delete button.dataset.aim;
  }
  private centerView = () => {
    const target = this.facing();
    const focus = target?.lookAt ?? target?.entrance ?? target?.outlineCenter;
    if (target && focus) {
      // Only an explicit tap/key may realign a reduced-motion or manual view.
      const g = this.g;
      g.recenter();
      const frame = arrivalFraming(target.key, g.firstPerson, target.pitch);
      g.view = g.player.yaw = Math.atan2(focus.x - g.player.x, g.player.z - focus.z) - frame.offset;
      g.pitch = frame.pitch ?? 0;
      return;
    }
    if (this.navigation?.canRecenter && this.navigation.recenterView()) return;
    if (this.navigation) this.navigation.following = false;
    this.g.recenter();
  };
  followPoint = (point: WalkTarget, walked: boolean) => {
    const record = point.key && (furongFacilityCard(point.key) ?? tunnelFacilityCard(point.key));
    if (record) return this.notify(record.access.hint);
    this.finishTravel(
      walked ? arrivalNotice(point) : "指向 · " + point.name,
      -1,
      walked && !point.name.startsWith("AED") ? point.name : undefined,
    );
    if (walked && this.arrival) {
      this.arrival = { ...point, x: this.g.subject.x, z: this.g.subject.z };
      this.nextStop = point.next;
    }
    this.waypoint = { ...point, navigate: !walked };
    this.mapTime = -1;
  };
  noticeTimer = 0;
  lastMode = "";
  mapTime = -1;
  private radar = "";
  private radarAreas?: Game["areas"];
  stick = el("stick");
  knob = this.stick.firstElementChild as HTMLElement;
  pointer = -1;
  private origin?: DOMRect;
  private clearTaps = touchActions(el("hud"));
  private holds = new Map<string, number>();
  private release(id: string) {
    this.holds.delete(id);
    this.keys.delete(id);
    el(id).classList.remove("held");
  }
  look?: PointerEvent;
  private mouseLook?: "requesting" | "active";
  readonly canLock =
    !this.mobile &&
    typeof this.world.requestPointerLock === "function" &&
    typeof document.exitPointerLock === "function";
  h = 0;
  v = 0;
  get locked() {
    return document.pointerLockElement === this.world;
  }
  get lookHint() {
    if (this.locked) return "<kbd>Esc</kbd> 释放鼠标";
    return this.canLock ? "<kbd>单击画面</kbd> 锁定鼠标" : "<kbd>拖动</kbd> 环顾";
  }
  releaseMouse() {
    this.mouseLook = undefined;
    if (this.locked) document.exitPointerLock();
  }
  // A local visit may start mid-stride. Clear momentum and held controls
  // both before loading and when the player opens the activity.
  pauseVisit() {
    this.releaseMouse();
    this.clearInput();
    this.g.speed = 0;
    el("compact").hidden = true;
  }
  notify(text: string, { duration = 2400, discovery = false } = {}) {
    const output = el("notice");
    output.textContent = text;
    output.classList.toggle("discovery", discovery);
    output.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (output.hidden = true), duration);
  }
  refresh(time: number) {
    const mode = this.g.driving;
    const flying = this.g.flying;
    const { biking, boating, falling } = this.g;
    const room = this.g.seated || !!this.g.footSupport?.floor || !!this.g.indoorRoom;
    const walkView = this.g.canWalkView || !!this.diningSeatActive;
    const flightBlocked = this.g.flightBlockedReason !== undefined;
    const state = [
      mode,
      flying,
      falling,
      biking,
      boating,
      this.g.paddle === "kayak",
      this.g.paddle === "sup",
      this.g.underground,
      this.g.onRoof,
      this.g.onBridge,
      this.g.approachingRoof,
      this.g.character,
      room,
      walkView,
      flightBlocked,
      this.g.canChangeArmor,
      this.g.preparingFlight,
      this.g.styles.ironman,
    ].join("|");
    if (state !== this.lastMode) {
      const wasBoat = this.world.dataset.travel === "water";
      this.world.dataset.surface = this.g.onBridge
        ? "bridge"
        : this.g.onRoof
          ? "roof"
          : this.g.underground
            ? "tunnel"
            : flying
              ? "air"
              : boating
                ? "water"
                : "ground";
      this.lastMode = state;
      // Sprint and brake share a button. A held sprint must never turn
      // into braking when a different finger boards the car (or vice versa).
      const previousCar = this.world.dataset.travel === "car";
      if (mode !== previousCar) {
        this.release("boost");
        this.release("gas");
      }
      // Descending onto water can deploy the canopy without a button
      // press. Retire powered controls while keeping the steering thumb.
      if (!flying || falling) {
        this.release("rise");
        this.release("sink");
      }
      if (falling) this.release("boost");
      this.world.dataset.travel = mode
        ? "car"
        : falling
          ? "drop"
          : boating
            ? "water"
            : flying
              ? biking
                ? "wing"
                : "jet"
              : biking
                ? "bike"
                : "walk";
      if (boating && !wasBoat)
        this.notify(
          this.g.paddle
            ? "已登上" + (this.g.paddle === "kayak" ? "皮划艇" : "桨板") + " · 靠岸自动下艇"
            : "已登上摩托艇 · 可直接腾云",
        );
      else if (wasBoat && !boating && !flying && !mode) this.notify("已靠岸 · 恢复步行");
      el("actions").classList.toggle("flying", flying);
      el("actions").classList.toggle("travel", !mode);
      el("flight").hidden = flightBlocked;
      const armor = el("armor");
      armor.hidden = !this.g.canChangeArmor;
      if (!armor.hidden) {
        const action = this.g.styles.ironman === 1 ? "卸甲" : "着甲";
        armor.querySelector("span")!.textContent = action;
        armor.title = action + " (T)";
        armor.setAttribute("aria-label", action);
      }
      const flightAction = this.g.preparingFlight
        ? "取消"
        : falling
          ? "复飞"
          : flying
            ? "降落"
            : "腾云";
      el("flight").querySelector("span")!.textContent = flightAction;
      el("flight").title = (this.g.preparingFlight ? "取消起飞" : flightAction) + " (F)";
      el("bike").hidden = room || mode || boating || falling || this.g.onRoof || this.g.onBridge;
      const bikeAction = flying
        ? biking
          ? this.g.flightName.slice(-2)
          : "飞翼"
        : biking
          ? "下摩托"
          : "摩托";
      el("bike").querySelector("span")!.textContent = bikeAction;
      el("bike").title = bikeAction + " (B)";
      el("rise").hidden = el("sink").hidden = !flying || falling;
      el("perspective").hidden = !walkView && !mode && !flying && !biking && !boating;
      el("boost").hidden = falling;
      el("boost").textContent = mode
        ? "刹车"
        : biking
          ? "氮气"
          : flying || boating
            ? "加速"
            : "冲刺";
      el("gas").hidden = !mode;
      el("vehicle").hidden = !(mode || biking || boating || flying);
      const movement = falling
        ? "<kbd>W A S D</kbd> 调整落点 <kbd>F</kbd> 复飞"
        : flying
          ? "<kbd>W A S D</kbd> 飞行 <kbd>空格</kbd> 上升 <kbd>Q</kbd> 下降 <kbd>Shift</kbd> 加速"
          : mode
            ? "<kbd>W S</kbd> 油门 / 倒车 <kbd>A D</kbd> 转向 <kbd>空格</kbd> 刹车"
            : boating
              ? "<kbd>W A S D</kbd> " +
                (this.g.paddle ? "划桨" : "驾艇") +
                " <kbd>Shift</kbd> 加速 · 靠岸自动下艇"
              : "<kbd>W A S D</kbd> 移动 <kbd>Shift</kbd> 加速 <kbd>Esc</kbd> 菜单 <kbd>N</kbd> 时段";
      el("help").innerHTML =
        `<span class="movement">${movement}</span><span id="lookHint">${this.lookHint}</span>` +
        '<span class="mapShortcut"><kbd>M</kbd> 地图</span>';
    }
    if (walkView || mode || flying || boating || biking) {
      const view = el("perspective").querySelector("span")!;
      const label = mode
        ? this.g.hoodView
          ? "跟车视角"
          : "车头视角"
        : (walkView ? this.g.roomView : this.g.firstPerson)
          ? "第三人称"
          : "第一人称";
      if (view.textContent !== label) view.textContent = label;
    }
    const beside = !mode && this.g.canEnter;
    const launch =
      !mode && !beside && !this.ride?.active && !this.trials?.active && this.g.canBoardFurong;
    const enter = el("enter");
    enter.toggleAttribute("hidden", !mode && !beside && !launch);
    const enterLabel = enter.querySelector("span")!;
    const action = mode ? "下车" : launch ? "上艇" : "上车";
    if (enterLabel.textContent !== action) enterLabel.textContent = action;
    const choice = el("changeCar");
    const show =
      beside &&
      !this.trials?.active &&
      !this.ride?.active &&
      !this.g.seated &&
      !this.diningSeatActive;
    choice.toggleAttribute("hidden", !show);
    el("carPicker").toggleAttribute("hidden", !show);
    const model = this.g.carModel;
    if (choice.dataset.model !== model) {
      choice.dataset.model = model;
      text("carName", cars[model].label);
      choice.querySelector("svg")!.style.color =
        model === "gt3" || model === "electric" ? "" : cars[model].color;
      choice.title = "换成" + cars[cars[model].next].label + " (X)";
    }
    // Slice an outstanding search over animation frames. Updating the rest of
    // the map at its normal rate keeps the HUD cheap while following a route.
    if (
      !this.trials?.active &&
      this.walk?.guide?.state === "planning" &&
      time - this.mapTime < 0.08
    ) {
      this.walk.guide.update();
      if (this.walk.guide.state !== "planning") this.mapTime = -1;
    }
    if (time - this.mapTime < 0.08) return;
    this.mapTime = time;
    const speed = (this.g.speed < 0 ? "R " : "") + Math.round(Math.abs(this.g.speed) * 3.6);
    text("speed", speed);
    if (flying && !falling) {
      const label = this.g.overBridge ? "桥面降落" : this.g.overRoof ? "屋顶降落" : "降落";
      const action = el("flight");
      if (action.querySelector("span")!.textContent !== label) {
        action.querySelector("span")!.textContent = label;
        action.title = label + " (F)";
      }
    }
    this.programme.refresh();
    el("muralVisit").hidden =
      !this.g.underground ||
      !this.g.walkingOnGround ||
      this.g.seated ||
      !!this.trials?.active ||
      !!this.furongWater?.active;
    if (this.trials?.active) el("bankGuide").hidden = true;
    if (this.trials?.active) {
      this.classroomLectern?.offer(undefined);
      return;
    }
    const { x, z } = this.g.subject;
    const closest = this.g.underground
      ? stops[16]!
      : this.g.walkingOnGround
        ? walkingArea(this.g)
        : (this.g.areaAt(x, z) ?? stops[this.g.nearest()]!);
    if (
      this.arrival &&
      (distance(this.arrival, this.g.subject) >
        (this.arrival.reference?.hostKey
          ? 5
          : this.arrival.reference
            ? 22
            : isCourtyardGate(this.arrival.key)
              ? 6
              : 12) ||
        flying ||
        boating ||
        this.g.underground !== (this.arrival.surface === "bore") ||
        this.g.onBridge)
    ) {
      if (this.arrival.reference) this.nextStop = undefined;
      if ((this.arrival.outside || this.arrival.reference) && !this.waypoint?.navigate)
        this.waypoint = undefined;
      this.arrival = undefined;
    }
    const support = this.g.footSupport;
    // A ground-floor meeting label must not follow a visitor up the stairs.
    if (support?.floor && this.arrival?.key === "teaching-arch-meeting") {
      this.arrival = undefined;
      if (!this.waypoint?.navigate) this.waypoint = undefined;
    }
    // After stepping inside, retire the pin used for "在此步行".
    // Explicit routes from the map have their own arrival conditions.
    if (support?.floor && this.waypoint?.entrance && !this.waypoint.navigate) {
      this.waypoint = undefined;
      this.arrival = undefined;
    }
    const approach =
      this.g.walkingOnGround && !this.g.underground ? buildingApproach(x, z) : undefined;
    const museum =
      this.g.walkingOnGround && !this.g.underground && !support?.floor
        ? museumApproach(x, z)
        : undefined;
    const temple =
      this.g.walkingOnGround && !support?.floor && !this.g.underground
        ? nanputuoApproach(x, z)
        : undefined;
    const outdoor = this.g.walkingOnGround && !support?.floor && !this.g.underground;
    const east = x > 950 && x < 1360 && z < -256 && z > -735 ? districtVisits() : undefined;
    const localRoom =
      east && (outdoor || this.g.seated)
        ? east.haiyunIndoorLocation(x, z, support?.y ?? this.g.height)
        : undefined;
    const wing =
      east && (outdoor || !!support?.deck.count)
        ? east.haiyunWingForKey(east.haiyunWingStampAt(x, z))
        : undefined;
    if (
      this.arrival?.key &&
      districtVisits()?.haiyunWingForKey(this.arrival.key) &&
      this.arrival.key !== wing?.key
    ) {
      this.arrival = undefined;
      if (!this.waypoint?.navigate) this.waypoint = undefined;
    }
    const blockFront = outdoor
      ? (districtVisits()?.haiyunEastLocationAt(this.g) ??
        districtVisits()?.haiyunBlockLocationAt(this.g) ??
        districtVisits()?.haiyunWestLocationAt(this.g))
      : undefined;
    const haiyun =
      (outdoor ? districtVisits()?.haiyunEdgeLocationAt(x, z) : undefined) ??
      (outdoor && "specificLocation" in closest && closest.specificLocation
        ? closest
        : undefined) ??
      localRoom ??
      (blockFront ? { name: blockFront.name, en: "HAIYUN" } : undefined) ??
      (outdoor ? districtVisits()?.haiyunAcademicLocation(x, z) : undefined) ??
      (outdoor
        ? (districtVisits()?.teachingFrontLocation(x, z) ?? districtVisits()?.haiyunLocation(x, z))
        : undefined);
    const location = haiyun ?? walkingLocation(this.g, closest, outdoor);
    const walking = this.g.walkingOnGround && !this.g.underground;
    const link = walking ? chemistryLinkStatus(this.g, support) : undefined;
    const bank =
      walking && x > -490 && x < -310 && z > -119 && z < -54
        ? districtVisits()?.bankAt(x, z)
        : undefined;
    this.refreshBankGuide(walking);
    const gallery =
      support?.floor && this.g.walkingOnGround && !this.g.underground
        ? galleryHomeAt(x, z)
        : undefined;
    const groveStop =
      this.arrival?.key === "nanguang-garden" || this.arrival?.key?.startsWith("nanguang-trail-");
    const gate = walking ? (furongEastGateAt(x, z) ?? lingyunGateApproachAt(x, z)) : undefined;
    const northHousingGate = outdoor && atNorthGate(x, z);
    const shijing = outdoor ? districtVisits()?.shijingHomeApproach(x, z) : undefined;
    const trail = outdoor ? wulaoGuideAt(this.g.subject, this.g.view) : undefined;
    const door = outdoor ? exteriorAt(x, z) : gallery;
    // The two facing porches share a lawn. Retire the close-up on
    // leaving the named porch, before reaching its opposite number.
    if (this.arrival && oppositePorch(this.arrival.key) && door !== this.arrival.key) {
      this.arrival = undefined;
      if (!this.waypoint?.navigate) this.waypoint = undefined;
    }
    // Walking onto an adjacent doorstep retires the previous close-up.
    if (
      door &&
      this.arrival &&
      door !== (this.arrival.reference?.hostKey ?? this.arrival.key) &&
      (this.arrival.reference?.hostKey || exteriorName(this.arrival.key))
    ) {
      if (this.arrival.reference) this.nextStop = undefined;
      this.arrival = undefined;
      if (!this.waypoint?.navigate) this.waypoint = undefined;
    }
    const library = outdoor ? libraryLocation(x, z) : undefined;
    const nearby = this.nearbyFront;
    const frontage =
      nearby && this.g.walkingOnGround && !this.g.underground && distance(this.g.player, nearby) < 3
        ? nearby.name
        : undefined;
    const nearestName =
      link?.name ??
      bank?.bank.name ??
      trail?.name ??
      gate?.place.name ??
      wing?.name ??
      haiyun?.name ??
      shijing?.name ??
      (this.arrival?.reference &&
      (this.arrival.key === door || this.arrival.reference.hostKey === door)
        ? this.arrival.reference.label
        : undefined) ??
      exteriorName(door) ??
      temple?.label ??
      (library && !this.arrival?.reference
        ? library
        : museum === "b382375"
          ? "鲁迅纪念馆 · 集美一"
          : museum === "b382373"
            ? "百年校史馆 · 群贤一"
            : approach === "b382419"
              ? "祖营楼（嘉庚四）"
              : approach === "b382417"
                ? "钟铭选楼（嘉庚五）"
                : support?.floor
                  ? closest.name
                  : (this.arrival?.reference?.label ??
                    this.arrival?.outside ??
                    (groveStop ? undefined : this.arrival?.name) ??
                    frontage));
    const local = nearestName === sanjiaPlazaName && !atSanjiaPlaza(x, z) ? undefined : nearestName;
    const sign = support?.floor ? this.g.walks?.roomAt(x, z, support.y) : undefined;
    const atLectern =
      support?.floor === 2 && !support.deck.count && sign
        ? classroomActivityAt(closest.name, sign, x, z)
        : undefined;
    if (atLectern) this.classroomLectern ??= new ClassroomLectern(this);
    this.classroomLectern?.offer(atLectern);
    const classroom = sign?.code;
    const onFoot = support?.deck.count
      ? "楼梯"
      : support?.floor
        ? support.deck.platform
          ? "楼梯平台"
          : support.floor + " 楼" + (classroom ? " · " + classroom + " 教室" : "")
        : "";
    const label = el("location");
    const name =
      this.g.onBridge || this.g.approachingBridge ? this.g.bridgeName : (local ?? location.name);
    if (label.textContent !== name) {
      // Keep the personal name together when the map and controls leave two lines.
      if (name === "陈嘉庚雕像" || name === "陈嘉庚铜像") {
        const person = document.createElement("span");
        person.textContent = "陈嘉庚";
        person.style.whiteSpace = "nowrap";
        label.replaceChildren(person, name.slice(3));
      } else label.textContent = name;
    }
    const roadGrade = Math.round(
      100 * this.g.groundGrade(this.g.subject.yaw) * (this.g.speed < 0 ? -1 : 1),
    );
    const gradeLabel =
      Math.abs(roadGrade) >= 3 && Math.abs(this.g.speed) > 0.2
        ? (roadGrade > 0 ? "上坡 " : "下坡 ") + Math.abs(roadGrade) + "%"
        : "";
    text(
      "english",
      (falling
        ? this.g.approachingBridge
          ? this.g.waitingForBus && this.g.touchdownClearance < 4.6
            ? "等待车辆通过"
            : "桥面降落中"
          : this.g.approachingRoof
            ? "屋顶降落中"
            : "降落中"
        : this.g.onRoof
          ? "屋顶步行"
          : flying
            ? biking
              ? "飞翼"
              : this.g.flightName
            : boating
              ? this.g.paddle === "sup"
                ? "桨板"
                : this.g.paddle === "kayak"
                  ? "皮划艇"
                  : "水上摩托"
              : (trail ? trail.area + (onFoot ? " · " + onFoot : "") : "") ||
                onFoot ||
                gradeLabel ||
                (this.g.onBridge
                  ? "桥面步行"
                  : biking
                    ? "摩托"
                    : local && local !== location.name
                      ? "步行"
                      : location.en.toUpperCase())) +
        (this.g.height > 1 ? "  ·  高度 " + Math.round(this.g.height) + " m" : ""),
    );
    text("count", this.g.visited.size + " / " + stops.length);
    this.updateRoute();
    this.cameraAction();
    const route = this.walk?.guide;
    const reference = this.arrival?.reference;
    const onward = this.arrival?.outside
      ? "学生事务大厅 · 室内暂未开放  ›  去颂恩楼前庭"
      : this.nextStop &&
        (reference
          ? reference.hint + "  ›  去" + this.nextStop.name
          : "下一站 · " + this.nextStop.name);
    const portal = outdoor && furongTunnelPortalNear(x, z);
    const gateHint =
      outdoor && !this.navigation?.following
        ? districtVisits()?.furongTunnelGateHint(x, z, this.g.view)
        : undefined;
    const nearHint =
      gateHint ??
      (outdoor && !this.navigation?.following
        ? (districtVisits()?.xiliGateStatusAt(x, z)?.hint ??
          districtVisits()?.xiliLandingHint(x, z, support))
        : undefined) ??
      (northHousingGate
        ? "这里是教工住宅。去学生公寓请沿街上坡，在地图查「厦大学生公寓」。"
        : undefined) ??
      trail?.hint ??
      shijing?.access.hint ??
      this.arrival?.arrivalHint ??
      exteriorHint(door ?? this.arrival?.key) ??
      (frontage && frontage === local ? nearby?.hint : undefined) ??
      (portal
        ? "芙蓉隧道" + (portal === "west" ? "西口" : "东口") + " · 走过第一幅墙绘点亮地标"
        : undefined);
    const arrivalHint = onward
      ? undefined
      : reference
        ? reference.label + " · " + reference.hint
        : nearHint
          ? nearHint
          : library || this.arrival?.key === "b382413"
            ? "图书馆 · 可上正阶，阅览室暂未开放"
            : temple
              ? "南普陀寺 · 可到山门前参观，殿内未开放"
              : approach === "b382419" || this.arrival?.key === "b382419"
                ? "祖营楼 · 仅外观"
                : this.arrival?.key === "b377588"
                  ? "颂恩楼 · 可上正阶参观门廊"
                  : undefined;
    guide(
      this.g,
      this.goal,
      this.waypoint,
      route,
      !!this.walk && !route && !this.walk.failed,
      this.g.dismountHint ??
        link?.hint ??
        (walking && !this.navigation?.following
          ? districtVisits()?.teachingPassageHint({ x, z }, support?.floor ?? 0)
          : undefined) ??
        (gallery ? exteriorHint(gallery) : undefined) ??
        (bank && sign?.hint && bank.zone === "interior"
          ? sign.hint + " · 护照收录" + bank.bank.hostName + "，请到宿舍门前打卡"
          : sign?.hint) ??
        (gate && !onward && !reference ? gate.hint : undefined) ??
        (trail && !onward ? trail.hint : undefined) ??
        support?.deck.hint ??
        wing?.access.hint ??
        arrivalHint ??
        blockFront?.hint ??
        localRoom?.hint,
      this.g.walkingOnGround ? onward : undefined,
      museum,
      this.walk?.failed,
    );
    // The radar shows no moving traffic. Repaint after a route calculation,
    // a change to the survey or a change in the actual markers.
    const radar = [
      x,
      z,
      this.g.view,
      mode,
      this.g.car.x,
      this.g.car.z,
      this.g.carModel,
      completeGrid,
      ...this.g.visited,
    ].join("/");
    if (!route && radar === this.radar && this.g.areas === this.radarAreas) return;
    this.radar = route ? "" : radar;
    this.radarAreas = this.g.areas;
    drawMap(this.g, false, route);
    if (!el("compact").hidden) drawMap(this.g, true, route, true);
  }
  private refreshBankGuide(walking: boolean) {
    const button = el("bankGuide");
    const visits = districtVisits();
    const guide = visits?.bankGuide;
    const { x, z } = this.g.player;
    const free = walking && !this.waypoint?.navigate && this.goal < 0 && !this.g.seated;
    const start = free && guide && visits?.bankGuideAt(x, z, this.g.height);
    const next =
      free &&
      guide &&
      this.arrival?.key === guide.firstKey &&
      this.arrival &&
      distance(this.arrival, this.g.player) < 4;
    const key = start ? guide.firstKey : next ? guide.nextKey : undefined;
    button.hidden = !key;
    if (button.dataset.stop === key) return;
    if (!key) {
      delete button.dataset.stop;
      button.onclick = null;
      return;
    }
    button.dataset.stop = key;
    button.textContent = start ? "新生校园指引 · 去芙蓉4红灯笼" : "下一站 · 三家村广场题字石";
    button.onclick = async () => {
      const current = button.onclick;
      try {
        const { directoryPlaces, walkTarget } = await import("./campus-index");
        if (button.onclick !== current || button.hidden || this.menu.open) return;
        const place = directoryPlaces.find((entry) => entry.key === key);
        if (!place) return;
        this.followPoint(walkTarget(place), false);
        this.updateRoute();
        if (this.walk) this.walk.followOnReady = true;
        this.notify("按住前进，沿路线步行到" + place.name);
      } catch {
        this.notify("校园指引暂不可用，请稍后重试");
      }
    };
  }
  interact = () => {
    if (
      this.street?.interact() ||
      this.furongSupper?.interact() ||
      this.furongWater?.interact() ||
      this.nanguangMeal?.interact() ||
      this.lap?.interact() ||
      this.reading?.interact() ||
      this.haiyunDining?.interact() ||
      this.class202?.interact() ||
      this.physics?.interact() ||
      this.qinyeSeat?.interact()
    )
      return;
    if (this.recital?.enter()) return;
    if (this.classroomLectern?.enter()) return;
    if (this.programme.open()) return;
    // A map jump can put a walker beside a car that was out of range.
    // Do not start driving until its body has actually joined the scene.
    if (
      !this.g.driving &&
      this.g.canEnter &&
      this.world.dataset.carModel !== this.g.carModel &&
      this.world.dataset.carPreview !== this.g.carModel
    ) {
      this.notify(
        this.world.dataset.carModel === "error" ? "跑车加载失败，请刷新重试" : "跑车加载中，请稍候",
      );
      return;
    }
    const msg = this.g.interact();
    if (msg) this.notify(msg);
    else if (el("notice").textContent === "请先刹车停稳") el("notice").hidden = true;
    this.refresh(performance.now() / 1000);
  };
  browseCars?: (panel: HTMLDialogElement, current: CarModel) => Promise<CarModel | undefined>;
  private changeCar = async (browse = false) => {
    const button = el("changeCar") as HTMLButtonElement;
    const garage = el("garageOpen") as HTMLButtonElement;
    const available = () =>
      !this.g.driving &&
      !this.g.seated &&
      !this.diningSeatActive &&
      this.g.canEnter &&
      !this.ride?.active &&
      !this.trials?.active &&
      !document.querySelector("dialog[open]") &&
      el("viewfinder").hidden;
    if (button.disabled || !available()) return;
    const original = this.g.carModel;
    const location = this.g.relocations;
    button.disabled = garage.disabled = true;
    const busy = browse ? garage : button;
    busy.setAttribute("aria-busy", "true");
    let panel: HTMLDialogElement | undefined;
    try {
      let model: CarModel | undefined;
      if (browse) {
        this.releaseMouse();
        this.clearInput();
        panel = document.createElement("dialog");
        panel.id = "garage";
        panel.setAttribute("aria-label", "车库");
        panel.innerHTML =
          '<div class="buttons"><span role="status">正在打开车库…</span><button>取消</button></div>';
        panel.querySelector("button")!.onclick = () => panel?.close();
        document.body.append(panel);
        panel.showModal();
        model = await this.browseCars?.(panel, original);
        if (!model || model === original) return;
      } else {
        model = cars[original].next;
      }
      await this.selection.prepare(model);
      // Never apply a stale choice after moving, boarding or changing save.
      if (!available() || this.g.relocations !== location || this.g.carModel !== original) return;
      if (!this.g.canPark(model)) {
        this.notify("车位空间不足，已保留原车");
        return;
      }
      if (!this.selection.select(this.g, model)) {
        this.notify("车辆未就绪，已保留原车");
        return;
      }
      this.refresh(performance.now() / 1000);
    } catch {
      this.notify("换车失败，已保留原车，请刷新重试");
    } finally {
      panel?.close();
      panel?.remove();
      button.disabled = garage.disabled = false;
      busy.removeAttribute("aria-busy");
    }
  };
  private releaseStick() {
    this.pointer = -1;
    this.origin = undefined;
    this.h = this.v = 0;
    this.stick.style.top = "";
    this.knob.style.transform = "";
  }
  clearInput = () => {
    this.releaseStick();
    this.look = undefined;
    this.keys.clear();
    this.clearTaps();
    for (const id of this.holds.keys()) this.release(id);
  };
  jump(point: Point, id = -1) {
    const full = this.menu.open;
    const driving = this.g.driving;
    this.prepareArrival(travelTarget(this.g, point, id), () => {
      if (full ? !this.menu.open : el("compact").hidden) return;
      if (driving !== this.g.driving) return;
      const result = travelTo(this.g, point, id);
      if (!result) {
        const message = "附近没有安全落点，请重新选择陆地";
        if (this.menu.open) el("mapHint").textContent = message;
        else this.notify(message);
        return;
      }
      this.finishTravel(result);
    });
  }
  finishTravel(result: string, goal = -1, destination?: string, key?: string) {
    this.clearInput();
    this.selectGoal(goal);
    this.arrival = destination
      ? { x: this.g.subject.x, z: this.g.subject.z, name: destination, key }
      : undefined;
    this.menu.close();
    el("compact").hidden = true;
    this.refresh(performance.now() / 1000);
    this.notify(result);
  }
  // Install the click handler together with the tour. Once the camera is
  // open, "walk from here" never yields to a different scene or input.
  bindGuide({
    guideEntries,
    walkFromScene,
    stairStarts,
    muralWalkPose,
    muralOffset,
  }: typeof import("./scene-guide")) {
    el("visitSite").onclick = () => {
      const name = (el("placeStudy") as HTMLSelectElement).value;
      const start: Record<string, [Point, number, number]> = {
        海韵学生公寓餐厅: [diningWalk, -diningYaw, -0.24],
        陈嘉庚铜像: [chenWalk, chenWalk.yaw, chenWalk.pitch],
        "艺术学院 · 穿楼通道": [artsWalk[0]!, -artsCourt.yaw, 0.05],
        艺术学院: [entranceView.point, entranceView.yaw, entranceView.pitch],
        厦门软件园一期: [{ x: 979, z: 477 }, 1.66, -0.15],
        大南校门公交场站: [{ x: -774.268, z: -555.198 }, 2.35, -0.09],
      };
      const entry = guideEntries.get(name)?.entry;
      const angle = Number(el("sceneGuide").dataset.angle);
      // Opposite-verge and elevated library lenses share one safe walking start.
      const library = entry?.id === "library" || name === "思明校区图书馆总馆";
      const point = library
        ? stairStarts.思明校区图书馆总馆
        : entry
          ? ((entry.id === "furong-murals"
              ? muralWalkPose(angle, muralOffset(el("viewfinder").dataset.muralOffset))
              : undefined) ?? walkFromScene(entry, angle))
          : (stairStarts[name] ?? start[name] ?? start[name.split(" · ")[0]!]);
      if (!point) return;
      if (this.g.driving) {
        el("endView").click();
        this.notify("请先下车，再步行出发");
        return;
      }
      const arrived =
        point[0] === chenWalk
          ? this.g.walkTo(chenWalk, chenWalk.yaw, chenWalk.pitch)
          : this.g.teleport(point[0], point[1], point[2], entry?.chapters?.[angle]?.level);
      if (arrived) {
        // Arriving at a tour's exterior or chapter does not collect the
        // nearby stamp. Leave the manual action available on the landing.
        this.g.stampArrival =
          entry && ["chem", "furong-murals", "film2", "sports2", "dewang"].includes(entry.id)
            ? undefined
            : -1;
        if (entry?.id === "art") {
          this.g.daylight = (el("lightStudy") as HTMLSelectElement).selectedIndex;
          // Keep the same sightline when leaving a high viewpoint.
          if (entry.chapters?.[angle]?.level) this.g.roomView = true;
        }
        el("endView").click();
        if (library)
          return this.followPoint(
            {
              ...point[0],
              key: "b382413",
              name: "图书馆",
              entrance: libraryFrame,
              pitch: point[2],
            },
            true,
          );
        const site = entry?.chapters?.[angle]?.name ?? entry?.name ?? name;
        const tips: Record<string, string> = {
          艺术学院: "左前方上弧阶，右前方穿柱廊去雕塑工作室。",
          "艺术学院 · 穿楼通道": "左边是卫生间，右边是雕塑工作室，出楼右转去东区校门",
          芙蓉餐厅: "左侧进一楼。直上二楼，向右折返上三楼，再过连廊。",
          南光餐厅: "进门直走上半层，向右折返到二楼。",
          科学艺术中心: "从西侧广场直上大阶，穿过柱廊到正门。",
          "科学艺术中心 · 二楼侧梯": "从芙蓉路直上南侧楼梯，走到二层门廊。",
          建南大会堂: "沿台阶进中门，直走去舞台，门厅两侧可上二楼。",
          联兴楼: "上平台向右转，沿楼外的折返梯向上。",
        };
        this.finishTravel(tips[site] ?? site + " · 步行出发", -1, entry?.chapters?.[angle]?.name);
      } else {
        el("endView").click();
        this.notify("附近没有步行落点，请换一个视角");
      }
    };
  }
  bindTravel() {
    void loadCoastalMap()
      .then(() => {
        this.radar = "";
        if (this.menu.open) drawMap(this.g, true, this.walk?.guide);
        if (!el("compact").hidden) drawMap(this.g, true, this.walk?.guide, true);
      })
      .catch((error) => console.warn("Coastal map unavailable", error));
    // An open menu pauses the HUD, so its atlas misses the next radar redraw.
    this.world.addEventListener(
      "districtready",
      () => {
        if (this.menu.open) drawMap(this.g, true, this.walk?.guide);
      },
      { once: true },
    );
    const slopes = el("slopeOpen") as HTMLButtonElement;
    slopes.onclick = async () => {
      slopes.disabled = true;
      try {
        const { openSlopes } = await import("./slope-map");
        if (this.menu.open) openSlopes(this.g, (message) => this.finishTravel(message));
      } catch (error) {
        console.warn(error);
        el("mapHint").textContent = "坡度图载入失败，请重试";
      } finally {
        slopes.disabled = false;
      }
    };
    const visitGate = el("visitGate");
    visitGate.onclick = () => {
      const gate = gates.find((entry) => entry.id === visitGate.dataset.gate);
      if (!gate) return;
      if (this.g.driving) {
        el("endView").click();
        this.notify("请先下车，再步行前往校门");
        return;
      }
      if (this.g.teleport(gatePoint(gate, 0, 4), -gate.yaw)) {
        this.g.stampArrival = -1;
        el("endView").click();
        this.finishTravel(
          gate.id === "baicheng" ? "出校门左转，沿红色台阶上白城天桥" : gate.name + " · 步行出发",
        );
      }
    };
    el("visitDock").onclick = () => {
      if (this.g.driving) {
        this.notify("请先下车，再前往浮桥");
        return;
      }
      this.prepareArrival({ ...dockOrigin, yaw: dockHeading }, () => {
        if (el("viewfinder").hidden || el("visitDock").hidden) return;
        if (this.g.teleport(dockOrigin, dockHeading, 0.35)) {
          this.g.stampArrival = 19;
          el("endView").click();
          this.finishTravel("思源谷水上训练基地 · 向前下水，按 F 腾云");
        }
      });
    };
    for (const [name, path] of [
      ["lingyun", west],
      ["law", east],
    ] as const) {
      el(name).onclick = () => {
        const [x, z] = path[0]!,
          [tx, tz] = path[name === "law" ? 2 : 1]!;
        if (this.g.teleport({ x, z }, Math.atan2(tx - x, z - tz))) {
          this.g.stampArrival = -1;
          this.finishTravel("沿橙色路线前往情人谷", 13);
        }
      };
    }
    for (const name of ["compact", "atlas"]) {
      const canvas = el(name) as HTMLCanvasElement;
      if (name === "atlas") previewTravel(canvas, this.g);
      // A click rounds CSS pixels to integers. Keep subpixel release coordinates
      // for the compact map, where one pixel can span several metres.
      let release: PointerEvent | undefined;
      canvas.onpointerup = (e) => {
        release = e;
      };
      canvas.onclick = (event) => {
        const { point, id } = mapSelection(canvas, release ?? event, this.g);
        release = undefined;
        this.jump(point, id);
      };
    }
    el("parked").onclick = () => this.jump(this.g.car);
  }
  openMap = () => {
    this.furongSupper?.leave();
    this.furongWater?.leave();
    this.nanguangMeal?.leave();
    this.lap?.reset();
    this.reading?.reset();
    this.haiyunDining?.reset();
    this.class202?.leave();
    this.physics?.leave();
    this.qinyeSeat?.leave();
    this.recital?.leave();
    if (this.ride?.active) return this.ride.pause();
    if (this.trials?.active) return this.trials.pause();
    this.releaseMouse();
    this.clearInput();
    el("compact").hidden = true;
    el("travelPreview").hidden = true;
    el("parked").hidden = this.g.driving;
    const hint = el("mapHint");
    hint.textContent = this.g.driving
      ? "点击地图，连人带车传送到选中位置"
      : "点地名步行导航，点地图传送。红点是停车处";
    if (this.goal >= 0 || this.waypoint?.navigate || this.nextStop) {
      const cancel = document.createElement("button");
      cancel.textContent = "取消导航";
      hint.textContent = this.nextStop
        ? "下一站 · " + this.nextStop.name
        : (this.waypoint?.name ?? stops[this.goal]!.name);
      cancel.onclick = () => {
        this.selectGoal(-1);
        this.menu.close();
        this.notify("已取消导航");
      };
      hint.append(cancel);
    }
    drawMap(this.g, true, this.walk?.guide);
    el("places").replaceChildren(
      ...stops.map((stop, i) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.textContent = i + 1 + "  " + stop.name;
        btn.onclick = () => {
          if (i === haiyunStudentIndex && this.g.walkingOnGround) {
            this.followPoint({ ...haiyunStudentStop }, false);
          } else if (i === sanjiaPlazaStopId && this.g.walkingOnGround) {
            this.followPoint(
              {
                key: sanjiaPlazaPlace.key,
                name: sanjiaPlazaPlace.name,
                x: sanjiaPlazaWalk[0],
                z: sanjiaPlazaWalk[1],
                entrance: sanjiaPlazaInscription,
                pitch: sanjiaPlazaWalk[3],
                arrivalHint: sanjiaPlazaPlace.access?.hint,
              },
              false,
            );
          } else if (i === nanputuoIndex && this.g.walkingOnGround) {
            const { name, key, walk, look } = nanputuoStop;
            this.followPoint(
              {
                key,
                name,
                x: walk[0],
                z: walk[1],
                entrance: { x: look[0], z: look[1] },
                pitch: -0.14,
              },
              false,
            );
          } else this.selectGoal(i);
          this.menu.close();
        };
        btn.title = "导航到" + stop.name;
        const jump = document.createElement("button");
        jump.textContent = "传送";
        jump.setAttribute("aria-label", "传送到" + stop.name);
        jump.onclick = () => this.jump(stop, i);
        li.append(btn, jump);
        if (this.g.visited.has(i)) {
          li.className = "done";
          btn.textContent += " ✓";
        }
        return li;
      }),
    );
    el("instructions").textContent = this.mobile
      ? "左手推住摇杆，右手滑动环顾，点摩托或靠近自己的车点上车，车旁点车库选车或点换车快换。开车时左手转向，右手可在油门和刹车间滑动。摇杆回中，刹停再下车。点腾云起飞，骑摩托时展开飞翼。空中可切换飞行方式和视角。右手在上升和下降之间滑动，松开双手悬停。点降落后用摇杆调整落点，松手自动降落，落地前可点复飞。芙蓉湖岸边点上艇，水面也可腾云。"
      : (this.canLock
          ? "单击画面锁定鼠标，移动鼠标环顾。按 Esc 释放，再按一次暂停。"
          : "Esc 暂停。") +
        "拖动环顾，C 回正。WASD 移动，Shift 加速，M 小地图。F 腾云，再按 F 降落。WASD 或方向键调整落点，松手自动降落，落地前可按 F 复飞。B 骑摩托，空中切换飞翼和个人飞行。空格上升，Q 下降，V 切换人称。芙蓉湖岸边按 E 上艇。车旁按 J 打开车库，X 快换，E 上下车，空格刹车。";
    this.refreshOptions();
    this.menu.showModal();
    afterPlayable(() => {
      if (this.menu.open) prepareTravel(this.menu);
    });
    this.menu.scrollTop = 0;
  };
  moveStick = (e: PointerEvent) => {
    const b = this.origin;
    if (!b || this.pointer !== e.pointerId) return;
    const r = b.width * 0.36;
    // Safari reports whole points even when a stick's centre is fractional.
    // Subpixel error on either axis can keep steering or applying throttle.
    const axis = (delta: number) => (Math.abs(delta) < 1 ? 0 : delta / r);
    let dx = axis(e.clientX - b.left - b.width / 2);
    const dy = axis(e.clientY - b.top - b.height / 2);
    // Keep the slightly wider straight-ahead assist for running trials.
    if (
      this.trials?.active &&
      !this.g.driving &&
      !this.g.flying &&
      Math.abs(dx) < 0.04 * Math.abs(dy)
    )
      dx = 0;
    // A rounded centre touch produces small sideways and backward input
    // before a forward drag. Keep follow active until the thumb moves.
    const length = Math.hypot(dx, dy);
    if (this.navigation?.following && length < 0.12) {
      this.h = this.v = 0;
      this.knob.style.transform = "";
      return;
    }
    const mag = Math.max(1, length);
    this.h = dx / mag;
    this.v = -dy / mag;
    this.knob.style.transform = "translate(" + this.h * r + "px," + -this.v * r + "px)";
  };
  refreshOptions() {
    el("hour").textContent = "时段 · " + ["晴天", "日落", "夜景", "阴天", "余晖"][this.g.daylight];
  }
  private pressed(...names: string[]) {
    return Number(names.some((name) => this.keys.has(name)));
  }
  private get lateral() {
    return this.pressed("KeyD", "ArrowRight") - this.pressed("KeyA", "ArrowLeft") || this.h;
  }
  private get forward() {
    return this.pressed("KeyW", "ArrowUp", "gas") - this.pressed("KeyS", "ArrowDown") || this.v;
  }
  get steering() {
    return !!(
      this.lateral ||
      this.forward ||
      (this.g.flying && this.pressed("Space", "KeyQ", "rise", "sink"))
    );
  }
  bindKeys() {
    const bike = () => {
      // A held sprint alone has no direction. Use the same axes as the next step.
      this.notify(this.g.toggleBike(!!(this.lateral || this.forward)));
      this.refresh(performance.now() / 1000);
    };
    el("bike").onclick = bike;
    const sky = () => {
      this.g.daylight = (this.g.daylight + 1) % 5;
      this.menu.close();
      this.refreshOptions();
      this.notify(el("hour").textContent!);
    };
    el("hour").onclick = sky;
    for (const id of ["tour", "mapButton", "pause"]) el(id).onclick = this.openMap;
    // The HUD can become visible under a stationary pointer before the
    // first playable frame. Keep actual clicks available throughout.
    afterPlayable(() => {
      for (const [button, group] of [
        ["birdOpen", "bird"],
        ["sportsTour", "bird"],
        ["bike", "moto"],
        ["flight", "flight"],
      ] as const) {
        const prepare = (event: Event) => {
          // A touch pointer enters on contact. Do not queue an imminent
          // vehicle switch behind the district's speculative modules.
          const pressing = event instanceof PointerEvent && event.pointerType === "touch";
          if (group === "flight" && seriesOf[this.g.character] !== "jet") return;
          if (canWarm())
            prepareModules(
              group,
              pressing && (group === "moto" || group === "flight") ? "high" : "low",
            );
        };
        el(button).addEventListener("pointerenter", prepare);
        el(button).addEventListener("focus", prepare);
      }
    });
    el("close").onclick = el("resume").onclick = () => this.menu.close();
    el("reset").onclick = () => {
      this.selectGoal(-1);
      this.g.reset();
      this.arrival = undefined;
      this.menu.close();
      this.notify("已返回校门 · 保留探索记录");
    };
    // Vite waits for this module's CSS before resolving the import. The
    // toolbar remains usable while both files are in flight.
    afterPlayable(() => {
      void import("@libraries/xmu-campus-switch")
        .then(({ addCampusSwitch }) =>
          addCampusSwitch(document.querySelector("#hud .tools")!, "siming", {
            onToggle: (open) => {
              if (open) {
                this.releaseMouse();
                this.clearInput();
              }
            },
          }),
        )
        .catch((error) => console.warn("Campus switch unavailable", error));
    });
    const feedback = el("feedback") as HTMLDialogElement;
    let ready: Promise<() => void> | undefined;
    el("reportIssue").onclick = async () => {
      if (document.querySelector("dialog[open]")) return;
      this.releaseMouse();
      this.clearInput();
      feedback.showModal();
      try {
        ready ??= import("./feedback").then((m) => m.bindFeedback(feedback));
        const show = await ready;
        if (feedback.open) show();
      } catch {
        ready = undefined;
        feedback.close();
        this.notify("暂时无法打开反馈，请检查网络后重试");
      }
    };
    el("center").onclick = this.centerView;
    el("enter").onclick = this.interact;
    el("changeCar").onclick = () => this.changeCar();
    el("garageOpen").onclick = () => this.changeCar(true);
    const flight = () => {
      if (this.g.indoorRoom) return this.notify(this.g.flightBlockedReason!);
      if (this.g.requestRoofs?.()) return;
      if (this.world.dataset.gate === "loading") return this.notify("屋顶载入后即可腾云");
      if (this.world.dataset.gate === "error") return this.notify("屋顶载入失败，请刷新后再腾云");
      const notice = this.g.toggleFlight();
      this.notify(this.mobile && this.g.falling ? notice + " · 摇杆调整落点" : notice);
      this.mapTime = -1;
      this.refresh(performance.now() / 1000);
    };
    const perspective = () => {
      if (this.diningSeatActive) this.g.roomView = !this.g.roomView;
      else this.g.changeView();
    };
    const armor = () => {
      const message = this.g.toggleArmor();
      if (!message) return;
      this.notify(message);
      this.refresh(performance.now() / 1000);
    };
    el("armor").onclick = armor;
    el("flight").onclick = flight;
    el("perspective").onclick = perspective;
    window.onkeydown = (e) => {
      if (!el("viewfinder").hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) {
        if (
          !e.repeat &&
          e.code === "KeyR" &&
          this.trials?.active &&
          document.querySelector("#trialPanel[open]")
        ) {
          e.preventDefault();
          this.trials.retry();
        }
        if (this.menu.open && !e.repeat && !document.querySelector("dialog[open]:not(#menu)")) {
          if (e.code === "KeyM") this.menu.close();
        }
        return;
      }
      if (this.ride?.active) return this.ride.key(e);
      if (
        this.furongSupper?.key(e) ||
        this.furongWater?.key(e) ||
        this.nanguangMeal?.key(e) ||
        this.lap?.key(e) ||
        this.reading?.key(e) ||
        this.haiyunDining?.key(e) ||
        this.class202?.key(e) ||
        this.physics?.key(e) ||
        this.qinyeSeat?.key(e)
      )
        return;
      if (this.diningSeatActive) {
        if (e.code === "KeyV" && !e.repeat) perspective();
        return;
      }
      if (this.g.seated) return this.recital?.key(e);
      if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
      if (e.repeat) return;
      if (e.code === "KeyR") {
        if (this.trials?.active) this.trials.retry();
        else el("trialOpen").click();
        return;
      }
      if (this.trials?.active && ["KeyM", "KeyE", "KeyB", "KeyF", "KeyT", "KeyN"].includes(e.code))
        return;
      if (e.code === "KeyH" && !el("muralVisit").hidden) return this.openMural?.();
      if (e.code === "KeyP" && !this.trials?.active) return el("albumOpen").click();
      if (e.code === "KeyG") return el("target").click();
      if (e.code === "KeyJ") return void this.changeCar(true);
      if (e.code === "KeyX") return void this.changeCar();
      if (e.code === "KeyB") return bike();
      if (e.code === "KeyN") return sky();
      if (e.code === "KeyF") return flight();
      if (e.code === "KeyT") return armor();
      if (e.code === "KeyV") return perspective();
      this.keys.add(e.code);
      if (e.code === "KeyE") this.interact();
      if (e.code === "KeyC") {
        if (oppositePorch(this.facing()?.key)) this.g.recenter();
        else this.centerView();
      }
      if (e.code === "KeyM") {
        e.preventDefault();
        el("compact").hidden = !el("compact").hidden;
        if (!el("compact").hidden) {
          this.releaseMouse();
          drawMap(this.g, true, this.walk?.guide, true);
        }
      }
      if (e.code === "Escape") {
        e.preventDefault();
        if (this.mouseLook || this.locked) this.releaseMouse();
        else this.openMap();
      }
    };
    window.onkeyup = (e) => {
      // Returning false here cancels native Space activation on a focused button.
      this.keys.delete(e.code);
    };
    const release = () => {
      this.releaseMouse();
      this.clearInput();
      if (this.trials?.active && !document.querySelector("dialog[open]")) this.trials.pause();
      if (this.ride?.active && !document.querySelector("dialog[open]")) this.ride.pause();
    };
    window.onblur = document.onvisibilitychange = release;
    window.addEventListener("pagehide", release);
  }
  bindStick() {
    if (this.mobile)
      matchMedia("(orientation: portrait)").addEventListener("change", this.clearInput);
    this.stick.onpointerdown = (e) => {
      if (this.pointer !== -1) return;
      this.pointer = e.pointerId;
      this.stick.setPointerCapture(this.pointer);
      // A destination or reading prompt can disappear while moving. Pin
      // the visible ring and its input origin together until release.
      this.origin = this.stick.getBoundingClientRect();
      this.stick.style.top = this.origin.top + "px";
      this.moveStick(e);
    };
    this.stick.onpointermove = this.moveStick;
    this.stick.onpointerup =
      this.stick.onpointercancel =
      this.stick.onlostpointercapture =
        (e) => {
          if (e.pointerId === this.pointer) this.releaseStick();
        };
    const hold = (id: string, pointer: number) => {
      this.holds.set(id, pointer);
      this.keys.add(id);
      el(id).classList.add("held");
    };
    const heldBy = (pointer: number) => {
      for (const [id, owner] of this.holds) if (owner === pointer) return id;
    };
    const pairs = { boost: "gas", gas: "boost", rise: "sink", sink: "rise" };
    for (const [id, opposite] of Object.entries(pairs)) {
      const btn = el(id);
      btn.onpointerdown = (e) => {
        if (this.holds.has(id)) return;
        btn.setPointerCapture(e.pointerId);
        hold(id, e.pointerId);
      };
      // Capture stays on the original button for the entire gesture.
      // Switch only on entering its partner, never in the gap between them.
      const vertical = id === "rise" || id === "sink";
      btn.onpointermove = (e) => {
        if (e.pointerType !== "touch") return;
        if (vertical ? !this.g.flying || this.g.falling : !this.g.driving) return;
        const active = heldBy(e.pointerId);
        if (!active) return;
        const next = active === id ? opposite : id;
        if (document.elementFromPoint(e.clientX, e.clientY) !== el(next)) return;
        this.release(active);
        if (!this.holds.has(next)) hold(next, e.pointerId);
      };
      btn.onpointerup =
        btn.onpointercancel =
        btn.onlostpointercapture =
          (e) => {
            const active = heldBy(e.pointerId);
            if (active) this.release(active);
          };
    }
  }
  // Positive yaw looks right. A finger turns the camera by default, while a
  // mouse drag pulls the scene even on a touchscreen laptop.
  lookDelta(pointerType: string, dx: number) {
    return pointerType === "touch" && !this.dragTouch ? dx : -dx;
  }
  private bindTouchLook() {
    const key = "world-xmu:touch-look:v1";
    const option = el("touchLook");
    const label = () => {
      option.textContent = this.dragTouch ? "触屏 · 左滑向右看" : "触屏 · 左滑向左看";
    };
    try {
      this.dragTouch = localStorage.getItem(key) === "drag";
    } catch {
      // Use the default direction if browser storage is unavailable.
    }
    option.hidden = false;
    label();
    option.onclick = () => {
      this.dragTouch = !this.dragTouch;
      label();
      try {
        localStorage.setItem(key, this.dragTouch ? "drag" : "look");
      } catch {
        // The choice still works for this session.
      }
    };
  }
  bindLook() {
    if (this.mobile) this.bindTouchLook();
    const turn = (yaw: number, tilt: number) => {
      if (!yaw && !tilt) return;
      this.g.view += yaw;
      const pitch = this.g.pitch + tilt;
      this.g.pitch = this.g.flying
        ? Math.max(-orbitLimit, Math.min(orbitLimit, pitch))
        : Math.max(-0.7, Math.min(0.85, pitch));
      this.g.manualView = 1.8;
      if (!this.trials?.active) this.navigation?.holdLook(this.lateral, this.forward);
    };
    const denied = () => {
      if (this.mouseLook !== "requesting") return;
      this.mouseLook = undefined;
      this.notify("鼠标未锁定，可拖动画面环顾");
    };
    document.onpointerlockerror = denied;
    document.onpointerlockchange = () => {
      // An exit from the map may be delivered during the next press or
      // permission request. Only an established lock ends on that notification.
      if (this.locked) {
        this.look = undefined;
        if (this.mouseLook) this.mouseLook = "active";
        else this.releaseMouse(); // A menu or Esc cancelled a pending grant.
      } else if (this.mouseLook === "active") this.mouseLook = undefined;
      const hint = document.getElementById("lookHint");
      if (hint) hint.innerHTML = this.lookHint;
    };
    this.world.onmousemove = (e) => {
      if (this.mouseLook && this.locked) turn(e.movementX * 0.003, e.movementY * 0.003);
    };
    let click = false;
    this.world.onpointerdown = (e) => {
      if (this.look || this.locked || !el("viewfinder").hidden) return;
      click =
        !this.g.seated &&
        this.canLock &&
        e.pointerType === "mouse" &&
        e.button === 0 &&
        e.isPrimary;
      this.look = e;
      this.world.setPointerCapture(e.pointerId);
    };
    this.world.onpointermove = (e) => {
      if (e.pointerId !== this.look?.pointerId) return;
      const dx = e.clientX - this.look.clientX;
      const dy = e.clientY - this.look.clientY;
      // Only a stationary click enters mouse look.
      if (click && Math.hypot(dx, dy) < 4) return;
      click = false;
      turn(this.lookDelta(e.pointerType, dx) * 0.0075, dy * 0.005);
      this.look = e;
    };
    this.world.onpointerup = async (e) => {
      if (e.pointerId !== this.look?.pointerId || !click || this.mouseLook) return;
      if (!el("compact").hidden || !el("viewfinder").hidden) return;
      this.mouseLook = "requesting";
      try {
        await this.world.requestPointerLock();
        if (this.mouseLook && this.locked) this.mouseLook = "active";
      } catch {
        denied();
      }
    };
    this.world.onlostpointercapture = (e) => {
      if (e.pointerId === this.look?.pointerId) this.look = undefined;
    };
  }
  private steady = matchMedia("(prefers-reduced-motion: reduce)");
  private autoTurn?: boolean;
  private get steadyView() {
    return this.autoTurn === undefined ? this.steady.matches : !this.autoTurn;
  }
  listen() {
    const turn = el("followView");
    const showTurning = () => {
      turn.textContent = "跟随转镜 · " + (this.steadyView ? "关" : "开");
      turn.setAttribute("aria-pressed", String(!this.steadyView));
    };
    turn.onclick = () => {
      this.autoTurn = this.steadyView;
      showTurning();
    };
    this.steady.addEventListener("change", () => {
      this.autoTurn = undefined;
      showTurning();
    });
    showTurning();
    el("target").onclick = () => {
      if (this.trials?.active || this.ride?.active) return;
      const { route, site } = el("target").dataset;
      if (route === "unavailable") {
        void this.recoverRoute();
        return;
      }
      if (route === "mailbox" && canOpenMailbox(this.g)) {
        this.releaseMouse();
        this.clearInput();
        const opener = el("target");
        const stillHere = () =>
          canOpenMailbox(this.g) &&
          opener.dataset.route === "mailbox" &&
          opener.isConnected &&
          !document.querySelector("dialog[open]") &&
          !this.trials?.active &&
          !this.ride?.active;
        void import("./mailbox")
          .then(({ openMailbox }) => {
            if (!stillHere()) return;
            this.clearInput();
            openMailbox((target) => this.followPoint(target, false), opener);
          })
          .catch(() => {
            if (stillHere()) this.notify("暂时无法打开信箱，请稍后重试");
          });
        return;
      }
      if (route === "museum" && site) return this.openMuseum?.(site);
      if (route === "inscription") return this.readInscription?.();
      if (route === "next") {
        if (this.arrival?.outside) return this.followPoint(songenForecourt, false);
        return this.nextStop?.start();
      }
      const walk = this.navigation;
      if (!walk?.aim) return;
      walk.toggleFollow(this.keepEntranceView);
      this.notify(
        walk.following
          ? this.steadyView
            ? this.mobile
              ? "前推沿路走，点回正转向。地图可开启跟随转镜"
              : "按住 W 沿路走，按 C 回正。地图可开启跟随转镜"
            : this.mobile
              ? "向前推摇杆沿路走，左右转向可退出"
              : "按住 W 沿路走，左右转向可退出"
          : "已恢复自由转向",
      );
      this.mapTime = -1;
    };
    this.bindTravel();
    this.bindKeys();
    this.bindStick();
    this.bindLook();
    document.body.classList.toggle("mobile", this.mobile);
    el("hud").hidden = false;
    el("status").hidden = true;
    this.refresh(0);
    return (dt: number, time: number) => {
      if (document.querySelector("dialog[open]") || document.hidden) return false;
      if (this.g.seated) {
        if (this.diningSeatActive) this.refresh(time);
        this.g.crowd?.step(dt, this.g);
        return true;
      }
      if (this.ride?.active) {
        this.ride.advance(dt);
        return true;
      }
      const x = this.lateral;
      const y = this.forward;
      const sprint = !!this.pressed("ShiftLeft", "ShiftRight", "boost");
      const lift = this.pressed("Space", "rise") - this.pressed("KeyQ", "sink");
      const brake = !!this.pressed("Space", "boost");
      const guided = this.trials?.active
        ? undefined
        : this.navigation?.steer(x, y, dt, this.steadyView || this.keepEntranceView);
      // Subdivide slow frames to prevent tunneling through walls on mobile GPUs.
      // Ignore subtraction residue. A zero-distance tick cancels running.
      while (dt > 1e-8) {
        const step = Math.min(1 / 60, dt);
        const crossed = this.g.furongTunnelCrossed;
        const moveX = guided?.x ?? x,
          moveY = guided?.y ?? y;
        const i = this.g.tick(step, moveX, moveY, sprint, brake, lift);
        this.g.exteriorDiscovery.step(this.g, !!(moveX || moveY));
        if (this.trials?.active) {
          if (this.trials.step(step)) break;
        } else if (!crossed && this.g.furongTunnelCrossed) {
          this.notify(furongTunnelCrossingCue, { duration: 5500, discovery: true });
        } else if (i !== -1) {
          const count = this.g.visited.size;
          const hint = count === 1 ? " · 附近可另行打卡收集护照印章" : "";
          this.notify(
            count === stops.length
              ? `地标探索完成 · ${gameTitle}`
              : `探索 ${count}/${stops.length} · 已点亮${stops[i]!.name}${hint}`,
            { duration: hint ? 4800 : 2400, discovery: true },
          );
        }
        dt -= step;
      }
      this.refresh(time);
      return true;
    };
  }
}
export function controls(
  game: Game,
  prepareArrival: PrepareArrival,
  district: () => Promise<unknown>,
  selection: CarSelection,
) {
  const input = new Input(game, prepareArrival, district, selection);
  return {
    input,
    advance: input.listen(),
    arrived: input.finishTravel.bind(input),
    bindGuide: input.bindGuide.bind(input),
    followPoint: input.followPoint,
  };
}
