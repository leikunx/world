import { protagonist } from "./hero";
import type { CarModel } from "../../../../backend-service/save";
import { terrainHeight, slopeAlong } from "./relief";
import { elevation } from "./geography";
import { surfaceHeight } from "./paving";
import { contact } from "./details";
import { carGroup, nearbyCar } from "./cars";
import { carPreview } from "./car-preview";
import { prepareModules } from "../../shared/warm";
import * as T from "three";
import type { Game } from "./game";
import type { DiningSeat } from "./dining-sit-pose";
import type { DiningAction } from "./dining-action-pose";

export async function assemble(model: CarModel) {
  if (model !== "gt3" && model !== "electric") {
    const { buildEdition } = await import("./garage-car");
    return buildEdition(model);
  }
  const [{ coachwork, wheels }, { createSportWheels, tireShadows }, { addPlates }] =
    await Promise.all([
      model === "gt3"
        ? import("./gt3")
        : import("./vehicle").then(({ coachwork }) => ({ coachwork, wheels: undefined })),
      import("./sport-wheels"),
      import("./sport-plate"),
    ]);
  const car = new T.Group();
  car.name = model === "gt3" ? "Porsche 911 GT3" : "Electric sports coupe";
  car.userData.carModel = model;
  contact(car, 4.08, 6.66, (ctx) => tireShadows(ctx, wheels));
  // The tyres, contact shadow and suspension hardpoints stay on the road.
  const body = new T.Group();
  body.name = "Sprung chassis";
  car.add(body);
  const stopLights = coachwork(body);
  addPlates(body, model);
  const turnWheels = createSportWheels(car, wheels);
  return { car, body, turnWheels, stopLights };
}

// Only call for an unmounted car whose meshes are not shared with another
// driver. Instance buffers are owned by the mesh, not by its geometry.
export function disposeCar(car: T.Group) {
  car.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (o instanceof T.InstancedMesh) o.dispose();
    o.geometry.dispose();
    for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
      material.map?.dispose();
      material.dispose();
    }
  });
}

// One reserved parking space and one physics pose. Only attach the selected
// chassis after it is ready. Keep both legacy cars and a short history of
// new cars so a long browsing session doesn't keep all 26 models on the GPU.
export function sportsCar(scene: T.Scene, canvas: HTMLCanvasElement, initial?: CarModel) {
  type Vehicle = Awaited<ReturnType<typeof assemble>>;
  const ready = new Map<CarModel, Vehicle>();
  const pending = new Map<CarModel, Promise<T.Group>>();
  function prepare(model: CarModel) {
    const cached = ready.get(model);
    if (cached) {
      ready.delete(model);
      ready.set(model, cached);
      return Promise.resolve(cached.car);
    }
    const loading = pending.get(model);
    if (loading) return loading;
    const request = assemble(model)
      .then((vehicle) => {
        ready.set(model, vehicle);
        if (ready.size > 5) {
          for (const [id, old] of ready) {
            if (id === "gt3" || id === "electric" || old === current || id === model) continue;
            ready.delete(id);
            disposeCar(old.car);
            break;
          }
        }
        return vehicle.car;
      })
      .finally(() => pending.delete(model));
    pending.set(model, request);
    return request;
  }
  let current: Vehicle | undefined;
  let preview: ReturnType<typeof carPreview> | undefined;
  let previousSpeed = 0;
  let retryAt = 0;
  function start(model: CarModel, t: number) {
    // An unrecognized photo link falls back to walking. In that case
    // the launcher has not yet marked the car imports as optional.
    prepareModules(carGroup(model), "low");
    canvas.dataset.carModel = "loading";
    void prepare(model).catch(() => {
      retryAt = t + 15;
      if (!current || current === preview) canvas.dataset.carModel = "error";
    });
  }
  if (initial && carGroup(initial) !== "garage-car") start(initial, 0);
  function update(g: Game, t: number, hide: boolean) {
    let next = ready.get(g.carModel);
    if (!next && !hide && nearbyCar(g)) {
      // The welcome screen draws once before the nickname is confirmed.
      // Keep its preview interactive without fetching body parts then.
      if (!window.simingStartup && t >= retryAt && !pending.has(g.carModel)) start(g.carModel, t);
      if (g.carModel === initial || g.driving) next = preview ??= carPreview(g.carModel);
    }
    display(g, next, hide);
  }
  function display(g: Game, next: Vehicle | undefined, hide: boolean) {
    if (current !== next) {
      current?.car.removeFromParent();
      current = next;
      if (current) {
        if (current === preview) canvas.dataset.carPreview = g.carModel;
        else {
          preview?.dispose();
          preview = undefined;
          delete canvas.dataset.carPreview;
          canvas.dataset.carModel = g.carModel;
        }
        scene.add(current.car);
        scene.userData.lightAddedMeshes?.(current.car);
      }
    }
    if (!current) return;
    const { car, body, turnWheels, stopLights } = current;
    car.visible = !hide;
    if (hide) return;
    const { x, z, yaw } = g.car;
    car.position.set(x, standingHeight(x, z), z);
    car.rotation.set(
      Math.atan(slopeAlong(x, z, yaw)),
      -yaw,
      Math.atan(slopeAlong(x, z, yaw + Math.PI / 2)),
      "YXZ",
    );
    // Game.wheel is expressed in radians for the original 38 cm effective radius.
    body.rotation.set(g.drive.pitch, 0, g.drive.roll);
    turnWheels(g.wheel * (0.38 / 0.37), g.steer);
    const speed = g.driving ? Math.abs(g.speed) : 0;
    stopLights(g.driving && (speed === 0 || speed < previousSpeed));
    previousSpeed = speed;
  }
  function select(g: Game, model: CarModel) {
    const vehicle = ready.get(model);
    if (!vehicle) return false;
    // A key press can follow the HUD update before the next frame. Mount
    // the real car now so the normal boarding guard still applies.
    g.carModel = model;
    display(g, vehicle, false);
    return true;
  }
  return { prepare, select, update };
}

function standingHeight(x: number, z: number) {
  const ground = terrainHeight(x, z);
  return ground + (elevation(x, z, ground) || surfaceHeight(x, z));
}
export function actors(
  scene: T.Scene,
  updateStudent: Awaited<ReturnType<typeof protagonist>>,
  updateCar: ReturnType<typeof sportsCar>["update"],
  renderer: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
) {
  const canvas = renderer.domElement;
  let beam: Awaited<ReturnType<typeof import("./headlamps").headlamps>> | undefined;
  let pending = false;
  let retryAt = 0;
  return (
    game: Game,
    t: number,
    hide: boolean,
    chair?: DiningSeat,
    diningAction?: DiningAction,
  ) => {
    updateStudent(game, t, hide, chair, diningAction);
    updateCar(game, t, hide);
    const lit =
      !hide &&
      game.passengerY === undefined &&
      !game.flying &&
      (game.driving || game.biking) &&
      (game.daylight === 1 || game.daylight === 2 || game.daylight === 4 || game.underground);
    if (lit && !beam && !pending && t >= retryAt) {
      pending = true;
      void import("./headlamps")
        .then(({ headlamps }) => headlamps(scene, renderer, camera))
        .then((update) => {
          beam = update;
        })
        .catch((err) => {
          retryAt = t + 15;
          console.warn("Headlights unavailable", err);
        })
        .finally(() => {
          pending = false;
        });
    }
    const ready = beam?.(game, lit);
    const state = !lit ? "off" : ready ? "low" : pending ? "loading" : "error";
    if (canvas.dataset.headlights !== state) canvas.dataset.headlights = state;
  };
}
