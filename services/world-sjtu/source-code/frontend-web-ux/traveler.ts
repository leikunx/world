import * as T from "three";
import type { Journey } from "@libraries/xmu-traveler/journey";
import type { Display } from "./renderer";
import { modelBytes } from "./resources";
import { type Saved, read, write, clamp } from "./places";
import type { Motion } from "./movement";
import { toast } from "./ui";
import { wardrobe, riders, finishes, type Rider } from "./wardrobe";
type Model = Awaited<ReturnType<typeof import("@libraries/xmu-traveler/player").playerModel>>;
type Bike = ReturnType<typeof import("@libraries/xmu-traveler/bicycle").bicycle>;
type Car = ReturnType<typeof import("@libraries/xmu-traveler/coupe").sportsCoupe>;
type Dash = ReturnType<typeof import("@libraries/xmu-traveler/cockpit").cockpit>;
const suitKey = "world-sjtu:suit:v1",
  paintKey = "world-sjtu:paint:v1",
  skinKey = "world-sjtu:mech:v1";
const paints = [
  ["交大红", 0xc0353e],
  ["月白", 0xf1ede0],
  ["深海蓝", 0x2b5770],
] as const;
async function loadSuit(id: Rider) {
  const [mod, data, effects] = await Promise.all([
    import("./rig"),
    modelBytes(id + ".glb"),
    id === "changfeng" ? import("@libraries/xmu-traveler/changfeng") : undefined,
  ]);
  return mod.loadRider(data, effects?.changfeng);
}

// Start just the selected character while the ground under the player is
// loading. A failed model must not take away walking or strand the opening UI.
export function prepareSuit(p: Saved, gallery: boolean) {
  const selected = wardrobe(read(suitKey, null), read(skinKey, null));
  const model = !gallery && p.third && p.mode !== "car" ? loadSuit(selected.suit) : undefined;
  // The regular job handler below reports errors once the scene is ready.
  void model?.catch(() => {});
  return { ...selected, model };
}

