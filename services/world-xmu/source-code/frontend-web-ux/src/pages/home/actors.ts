import { protagonist } from "./hero";
import type { CarModel } from "../../../../backend-service/save";
import { terrainHeight, slopeAlong } from "./relief";
import { elevation } from "./geography";
import { surfaceHeight } from "./paving";
import { contact } from "./details";
import { nearbyCar } from "./cars";
import * as T from "three";
import type { Game } from "./game";

export async function assemble(model: CarModel) {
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

// One reserved parking space and one physics pose. Only attach the selected
// chassis after it is ready. Switching back reuses all GPU resources.
export function sportsCar(scene: T.Scene, canvas: HTMLCanvasElement) {
  type Vehicle = Awaited<ReturnType<typeof assemble>>;
  const ready = new Map<CarModel, Vehicle>();
  const pending = new Map<CarModel, Promise<void>>();
  function prepare(model: CarModel) {
    if (ready.has(model)) return Promise.resolve();
    const loading = pending.get(model);
    if (loading) return loading;
    const request = assemble(model)
      .then((vehicle) => {
        ready.set(model, vehicle);
      })
      .finally(() => pending.delete(model));
    pending.set(model, request);
    return request;
  }
  let current: Vehicle | undefined;
  let previousSpeed = 0;
  let retryAt = 0;
  function update(g: Game, t: number, hide: boolean) {
    const next = ready.get(g.carModel);
    if (current !== next) {
      current?.car.removeFromParent();
      current = next;
      if (current) {
        scene.add(current.car);
        scene.userData.lightAddedMeshes?.(current.car);
      }
      canvas.dataset.carModel = current ? g.carModel : "loading";
    }
    if (!current) {
      // A direct camera tour, or a save far away from the car, did not
      // require any car body at startup. Prepare it on the way back.
      if (!hide && nearbyCar(g) && t >= retryAt && !pending.has(g.carModel)) {
        canvas.dataset.carModel = "loading";
        void prepare(g.carModel).catch(() => {
          retryAt = t + 15;
          canvas.dataset.carModel = "error";
        });
      }
      return;
    }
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
  return { prepare, update };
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
  return (game: Game, t: number, hide: boolean) => {
    updateStudent(game, t, hide);
    updateCar(game, t, hide);
    const lit =
      !hide &&
      game.passengerY === undefined &&
      !game.flying &&
      (game.driving || game.biking) &&
      (game.daylight === 1 || game.daylight === 2 || game.underground);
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
