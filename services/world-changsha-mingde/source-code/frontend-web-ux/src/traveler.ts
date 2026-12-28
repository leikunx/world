import * as T from "three";
import type { AirPose } from "./flight-transition";
import type { Journey } from "@libraries/xmu-traveler/journey";
import { flightAttitude, type FlightAxes } from "./mech-flight";
import { airBase, cameraBlocked, surface, type State } from "./navigation";
import { canLeap, feet, fits, hangTime, heading, leapAt, type Ride } from "./footing";
import { bySouth, southSide, southAcross } from "./south-door";
import { el } from "./hud";
import { schoolAt } from "./school-plan";

type View = "first" | "third";
const names = { changfeng: "长风机甲", lanyu: "蓝羽", egret: "白鹭" } as const;
const skins = ["霜刃", "曜金", "潮汐"] as const;
type Suit = keyof typeof names;
type Actor = Awaited<
  ReturnType<
    typeof import("./load-actor").loadActor | typeof import("./load-changfeng").loadChangfeng
  >
>;
type Bike = ReturnType<typeof import("@libraries/xmu-traveler/bicycle").bicycle>;
type Cart = ReturnType<typeof import("./cart").campusCart>;
const key = "world-changsha-mingde.traveler.v1";
function preferences(): { view: View; suit: Suit; mechSkin: number } {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    return {
      view: saved?.view === "first" ? "first" : "third",
      suit: saved?.suit === "lanyu" || saved?.suit === "egret" ? saved.suit : "changfeng",
      mechSkin: saved?.mechSkin === 1 || saved?.mechSkin === 2 ? saved.mechSkin : 0,
    };
  } catch {
    return { view: "third", suit: "changfeng", mechSkin: 0 };
  }
}

