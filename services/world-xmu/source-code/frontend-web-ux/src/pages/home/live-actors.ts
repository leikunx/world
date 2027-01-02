import { preparePaddle } from "./watercraft";
import { CampusVisitors, type Costume } from "@libraries/xmu-multiplayer/actors";
import * as T from "three";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { seriesOf, type Character } from "../../../../backend-service/characters";
import { loadSuit } from "./hero";
import { assemble, disposeCar } from "./actors";
import { slopeAlong } from "./relief";
import { peerCar } from "./cars";
import { characterOf, costume } from "./live-costume";
import type { VisitorSite } from "./live-gait";
import { egret } from "./outfits";
import { chassis } from "./bike-chassis";
import { hull } from "./travel-gear";
import type { createFlight, FlightController } from "./roster-flight";

type Rig = Awaited<ReturnType<typeof loadSuit>> & { jets?: typeof import("./ironman").propulsion };
const bases = new Map<Character | "egret", Promise<Rig>>();
// Only idle vehicles are cached. A visible visitor owns their own wheel
// matrices and brake material, even if two visitors chose the same edition.
type VisitorCar = Awaited<ReturnType<typeof assemble>>;
const idleCars = new Map<ReturnType<typeof peerCar>, VisitorCar>();
async function driver(p: Peer): Promise<Costume> {
  const id = peerCar(p);
  const cached = idleCars.get(id);
  if (cached) idleCars.delete(id);
  const vehicle = cached ?? (await assemble(id));
  const { car, turnWheels, stopLights } = vehicle;
  // Visitor carriers stand 25 mm above the received foot position.
  car.position.y = -0.025;
  car.visible = true;
  let roll = 0,
    steer = 0,
    speed = Math.abs(p.speed),
    yaw = p.yaw;
  let lastX = p.x,
    lastZ = p.z,
    brake = 0,
    planted = false;
  turnWheels(0, 0);
  stopLights(speed < 0.05);
  return {
    model: car,
    animate(peer, dt) {
      const parent = car.parent;
      if (!parent || peer.mode !== "car") return;
      const { x, z } = parent.position;
      const heading = -parent.rotation.y;
      const delta = (x - lastX) * Math.sin(heading) - (z - lastZ) * Math.cos(heading);
      // Render the interpolated travel, ignoring large map transfers.
      const turning = Math.sin(heading - yaw);
      const turn =
        Math.abs(delta) > 0.004 && Math.abs(delta) < 8
          ? Math.atan((2.65 * turning) / delta) / 0.43
          : 0;
      steer += Math.min(1, dt * 10) * (T.MathUtils.clamp(turn, -1, 1) - steer);
      if (Math.abs(steer) < 0.001) steer = 0;
      if (Math.abs(delta) < 8) roll += delta / 0.37;
      turnWheels(roll, steer);
      const next = Math.abs(peer.speed);
      brake = next < speed - 0.12 ? 0.3 : Math.max(0, brake - dt);
      stopLights(next < 0.05 || brake > 0);
      if (!planted || lastX !== x || lastZ !== z || yaw !== heading)
        car.rotation.set(
          Math.atan(slopeAlong(x, z, heading)),
          0,
          Math.atan(slopeAlong(x, z, heading + Math.PI / 2)),
          "YXZ",
        );
      planted = true;
      lastX = x;
      lastZ = z;
      yaw = heading;
      speed = next;
      return !!steer || brake > 0;
    },
    dispose() {
      const existing = idleCars.get(id);
      if (existing) {
        disposeCar(car);
        return;
      }
      if (idleCars.size >= 3) {
        const [old, entry] = idleCars.entries().next().value!;
        idleCars.delete(old);
        disposeCar(entry.car);
      }
      idleCars.set(id, vehicle);
    },
  };
}
function prototypeFor(p: Peer) {
  const character = characterOf(p);
  const armor = character === "lanyu" && p.skin === egret;
  const id = armor ? "egret" : character;
  if (!bases.has(id)) {
    const load = Promise.all([
      loadSuit(armor, character, "game"),
      character === "ironman" ? import("./ironman") : undefined,
    ]).then(([asset, suit]) => {
      if (!suit) return asset;
      // All network instances share the prototype and the same reflection map.
      const env = suit.reflection();
      asset.scene.traverse((mesh) => {
        if (mesh instanceof T.SkinnedMesh && mesh.material instanceof T.MeshStandardMaterial)
          suit.suitLighting(mesh.material, env);
      });
      return Object.assign(asset, { jets: suit.propulsion });
    });
    bases.set(id, load);
    void load.catch(() => bases.delete(id));
  }
  return bases.get(id)!;
}
export function prepareParty(people: Peer[]) {
  return Promise.all(people.map(prototypeFor));
}
const transport = new Map<string, T.Group>();
function vehicle(mode: "bike" | "boat" | "chute") {
  const cached = transport.get(mode);
  if (cached) return cached.clone();
  const group = new T.Group();
  if (mode === "bike") chassis(group);
  if (mode === "boat") hull(group);
  if (mode === "chute") {
    const fabric = new T.Mesh(
      new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, 1.25),
      new T.MeshStandardMaterial({ color: 0xff693e, side: T.DoubleSide }),
    );
    fabric.position.y = 4.6;
    fabric.scale.set(2.3, 1, 1.4);
    group.add(fabric);
    for (const x of [-2, 2]) {
      const line = new T.BufferGeometry().setFromPoints([
        new T.Vector3(x * 0.19, 1.5, 0),
        new T.Vector3(x, 5, 0),
      ]);
      group.add(new T.Line(line, new T.LineBasicMaterial({ color: 0xffffff })));
    }
  }
  transport.set(mode, group);
  return group.clone();
}

