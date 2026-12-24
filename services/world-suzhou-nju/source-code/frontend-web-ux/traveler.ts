import { arrangeActor } from "./actor-layout";
import * as T from "three";
import type { Journey } from "@libraries/xmu-traveler/journey";
import { uniform } from "./surfaces";
import { flareHeight } from "./flight";
import { nearPath } from "./footpaths";
import { modelBytes } from "./resources";
import { toast } from "./ui";
import { actorChoice, persist, type Suit } from "./preferences";
import type { Action, World } from "./campus";
import { eyeLevel, getSaved } from "./places";
import type { Motion, setupPlay } from "./play";

type Model = Awaited<ReturnType<typeof import("@libraries/xmu-traveler/player").playerModel>>;
type Bicycle = ReturnType<typeof import("@libraries/xmu-traveler/bicycle").bicycle>;
type Coupe = ReturnType<typeof import("@libraries/xmu-traveler/coupe").sportsCoupe>;
type Cockpit = ReturnType<typeof import("@libraries/xmu-traveler/cockpit").cockpit>;
type Chute = ReturnType<typeof import("@libraries/xmu-traveler/canopy").parachute>;
type Cart = ReturnType<typeof import("./cart").campusCart>;
async function loadPlayer(id: Suit) {
  const [module, bytes] = await Promise.all([
    import("@libraries/xmu-traveler/player"),
    modelBytes(id === "egret" ? "egret.glb" : "lanyu.glb"),
  ]);
  arrangeActor(new Uint8Array(bytes), true);
  return module.playerModel(bytes);
}