export function traveler(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  st: State,
  refresh: () => void,
  toast: (s: string) => void,
  query: URLSearchParams,
) {
  const saved = preferences(),
    param = query.get("view");
  // A shared camera belongs to this tab until the player explicitly switches it.
  let linkedView: View | undefined = param === "first" || param === "third" ? param : undefined;
  let view: View = linkedView ?? saved.view;
  let suit: Suit = saved.suit,
    mechSkin = saved.mechSkin,
    preferred: View = saved.view;
  const store = () => {
    try {
      localStorage.setItem(key, JSON.stringify({ view: preferred, suit, mechSkin }));
    } catch {
      /* session only */
    }
  };
  const reduce = matchMedia("(prefers-reduced-motion:reduce)");
  const actors = new Map<Suit, Actor>(),
    jobs = new Map<string, Promise<void>>();
  let bike: Bike | undefined, cart: Cart | undefined, ride: Ride | undefined;
  const pilot = flightAttitude();
  let radius = Infinity,
    travelled = 0,
    spin = 0,
    angle = st.yaw,
    lastYaw = st.yaw;
  let previous = 0,
    lastX = st.x,
    lastZ = st.z,
    clock = 0,
    leap = 0;
  const direction = new T.Vector3(),
    pivot = new T.Vector3();
  const motion: Journey = {
    eye: st,
    feet: 0,
    mode: "walk",
    altitude: 0,
    heading: angle,
    inAir: false,
    speed: 0,
    travelled: 0,
    bikeSteer: 0,
    wheelAngle: 0,
    crankAngle: 0,
  };
  const canvas = el("world"),
    data = canvas.dataset;
  const toggle = el("viewpoint"),
    swap = el("costume"),
    paint = el("skin");
  function sync() {
    const title = view === "third" ? "第一视角" : "第三视角";
    toggle.setAttribute("aria-label", title);
    toggle.title = title + "  V";
    toggle.querySelector("span")!.textContent = title;
    toggle.querySelector("strong")!.textContent = view === "third" ? "1" : "3";
    swap.title = names[suit] + " · 切换角色  X";
    swap.setAttribute("aria-label", "切换角色 · " + names[suit]);
    paint.hidden = suit !== "changfeng";
    paint.title = "长风机甲 · 切换皮肤  K";
    paint.setAttribute("aria-label", "切换皮肤 · " + skins[mechSkin]);
    paint.dataset.finish = String(mechSkin);
    paint.querySelector("span")!.textContent = skins[mechSkin]!;
    for (const name of ["bike", "car"] as const) {
      const button = el(name),
        active = ride === name;
      const label = active ? "下车" : name === "bike" ? "骑行" : "驾驶";
      button.setAttribute("aria-pressed", String(active));
      button.setAttribute("aria-label", label);
      button.querySelector("span")!.textContent = label;
      button.title = label + "  " + (name === "bike" ? "B" : "E");
    }
    document.body.classList.toggle("riding", !!ride);
    data.transport = ride ?? (st.flying ? "fly" : "walk");
    data.view = view;
    data.suit = suit;
  }
  function load(id: string, job: () => Promise<void>) {
    let promise = jobs.get(id);
    if (!promise) {
      promise = job().finally(() => jobs.delete(id));
      jobs.set(id, promise);
    }
    return promise;
  }
  async function prepareActor() {
    const id = suit;
    if (view !== "third" || ride === "car" || actors.has(id)) return;
    try {
      await load(id, async () => {
        const player =
          id === "changfeng"
            ? await (await import("./load-changfeng")).loadChangfeng()
            : await (await import("./load-actor")).loadActor(id);
        player.root.name = names[id];
        player.equipment?.finish(mechSkin);
        player.root.visible = false;
        actors.set(id, player);
        scene.add(player.root);
      });
    } catch {
      if (id === suit && view === "third") {
        if (visibleActor) {
          suit = visibleActor.id;
          store();
          toast("切换失败，继续使用" + names[suit] + "。按 X 重试");
        } else {
          view = "first";
          toast("人物载入失败，先使用第一视角。按 V 重试");
        }
        sync();
      }
    }
    refresh();
  }
  let chute: ReturnType<typeof import("@libraries/xmu-traveler/canopy").parachute> | undefined;
  async function prepareLanding() {
    if (suit === "changfeng" || view !== "third" || chute) return;
    try {
      await load("parachute", async () => {
        chute = (await import("@libraries/xmu-traveler/canopy")).parachute();
        scene.add(chute.root);
      });
    } catch {
      // A missing visual effect must not strand the pilot.
      toast("伞翼未载入，使用喷气背包降落");
    }
  }
  function resetCamera() {
    pilot.reset();
    lastX = st.x;
    lastZ = st.z;
    angle = lastYaw = st.yaw;
    previous = 0;
    radius = Infinity;
    leap = 0;
  }
  function walk() {
    ride = undefined;
    resetCamera();
    sync();
    void prepareActor();
  }
  function switchView() {
    preferred = view = view === "third" ? "first" : "third";
    linkedView = undefined;
    const url = new URL(location.href);
    if (url.searchParams.get("view") === "first" || url.searchParams.get("view") === "third") {
      url.searchParams.delete("view");
      history.replaceState(null, "", url);
    }
    store();
    sync();
    radius = Infinity;
    void prepareActor();
    toast(view === "third" ? "第三视角" : "第一视角");
    refresh();
  }
  function costume() {
    suit = suit === "changfeng" ? "lanyu" : suit === "lanyu" ? "egret" : "changfeng";
    store();
    sync();
    void prepareActor();
    toast(
      names[suit] +
        (suit === "changfeng" ? " · " + skins[mechSkin] : "") +
        (view === "first" ? " · 按 V 查看" : ""),
    );
    refresh();
  }
  function skin() {
    if (suit !== "changfeng") return;
    mechSkin = (mechSkin + 1) % skins.length;
    actors.get(suit)?.equipment?.finish(mechSkin);
    store();
    sync();
    toast("长风机甲 · " + skins[mechSkin] + (view === "first" ? " · 按 V 查看" : ""));
    refresh();
  }
  function jump() {
    if (ride || leap || !canLeap(st)) return;
    leap = performance.now();
    refresh();
  }
  async function board(mode: Ride) {
    if (ride === mode)
      return () => {
        walk();
        toast("已下车");
      };
    if (st.flying || st.rise || leap || !fits(st.x, st.z, st.yaw, mode))
      return () => toast("请先到开阔的平地");
    if (mode === "bike" && !bike)
      await load(mode, async () => {
        bike = (await import("@libraries/xmu-traveler/bicycle")).bicycle();
        bike.root.visible = false;
        scene.add(bike.root);
      });
    if (mode === "car" && !cart)
      await load(mode, async () => {
        cart = (await import("./cart")).campusCart();
        cart.root.visible = false;
        scene.add(cart.root);
      });
    return () => {
      ride = mode;
      resetCamera();
      sync();
      void prepareActor();
      toast((mode === "bike" ? "骑行" : "观光车") + " · 左右转向，再点一次下车");
    };
  }
  let visibleActor: Actor | undefined;
  function display(actor?: Actor) {
    if (visibleActor !== actor) {
      visibleActor?.display(false, refresh);
      visibleActor = actor;
      // Wait until the first visible frame and the interactive mark.
      if (actor)
        queueMicrotask(() => {
          if (visibleActor === actor) actor.display(true, refresh);
        });
    }
    data.detail = actor ? (actor.detailed() ? "full" : "lite") : "none";
  }
  function hide() {
    for (const player of actors.values()) player.root.visible = false;
    if (bike) bike.root.visible = false;
    if (cart) cart.root.visible = false;
  }
  function compose(
    now: number,
    bird: boolean,
    pass: "prepare" | "live" | "photo",
    transfer?: AirPose,
    tourFov?: (normal: number, aspect: number, reduced: boolean) => number,
    axes?: FlightAxes,
    step?: number,
    launchClimb?: AirPose["launchClimb"],
  ) {
    const photo = pass === "photo";
    if (chute) chute.root.visible = false;
    hide();
    if (bird) {
      previous = 0;
      data.actor = data.skin = "none";
      display();
      return false;
    }
    // After an idle hover, wall time since the previous paint includes the
    // entire pause. Use the same step that actually moved the pilot.
    const dt =
      st.flying && step !== undefined
        ? Math.max(0.001, step)
        : previous
          ? Math.max(0.001, Math.min(0.1, (now - previous) / 1000))
          : 1 / 60;
    // At rest the ambient timer paints less often. Keep the mixer in real
    // time without integrating skipped input when the pilot starts moving.
    clock +=
      st.flying && !transfer && previous && !axes?.lift && !axes?.right && !axes?.forward
        ? T.MathUtils.clamp((now - previous) / 1000, 0, 0.1)
        : dt;
    previous = now;
    if (leap && ((now - leap) / 1000 >= hangTime || !canLeap(st))) leap = 0;
    const bounce = leap ? leapAt((now - leap) / 1000) : 0;
    const drive = ride === "car",
      cycle = ride === "bike",
      fly = st.flying;
    // Keep the current rig visible during an explicit costume change.
    const actor = actors.get(suit) ?? visibleActor;
    const height = transfer?.height ?? (fly ? airBase : feet(st)) + st.altitude + bounce;
    const blend = transfer?.blend ?? Number(fly);
    const opening = transfer?.canopy ?? 0;
    if (opening > 0 && !chute && view === "third" && suit !== "changfeng") void prepareLanding();
    const canopy = chute && actor && actor.id !== "changfeng" ? opening : 0;
    const dx = st.x - lastX,
      dz = st.z - lastZ;
    const length = Math.hypot(dx, dz);
    const distance = length < 4 ? length : 0;
    const speed = Math.min(distance / dt, 45);
    const input = distance > 0.0001;
    const turn = heading(st.yaw - lastYaw);
    lastX = st.x;
    lastZ = st.z;
    lastYaw = st.yaw;
    const powered = fly && !ride && (actor?.id ?? suit) === "changfeng";
    if (powered) {
      const falling = transfer?.phase === "descent";
      const clearance = falling ? Math.max(0, height - surface(st.x, st.z)) : Infinity;
      if (pass === "live")
        angle = pilot.advance(
          dt,
          angle,
          st.yaw,
          height,
          speed,
          axes,
          falling,
          clearance,
          transfer?.flare,
          transfer?.launchClimb ?? launchClimb,
          transfer?.referenceLandingGap,
          transfer?.referenceLandingTime,
        );
    } else if (ride || fly || length > 4) angle = st.yaw;
    else if (input) {
      const diff = heading(Math.atan2(dx, -dz) - angle);
      angle = heading(angle + T.MathUtils.clamp(diff, -dt * 15, dt * 15));
    }
    if (!powered) pilot.reset(height);
    travelled += distance;
    spin -= distance * Math.sign(dx * Math.sin(st.yaw) - dz * Math.cos(st.yaw));
    let easing = false,
      third = false,
      pitch = st.pitch;
    // The chase camera retracts before crossing a lintel, return wall or floor.
    // In confined spaces fall back to the eye without changing the preference.
    const switchClose =
      !ride &&
      !fly &&
      Math.abs(southSide(st.x, st.z)) < 3.62 &&
      Math.abs(Math.abs(southAcross(st.x, st.z)) - 5.37) < 1.1;
    if (view === "third" && !photo && !switchClose && (drive ? cart : actor)) {
      // A folded bike and a walking pilot share the camera, but Changfeng's
      // upper tips reach behind the pivot. Fit the span before wall retraction.
      const mech = !drive && actor?.id === "changfeng";
      const halfView =
        camera.aspect * Math.tan(T.MathUtils.degToRad(camera.aspect < 0.84 ? 37 : 27.5));
      const footReach = mech ? 4.6 : 4.25;
      const reach = Math.max(
        drive ? 6.65 : cycle ? 4.9 : footReach + (5.8 - footReach) * blend,
        canopy * Math.min(11, 2.82 / halfView + 1.6),
        mech ? Math.min(9, 1.94 / halfView + 1.06) : 0,
      );
      const tilt = T.MathUtils.clamp(
        st.pitch - (drive ? 0.235 : 0.158 - 0.123 * blend),
        -1.35,
        0.75,
      );
      pivot.set(
        st.x,
        height +
          (drive ? 1.48 : cycle ? 1.41 : 1.46 + canopy * 0.64) -
          (reduce.matches ? 0 : (transfer?.compression ?? 0) * 0.085),
        st.z,
      );
      direction.set(
        -Math.sin(st.yaw) * Math.cos(tilt),
        -Math.sin(tilt),
        Math.cos(st.yaw) * Math.cos(tilt),
      );
      let clear = reach;
      for (let i = 0.12; i < reach + 0.14; i += 0.14) {
        const d = Math.min(i, reach);
        if (
          cameraBlocked(
            pivot.x + direction.x * d,
            pivot.y + direction.y * d,
            pivot.z + direction.z * d,
          )
        ) {
          clear = Math.max(0, d - 0.24);
          break;
        }
      }
      if (reduce.matches || radius > clear || clear - radius < 0.015) radius = clear;
      else {
        radius += (clear - radius) * (1 - Math.exp(-9 * dt));
        easing = true;
      }
      third =
        radius >
        (drive
          ? 3.2
          : mech
            ? Math.max(2.35, Math.min(4.1, 1.15 / halfView + 0.65))
            : cycle
              ? 2.12
              : 1.44);
      if (third) {
        camera.position.copy(pivot).addScaledVector(direction, radius);
        pitch = tilt;
      }
    } else radius = Infinity;
    if (!third) {
      const seat = drive && !photo ? -0.42 : 0;
      camera.position.set(
        st.x + seat * Math.cos(st.yaw),
        height + (drive && !photo ? 1.55 : 1.69),
        st.z + seat * Math.sin(st.yaw),
      );
    }
    const normal = camera.aspect < 0.84 ? (third ? 74 : 78) : third ? 55 : 57;
    const fov =
      tourFov && !third && !photo ? tourFov(normal, camera.aspect, reduce.matches) : normal;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.rotation.set(pitch, -st.yaw, 0, "YXZ");
    // The compile pass only needs the real opening frustum. Publishing
    // the rig here would start its detail download before the first frame.
    if (pass === "prepare") return false;
    let animation = "";
    if (!photo && (third || ride)) {
      Object.assign(motion, {
        mode: ride ?? (fly ? "fly" : "walk"),
        feet: height,
        altitude: st.altitude,
        heading: angle,
        inAir: fly || !!leap,
        canopy,
        flight: powered ? pilot.attitude : undefined,
        glideRight: powered ? pilot.right : 0,
        glideForward: powered ? pilot.forward : 0,
        boosted: powered ? pilot.boosted : fly && speed > 22,
        dusk: st.dusk,
        speed,
        travelled,
        bikeSteer: T.MathUtils.clamp((turn * 0.46) / dt, -1, 1),
        wheelAngle: spin / 0.335,
        crankAngle: spin / 1.29,
      });
      if (third && actor && !drive) {
        actor.root.visible = true;
        if (actor.id === "changfeng") actor.approach(transfer, st.rise);
        animation = actor.update(motion, clock);
        if (canopy > 0 && chute) {
          chute.root.visible = true;
          chute.root.position.copy(actor.root.position);
          chute.root.quaternion.copy(actor.root.quaternion);
          chute.update(actor.straps, canopy, 0, 0, transfer?.flare ?? 0, clock, reduce.matches);
        }
        easing ||= actor.settling || (powered && pilot.settling);
      }
      if (cycle && bike) {
        bike.root.visible = true;
        bike.update(motion);
      }
      if (drive && cart) {
        cart.root.visible = true;
        cart.root.position.set(st.x, height, st.z);
        cart.root.rotation.y = -st.yaw;
        cart.update(spin / 0.325, motion.bikeSteer);
      }
    }
    if (!photo) {
      display(third && !drive ? actor : undefined);
      data.actor = third ? (drive ? "cart" : actor!.id) : "none";
      data.skin = data.actor === "changfeng" ? skins[mechSkin]! : "none";
      data.camera = third ? "third" : "first";
      data.animation = animation;
      data.flightPhase = transfer?.phase ?? (fly ? "cruise" : "ground");
      if (powered && third && actor?.id === "changfeng") {
        data.pilotYaw = (-actor.root.rotation.y).toFixed(5);
        data.pilotTilt = actor.root.rotation.x.toFixed(5);
        data.pilotBank = actor.bank.toFixed(5);
      } else if (data.pilotYaw !== undefined) {
        delete data.pilotYaw;
        delete data.pilotTilt;
        delete data.pilotBank;
      }
      data.airframe = chute?.root.visible
        ? "parachute"
        : third && actor?.id === "changfeng" && (fly || transfer)
          ? "thrust"
          : "none";
      data.footHeight = height.toFixed(4);
      data.canopy = (chute?.root.visible ? canopy : 0).toFixed(3);
      data.compression = (transfer?.compression ?? 0).toFixed(3);
      data.jump = bounce.toFixed(3);
      data.transport = ride ?? (fly ? "fly" : "walk");
      data.boom = third ? radius.toFixed(2) : "0";
      data.speed = speed.toFixed(1);
    }
    return !!leap || easing || input;
  }
  sync();
  return {
    compose,
    prepareActor,
    prepareLanding,
    depart() {
      ride = undefined;
      leap = 0;
      sync();
      void prepareActor();
    },
    walk,
    board,
    switchView,
    costume,
    skin,
    jump,
    resetCamera,
    get hovering() {
      return st.flying && visibleActor?.id === "changfeng" && visibleActor.root.visible;
    },
    get isChangfeng() {
      return suit === "changfeng";
    },
    get ride() {
      return ride;
    },
    get view() {
      return view;
    },
    get linkedView() {
      return linkedView;
    },
    get keyboardBike() {
      return !!ride || (!st.rise && !st.flying && !schoolAt(st.x, st.z) && !bySouth(st.x, st.z));
    },
  };
}