async function localActor(
  p: Peer,
  light: (model: T.Group) => void,
  site?: VisitorSite,
): Promise<Costume> {
  if (p.mode === "car") return driver(p);
  const [asset, mount] = await Promise.all([
    prototypeFor(p),
    p.mode === "boat" && p.paddle ? preparePaddle(p.paddle) : undefined,
  ]);
  const model = new T.Group();
  const rig = costume(asset, p, model, site);
  const jets = p.skin === 1 ? asset.jets?.(rig.model) : undefined;
  rig.model.rotation.y = Math.PI;
  model.add(rig.model);
  const character = characterOf(p);
  const series = seriesOf[character];
  const hasFlightGear = series !== "jet" && series !== "mech";
  const paddle = mount?.(rig.model);
  if (paddle) model.add(paddle.group);
  else if (
    p.mode === "bike" ||
    p.mode === "boat" ||
    (p.mode === "chute" && !hasFlightGear && character !== "ironman")
  )
    model.add(vehicle(p.mode));
  let flight: FlightController | undefined;
  let factory: typeof createFlight | undefined;
  let requested = false;
  let lastAir = -Infinity;
  return {
    model,
    animate(peer, dt, nearby, wave) {
      flight?.resetPose();
      paddle?.reset();
      const settling = rig.animate(peer, dt, wave, nearby);
      paddle?.pose(peer.speed, dt, 0.025);
      if (jets) {
        const dropping = peer.mode === "chute";
        jets.update(
          {
            flying: dropping || peer.mode === "flight",
            falling: dropping,
            boosted: peer.speed > 30,
            biking: false,
            firstPerson: false,
            closeCamera: !nearby,
            speed: peer.speed,
          },
          dt,
          performance.now() / 1000,
          false,
        );
        return settling || (nearby && (dropping || peer.mode === "flight"));
      }
      if (!hasFlightGear || characterOf(peer) !== character) return settling;
      const flying = peer.mode === "flight";
      const falling = peer.mode === "chute";
      const now = performance.now() / 1000;
      if (flying || falling) {
        lastAir = now;
        if (nearby && !requested) {
          requested = true;
          void import("./roster-flight")
            .then((module) => (factory = module.createFlight))
            .catch(() => {});
        }
      } else if (flight && now - lastAir >= 0.65) {
        flight.dispose();
        flight = undefined;
        return true;
      }
      const begin = nearby && (flying || falling) && !flight ? factory : undefined;
      if (begin) flight = begin(model, rig.model, character);
      flight?.update(
        {
          flying,
          falling,
          biking: peer.mode === "bike",
          firstPerson: false,
          closeCamera: false,
          speed: peer.speed,
          boosted: false,
          player: peer,
        },
        now,
        begin ? 0 : dt,
      );
      if (begin) light(model);
      return settling || !!flight;
    },
    dispose() {
      paddle?.reset();
      flight?.dispose();
      jets?.dispose();
      rig.dispose();
    },
  };
}

export class Visitors extends CampusVisitors {
  constructor(
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    contact: (p: Peer) => void,
    site?: VisitorSite,
  ) {
    super(
      scene,
      camera,
      document.getElementById("hud")!,
      (peer) => localActor(peer, (model) => scene.userData.lightAddedMeshes?.(model), site),
      undefined,
      contact,
    );
  }
}

// A second pass in the existing WebGL context, with a separate depth buffer
// clear, composes the consenting party on the local campus photograph.
export async function lineup(people: Peer[]) {
  const stage = new T.Scene();
  const lamp = new T.DirectionalLight(0xfff8ed, 2.1);
  lamp.position.set(3, 6, 4);
  stage.add(lamp, new T.HemisphereLight(0xfffaff, 0xdcc6ab, 1.9));
  const assets = await prepareParty(people);
  const rigs = people.map((p, i) => costume(assets[i]!, p));
  return (renderer: T.WebGLRenderer) => {
    const size = renderer.getDrawingBufferSize(new T.Vector2());
    const aspect = size.x / size.y;
    const cols = Math.min(people.length, Math.max(2, Math.round(4 * aspect)), 6);
    const rows = Math.ceil(people.length / cols);
    const spacing = people.some((p) => p.avatar === "changfeng") ? 1.85 : 1.17;
    const width = Math.max(5.4 * aspect, (cols - 1) * spacing + 3.5, aspect * (3.4 + rows * 1.25));
    const height = width / aspect;
    const cam = new T.OrthographicCamera(-width / 2, width / 2, height, 0, 0.1, 60);
    cam.position.z = 12;
    rigs.forEach(({ model, animate }, i) => {
      const r = Math.floor(i / cols);
      const n = Math.min(cols, people.length - r * cols);
      const x = ((i % cols) - (n - 1) / 2) * spacing;
      model.position.set(x, Math.max(0.32, height * 0.11) + r * 1.22, -r * 0.6);
      model.rotation.y = -0.06 * x;
      animate({ ...people[i]!, speed: 0, mode: "foot" }, 0.4 + i * 0.24);
      stage.add(model);
    });
    const auto = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(stage, cam);
    } finally {
      renderer.autoClear = auto;
      for (const r of rigs) r.dispose();
    }
  };
}
