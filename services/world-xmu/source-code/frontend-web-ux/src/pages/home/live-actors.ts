import { preparePaddle } from "./watercraft";
import { CampusVisitors, type Costume } from "@libraries/xmu-multiplayer/actors";
import * as T from "three";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { seriesOf, type Character } from "../../../../backend-service/characters";
import { loadSuit } from "./hero";
import { assemble } from "./actors";
import { characterOf, costume } from "./live-costume";
import { egret } from "./outfits";
import { chassis } from "./bike-chassis";
import { hull } from "./travel-gear";
import type { createFlight, FlightController } from "./roster-flight";

type Rig = Awaited<ReturnType<typeof loadSuit>> & { jets?: typeof import("./ironman").propulsion };
const bases = new Map<Character | "egret", Promise<Rig>>();
const cars = new Map<boolean, ReturnType<typeof assemble>>();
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

async function localActor(p: Peer, light: (model: T.Group) => void): Promise<Costume> {
  if (p.mode === "car") {
    if (!cars.has(p.electric)) cars.set(p.electric, assemble(p.electric ? "electric" : "gt3"));
    try {
      return { model: (await cars.get(p.electric)!).car.clone() };
    } catch (e) {
      cars.delete(p.electric);
      throw e;
    }
  }
  const [asset, mount] = await Promise.all([
    prototypeFor(p),
    p.mode === "boat" && p.paddle ? preparePaddle(p.paddle) : undefined,
  ]);
  const rig = costume(asset, p);
  const jets = p.skin === 1 ? asset.jets?.(rig.model) : undefined;
  rig.model.rotation.y = Math.PI;
  const model = new T.Group();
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
      rig.animate(peer, dt, wave);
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
        return nearby && (dropping || peer.mode === "flight");
      }
      if (!hasFlightGear || characterOf(peer) !== character) return;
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
      return !!flight;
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
  constructor(scene: T.Scene, camera: T.PerspectiveCamera, contact: (p: Peer) => void) {
    super(
      scene,
      camera,
      document.getElementById("hud")!,
      (peer) => localActor(peer, (model) => scene.userData.lightAddedMeshes?.(model)),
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