export function traveler(
  view: Display,
  camera: T.PerspectiveCamera,
  p: Saved,
  m: Motion,
  floor: (x: number, y: number, forCamera?: boolean) => number,
  redraw: () => void,
  initial: ReturnType<typeof prepareSuit>,
) {
  const { scene } = view;
  const players = new Map<string, Model>(),
    cars = new Map<number, Car>(),
    loading = new Set<string>(),
    failed = new Set<string>();
  let bike: Bike | undefined, dash: Dash | undefined;
  let cockpitPaint: T.Color | undefined;
  let { suit, skin } = initial;
  let paint = read(paintKey, 0);
  if (!Number.isInteger(paint) || !paints[paint]) paint = 0;
  function job(id: string, load: () => Promise<void>) {
    if (loading.has(id) || failed.has(id)) return;
    loading.add(id);
    void load()
      .catch((e) => {
        console.warn("人物或载具载入失败", id, e);
        failed.add(id);
        toast("资源加载中断，可重新切换视角重试");
      })
      .finally(() => {
        loading.delete(id);
        redraw();
      });
  }
  // Re-fetch interrupted models on reconnect. update() requests just the
  // active rider or vehicle and never downloads an unused wardrobe.
  window.addEventListener("online", () => {
    if (failed.size) {
      failed.clear();
      redraw();
    }
  });
  function rig(id: Rider) {
    job(id, async () => {
      const pending = id === initial.suit ? initial.model : undefined;
      initial.model = undefined;
      const player = await (pending ?? loadSuit(id));
      player.root.name = riders[id];
      player.equipment?.finish(skin);
      player.root.visible = false;
      players.set(id, player);
      scene.add(player.root);
    });
  }
  function auto(id: number) {
    job("car-" + id, async () => {
      const car = (await import("@libraries/xmu-traveler/coupe")).sportsCoupe(
        "沪 A · 1896",
        view.u.night,
        paints[id][1],
      );
      car.root.visible = false;
      scene.add(car.root);
      cars.set(id, car);
    });
  }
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
  let time = 0,
    orbit = 0,
    swing = 0,
    distance = Infinity;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  function cameraDistance(requested: number, yaw: number, pitch: number, anchor: number) {
    if (p.mode === "fly") return requested;
    for (let r = 0.4; r <= requested + 0.01; r += 0.24) {
      const h = floor(
        p.x - Math.sin(yaw) * r * Math.cos(pitch),
        p.y - Math.cos(yaw) * r * Math.cos(pitch),
        true,
      );
      if (h < 0 || h > m.feet + anchor - 0.22 - r * Math.sin(pitch)) return r - 0.21;
    }
    return requested;
  }
  function hide() {
    for (const v of players.values()) v.root.visible = false;
    for (const c of cars.values()) c.root.visible = false;
    if (bike) bike.root.visible = false;
    if (dash) dash.root.visible = false;
    view.u.followArm.value.set(0, 0, 0, 0);
  }
  function update(dt: number, fast: boolean, fov: number) {
    const car = p.mode === "car",
      ride = p.mode === "bike",
      fly = p.mode === "fly";
    const player = players.get(suit);
    if (p.third && !car && !player) rig(suit);
    if (ride && !bike)
      job("bike", async () => {
        bike = (await import("@libraries/xmu-traveler/bicycle")).bicycle();
        bike.root.visible = false;
        scene.add(bike.root);
      });
    const coupe = cars.get(paint);
    if (car && p.third && !coupe) auto(paint);
    hide();
    time += dt;
    swing -= m.step;
    if (car && Math.abs(m.step) > 0.01 && Math.abs(orbit) > 0.001) orbit *= Math.exp(-dt * 4);
    let follow = p.third;
    let pitch = p.pitch,
      yaw = p.yaw + (car && follow ? orbit : 0);
    let easing = false,
      closeUp = 0;
    const tall = clamp((1.25 - camera.aspect) * 1.8, 0, 1);
    if (follow) {
      const mech = suit === "changfeng" && !car;
      // Frame the full wing span on a narrow phone. Aim above the shoulders
      // on foot so the destination remains visible between the upper tips.
      const angle = clamp(p.pitch - (fly ? 0 : car ? 0.245 : mech ? 0.18 : 0.131), -1.49, 0.86);
      const boom = car
        ? Math.max(6.65, 0.8 + 4.96 / camera.aspect)
        : mech
          ? Math.max(fly ? 6.55 : ride ? 7.25 : 6.95, 0.65 + (fly ? 4.6 : 4.1) / camera.aspect)
          : fly
            ? 5.4
            : ride
              ? 4.8
              : 4.24;
      const anchor = mech ? (fly ? 2.13 : ride ? 2.82 : 2.68) : car ? 1.18 : ride ? 1.4 : 1.58;
      const target = cameraDistance(boom, yaw, angle, anchor);
      if (distance > target || reduce.matches || dt <= 0) distance = target;
      else if (distance < target - 0.005) {
        distance = T.MathUtils.damp(distance, target, 8, dt);
        easing = true;
      } else distance = target;
      // Portrait framing extends the arm. A wall at the same physical
      // distance should not force first person just because the phone turns.
      follow = distance > (car ? 2.75 : mech ? Math.min(4.04, boom * 0.58) : ride ? 1.92 : 1.34);
      if (mech && follow) closeUp = (1 - distance / boom) * 46;
      if (follow) {
        const h = distance * Math.cos(angle);
        camera.position.set(
          p.x - h * Math.sin(yaw),
          m.feet + anchor - distance * Math.sin(angle),
          -p.y + h * Math.cos(yaw),
        );
        if (!fly)
          view.u.followArm.value.set(p.x, -p.y, camera.position.x - p.x, camera.position.z + p.y);
        pitch = angle;
      }
    } else distance = Infinity;
    if (!follow) {
      yaw = p.yaw;
      camera.position.set(p.x, m.feet + (car ? 1.04 : ride ? 1.72 : 1.68), -p.y);
      if (car) {
        camera.position.x -= 0.36 * Math.cos(yaw);
        camera.position.z -= 0.36 * Math.sin(yaw);
        pitch -= 0.035 + tall * 0.1;
      }
    }
    camera.rotation.set(pitch, -yaw, 0, "YXZ");
    camera.fov = clamp(
      fov +
        closeUp +
        (follow ? -7 : 0) +
        tall * (car ? 12 : 7) +
        (fly && fast && !reduce.matches ? 6 : 0),
      24,
      104,
    );
    camera.near = car && !follow ? 0.043 : fly ? 0.21 : 0.095;
    camera.updateProjectionMatrix();
    if (car && !follow && !dash)
      job("dash", async () => {
        dash = (await import("@libraries/xmu-traveler/cockpit")).cockpit();
        // The shared cockpit uses one red Phong material for the bonnet
        // and interior accents. Tint this local instance even on a cold
        // first-person visit, without importing the exterior or wheels.
        dash.root.traverse((part) => {
          if (
            part instanceof T.Mesh &&
            part.material.isMeshPhongMaterial &&
            part.material.color.getHex() === 0xe31a2d
          )
            cockpitPaint = part.material.color;
        });
        cockpitPaint?.setHex(paints[paint][1]);
        dash.root.visible = false;
        scene.add(dash.root);
      });
    let animation = "none",
      actor = "none";
    if (car) {
      const vehicle = follow ? coupe : dash;
      if (vehicle) {
        vehicle.root.visible = true;
        vehicle.root.position.set(p.x, m.feet, -p.y);
        vehicle.root.rotation.y = -p.yaw;
        if (follow) coupe!.update(-swing / 0.37, m.steer, m.speed, dt, reduce.matches);
        else dash!.update(m.speed, m.steer);
        actor = follow ? "coupe" : "cockpit";
      }
    } else if (follow || ride) {
      Object.assign(motion, {
        mode: p.mode,
        eye: { x: p.x, z: -p.y, yaw: p.yaw },
        feet: m.feet,
        altitude: fly ? p.altitude : 0,
        heading: m.heading,
        inAir: fly || m.jump > 0.02,
        speed: Math.abs(m.speed),
        travelled: m.pace,
        boosted: fast,
        bikeSteer: m.steer,
        wheelAngle: swing / 0.335,
        crankAngle: swing / 1.29,
      });
      if (follow && player) {
        player.root.visible = true;
        animation = player.update(motion, time);
        actor = suit;
        easing ||= player.settling;
      }
      if (ride && bike) {
        bike.root.visible = true;
        bike.update(motion);
      }
    }
    const body = document.body.dataset;
    const vars = {
      actor,
      animation,
      skin: suit === "changfeng" ? finishes[skin].name : riders[suit],
      camera: follow ? "third" : "first",
      view: p.third ? "third" : "first",
      mode: p.mode,
      suit,
      paint: String(paint),
    };
    for (const [k, v] of Object.entries(vars)) if (body[k] !== v) body[k] = v;
    return easing;
  }
  function choose(s: Rider, index = skin) {
    suit = s;
    skin = index;
    write(suitKey, suit);
    write(skinKey, skin);
    players.get(suit)?.equipment?.finish(skin);
    failed.clear();
    p.third = true;
    toast(riders[suit] + (suit === "changfeng" ? " · " + finishes[skin].name : ""));
    redraw();
  }
  function changeSuit() {
    if (suit === "changfeng") choose(suit, (skin + 1) % finishes.length);
    else choose(suit === "egret" ? "lanyu" : "egret");
  }
  function changePaint() {
    paint = (paint + 1) % paints.length;
    cockpitPaint?.setHex(paints[paint][1]);
    write(paintKey, paint);
    p.third = true;
    toast(paints[paint][0]);
    redraw();
  }
  function toggle() {
    p.third = !p.third;
    distance = Infinity;
    orbit = 0;
    failed.clear();
    redraw();
  }
  function look(dx: number) {
    if (p.mode === "car") {
      if (p.third) orbit = clamp(orbit + dx, -3.14, 3.14);
    } else p.yaw += dx;
  }
  function reset() {
    orbit = 0;
    distance = Infinity;
    swing = 0;
  }
  return {
    update,
    hide,
    get suitFailed() {
      return failed.has(suit);
    },
    retrySuit() {
      failed.delete(suit);
      redraw();
    },
    toggle,
    choose,
    get skin() {
      return skin;
    },
    changeSuit,
    changePaint,
    look,
    reset,
    get suit() {
      return suit;
    },
  };
}