// Load only the necessary body for the first playable frame. A first-person
// save or a driver does not need a walking rig, even on a fast connection.
export async function openingActor(action: Action) {
  const { view, suit } = actorChoice();
  const mode = action === "resume" || action === "guide" ? getSaved()?.mode : undefined;
  if (view === "first" || mode === "car" || action === "shuttle") return { view, suit };
  try {
    return { view, suit, player: await loadPlayer(suit) };
  } catch {
    return { view: "first" as const, suit, fallback: true };
  }
}
export function traveler(
  world: World,
  control: ReturnType<typeof setupPlay>,
  opening: Awaited<ReturnType<typeof openingActor>>,
) {
  const { scene, camera } = world;
  const models = new Map<Suit, Model>(),
    loading = new Set<string>();
  let crowd: ReturnType<typeof import("./visitors").visitors> | undefined;
  let bike: Bicycle | undefined, cart: Cart | undefined;
  let car: Coupe | undefined, dash: Cockpit | undefined, chute: Chute | undefined;
  let wing = 0,
    rush = 0,
    autoChase = false;
  let { view, suit } = opening;
  if (opening.player) attach(suit, opening.player);
  if (opening.fallback) toast("人物资源暂时不可用，已转到第一视角");
  let active = false,
    travelled = 0,
    spin = 0,
    distance = Infinity,
    clock = 0;
  const v = new T.Vector3(),
    pivot = new T.Vector3();
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const motion: Journey = {
    eye: { x: 0, z: 0, yaw: 0 },
    mode: "walk",
    feet: 0,
    altitude: 0,
    heading: 0,
    inAir: false,
    speed: 0,
    travelled: 0,
    bikeSteer: 0,
    wheelAngle: 0,
    crankAngle: 0,
  };
  function load(id: string, job: () => Promise<void>) {
    if (loading.has(id)) return;
    loading.add(id);
    job()
      .then(() => {
        if (active) control.redraw();
      })
      .catch(() => {
        if (id === suit) {
          loading.delete(id);
          view = "first";
          toast("人物资源暂时不可用，已转到第一视角");
        } else {
          loading.delete(id);
          toast("近景资源加载失败，请重试");
        }
        if (id === suit) control.redraw();
      });
  }
  function attach(id: Suit, player: Model) {
    player.root.name = id === "egret" ? "白鹭" : "蓝羽";
    player.root.visible = false;
    models.set(id, player);
    scene.add(player.root);
  }
  function requestModel(id: Suit) {
    load(id, async () => attach(id, await loadPlayer(id)));
  }
  function hide() {
    for (const player of models.values()) player.root.visible = false;
    if (bike) bike.root.visible = false;
    if (cart) cart.root.visible = false;
    if (car) car.root.visible = false;
    if (dash) dash.root.visible = false;
    if (chute) chute.root.visible = false;
    crowd?.hide();
  }
  function update(f: Motion) {
    const p = f.pose,
      fly = p.mode === "fly",
      drive = p.mode === "car",
      ride = p.mode === "bike";
    const ground = f.eye - (drive ? 1.55 : ride ? 1.68 : eyeLevel);
    const coupe = drive && !f.passenger;
    if (!f.glide && autoChase) {
      autoChase = false;
      view = "first";
    }
    if (fly && view === "third" && !chute)
      load("canopy", async () => {
        chute = (await import("@libraries/xmu-traveler/canopy")).parachute();
        scene.add(chute.root);
      });
    if (ride && !bike)
      load("bike", async () => {
        bike = (await import("@libraries/xmu-traveler/bicycle")).bicycle();
        bike.root.visible = false;
        scene.add(bike.root);
      });
    if (drive && f.passenger && !cart)
      load("cart", async () => {
        cart = (await import("./cart")).campusCart();
        cart.root.visible = false;
        scene.add(cart.root);
      });
    if (view === "third" && !drive && !models.has(suit)) requestModel(suit);
    hide();
    clock += f.dt;
    travelled += Math.abs(f.step);
    spin -= f.step;
    const actor = models.get(suit);
    // Keep the camera in place while a ride or a new costume streams in.
    const requested = view === "third";
    const body = document.body.dataset;
    let third = false,
      easing = false;
    // Ease the boom out with the wing and leave room for the tips on a phone.
    // The flare lifts the horizon as the player nears the ground.
    const gap = Math.max(0, (p.height ?? 84) - eyeLevel);
    const flare = f.glide ? 1 - T.MathUtils.smoothstep(gap, 0, flareHeight) : 0;
    wing = f.glide ? f.glide.open : fly || drive || ride ? 0 : Math.max(0, wing - f.dt * 2.9);
    if (!f.glide && wing) easing = true;
    const targetRush = f.boosted && !reduced.matches ? 1 : 0;
    if (!fly || !f.dt || reduced.matches) rush = targetRush;
    else if (rush !== targetRush) {
      rush = T.MathUtils.damp(rush, targetRush, 11, f.dt);
      if (Math.abs(rush - targetRush) < 0.005) rush = targetRush;
      else easing = true;
    }
    let pitch = f.pitch * (1 - flare);
    const yaw = p.yaw + (requested && coupe ? f.orbit : 0);
    if (requested) {
      const wingDistance = Math.max(7.7, 1.7 + 6.45 / camera.aspect);
      const flightBoom = 5.45 + wing * (wingDistance - 5.45);
      const boom = coupe
        ? Math.max(6.6, 0.75 + 5.45 / camera.aspect)
        : drive
          ? 6.7
          : fly || wing
            ? flightBoom
            : ride
              ? 4.85
              : 4.35;
      const angle = T.MathUtils.clamp(pitch - (fly ? 0 : drive ? 0.225 : 0.118), -1.45, 0.87);
      const radius = boom * Math.cos(angle);
      pivot.set(
        p.x,
        ground + (coupe ? 1.17 : drive ? 1.48 : ride ? 1.42 : 1.54 + 0.58 * wing),
        p.z,
      );
      v.set(-radius * Math.sin(yaw), -boom * Math.sin(angle), radius * Math.cos(yaw)).add(pivot);
      const clear = Math.min(boom, control.clearance(pivot, v));
      if (distance > clear || reduced.matches || !f.dt) distance = clear;
      else if (clear - distance > 0.004) {
        distance += (clear - distance) * (1 - Math.exp(-f.dt * 8));
        easing = true;
      } else distance = clear;
      third = distance > (drive ? 2.7 : ride ? 1.9 : 1.32);
      if (third) {
        camera.position.copy(pivot).lerp(v, distance / boom);
        pitch = angle;
      }
    } else distance = Infinity;
    // A portrait cockpit needs more vertical room between the horizon and
    // the thumb controls. Leave the usual wide-screen driving view intact.
    const portrait = !third && coupe ? 1 - T.MathUtils.smoothstep(camera.aspect, 0.62, 1.2) : 0;
    if (!third) {
      camera.position.set(p.x, coupe ? ground + 1.04 : f.eye, p.z);
      if (drive) {
        const seat = coupe ? 0.36 : 0.42;
        camera.position.x -= seat * Math.cos(p.yaw);
        camera.position.z -= seat * Math.sin(p.yaw);
        if (coupe) pitch -= 0.035 + portrait * 0.12;
      }
    }
    camera.rotation.set(pitch, -(third ? yaw : p.yaw), 0, "YXZ");
    camera.fov =
      (third
        ? 54 + (drive && !reduced.matches ? Math.min(6, Math.abs(f.speed) * 0.3) : 0)
        : 70 + portrait * 12) +
      rush * 8;
    let deployed = false;
    if ((third && actor && !drive) || (ride && bike)) {
      Object.assign(motion, {
        mode: p.mode,
        eye: p,
        heading: f.heading,
        feet: ground,
        inAir: fly || f.jump > 0.01,
        speed: Math.abs(f.speed),
        travelled,
        altitude: fly ? (p.height ?? 84) : 0,
        canopy: wing,
        boosted: f.boosted,
        glideRight: f.glide?.right,
        glideForward: f.glide?.forward,
        bikeSteer: f.steering,
        wheelAngle: spin / 0.335,
        crankAngle: spin / 1.29,
      });
      if (third && actor && !drive) {
        actor.root.visible = true;
        const pose = actor.update(motion, clock);
        if (body.animation !== pose) body.animation = pose;
        easing ||= actor.settling;
        if (wing && chute) {
          deployed = chute.root.visible = true;
          chute.root.position.copy(actor.root.position);
          chute.root.quaternion.copy(actor.root.quaternion);
          chute.update(
            actor.straps,
            wing,
            f.glide?.right ?? 0,
            f.glide?.forward ?? 0,
            f.glide ? flare : wing,
            clock,
            reduced.matches,
          );
        }
      }
      if (ride && bike) {
        bike.root.visible = true;
        bike.update(motion);
      }
    }
    if (coupe) {
      if (third && !car)
        load("coupe", async () => {
          car = (await import("@libraries/xmu-traveler/coupe")).sportsCoupe(
            "苏E · NJU02",
            uniform.dusk,
          );
          car.root.visible = false;
          scene.add(car.root);
        });
      if (!third && !dash)
        load("cockpit", async () => {
          dash = (await import("@libraries/xmu-traveler/cockpit")).cockpit();
          dash.root.visible = false;
          scene.add(dash.root);
        });
      const vehicle = third ? car : dash;
      if (vehicle) {
        vehicle.root.visible = true;
        vehicle.root.position.set(p.x, ground, p.z);
        vehicle.root.rotation.y = -p.yaw;
        if (third) car!.update(-spin / 0.37, f.steering, f.speed, f.dt, reduced.matches);
        else dash!.update(f.speed, f.steering);
      }
    } else if (drive && cart) {
      cart.root.visible = true;
      cart.root.position.set(p.x, ground, p.z);
      cart.root.rotation.y = -p.yaw;
      cart.update(spin / 0.325, f.steering);
    }
    const pedestrians = (!fly || (p.height ?? 84) < 45) && nearPath(p, 125);
    if (pedestrians && !crowd && document.body.dataset.ready) {
      load("visitors", async () => {
        crowd = (await import("./visitors")).visitors(scene, camera, control.ground);
      });
    }
    if (pedestrians && crowd) crowd.update(f.dt, p);
    const effective = third ? "third" : "first";
    if (body.camera !== effective) body.camera = effective;
    if (body.view !== view) body.view = view;
    const shown = !third
      ? "none"
      : coupe
        ? car
          ? "coupe"
          : "none"
        : drive
          ? cart
            ? "cart"
            : "none"
          : actor
            ? suit
            : "none";
    const canopy = deployed ? "open" : f.glide ? (third ? "opening" : "first") : "off";
    if (body.parachute !== canopy) body.parachute = canopy;
    if (body.actor !== shown) body.actor = shown;
    return easing;
  }
  return {
    get view() {
      return view;
    },
    get suit() {
      return suit;
    },
    // Pull back for a new opening, without overwriting the player's saved
    // camera preference. Manual view changes always win.
    revealCanopy() {
      if (view !== "first") return;
      autoChase = true;
      view = "third";
      distance = 1.4;
    },
    toggle() {
      autoChase = false;
      view = view === "third" ? "first" : "third";
      persist("view", view);
      distance = Infinity;
      control.redraw();
    },
    costume(next: Suit) {
      suit = next;
      persist("suit", suit);
      control.redraw();
    },
    start() {
      active = true;
      distance = Infinity;
    },
    stop() {
      active = false;
      wing = rush = 0;
      hide();
    },
    update,
  };
}
