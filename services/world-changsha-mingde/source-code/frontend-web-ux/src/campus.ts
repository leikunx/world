import { prepareArtReflections } from "./arts-canopy";
import { westCourt } from "./west-court";
import { nearbyHall } from "./hall-plan";
import { courtFloor, gym, upperStart } from "./gym-plan";
import { facadePlan } from "./gallery-plan";
import * as T from "three";
import { distantLake, distantSports } from "./distant";
import { neighbours } from "./neighbours";
import { courts, avenues } from "./courts";
import { memorialFrontage } from "./court-art";
import { earlyBend, laterBend, revisedGround } from "./edition";
import { clockGalleryInterior } from "./clock-gallery";
import { grove } from "./grove";
import { classroom, joinWings, artsAndSouth } from "./architecture";
import { paint, configurePaving } from "./materials";
import { schoolAt } from "./school-plan";
import { wings, needed, boundary, type Zone } from "./site";
import { Builder, facade, Library } from "./kit";
import { grounds, avenue, walls, poetryWall } from "./grounds";
import { entrance, tower } from "./gate";
import { bySouth, southDoor } from "./south-door";
import { setStreets, onSite } from "./district/extent";

type Tick = (time: number, dusk: boolean, view: T.Camera) => void;
export function campus(
  scene: T.Scene,
  renderer: T.WebGLRenderer,
  camera: T.Camera,
  low: boolean,
  refresh: () => void,
  modelOnly = false,
) {
  const lib = new Library(modelOnly);
  configurePaving(lib.materials, renderer.capabilities.getMaxAnisotropy());
  const exterior = new T.Group();
  const trees = new T.Group(),
    perimeter = new T.Group();
  const roadside = new T.Group();
  trees.add(roadside);
  scene.add(trees, perimeter);
  const baseShadow = new T.Group();
  scene.add(exterior, baseShadow);
  let district: import("./district/streets").Streets | undefined;
  let pendingDistrict: Promise<void> | undefined;
  async function surroundings(interleave?: () => Promise<number>) {
    if (district) return;
    if (!pendingDistrict)
      pendingDistrict = import("./district/streets")
        .then(async ({ streets }) => {
          district = await streets(
            lib.geometry.get("block")!,
            false,
            low,
            true,
            lib.geometry.get("curl"),
            lib.materials.plaza,
            {
              sprig: lib.geometry.get("sprig")!,
              leaves: lib.materials.leaves,
              bark: lib.materials.bark,
              shadow: lib.materials.shadow,
            },
            interleave,
          );
          scene.add(district.root);
          setStreets(district.streetMap);
          refresh();
        })
        .finally(() => {
          pendingDistrict = undefined;
        });
    return pendingDistrict;
  }
  const present = new Set<Zone>();
  const preparing = new Map<Zone, Promise<void>>();
  let lake: Tick | undefined;
  let poseGate: ((open: number) => void) | undefined;
  const distant = new Map<Zone, T.Group>();
  async function base() {
    // The sports ground fills a quarter of the sandbox even from the first
    // flight height. Request its actual track alongside the core Sculta kit.
    await Promise.all([
      lib.load("base"),
      ...(modelOnly ? [lib.load("west"), import("./sports")] : []),
    ]);
    const b = new Builder(lib, low);
    grounds(b);
    westCourt(b);
    if (modelOnly) {
      const wall = new Builder(lib, low);
      walls(wall);
      poetryWall(wall);
      perimeter.add(wall.build("校园围墙"));
    } else {
      walls(b);
      poetryWall(b);
    }
    const gateEnd = b.beginFeature("gate");
    entrance(b);
    gateEnd();
    const towerEnd = b.beginFeature("clock");
    tower(b);
    if (revisedGround) clockGalleryInterior(b);
    towerEnd();
    courts(b);
    if (laterBend) memorialFrontage(b);
    scene.add(b.build("东广场"));
    // Keep buildings as independent batches so the frustum can reject whole wings.
    wings.forEach((w, i) => {
      const bay = new Builder(lib, low);
      classroom(bay, w, i);
      scene.add(bay.build(w[0]));
    });
    const joins = new Builder(lib, low);
    joinWings(joins);
    artsAndSouth(joins);
    scene.add(joins.build("风雨长廊"));
    for (const area of ["east", "north", "west", "south"] as const)
      trees.add(grove(new Builder(lib, low), area));
    roadside.add(grove(new Builder(lib, low), "roadside"));
    if (!modelOnly) {
      const street = new Builder(lib, low);
      avenues(street);
      avenue(street);
      exterior.add(
        neighbours(new Builder(lib, low)),
        street.build("书香路"),
        grove(new Builder(lib, low), "outside"),
      );
    }
    baseShadow.visible = false;
    distant.set("north", distantLake(new Builder(lib, low)));
    if (!modelOnly) distant.set("west", distantSports(new Builder(lib, low)));
    else await load("west");
    for (const view of distant.values()) scene.add(view);
  }
  function load(zone: Zone) {
    if (present.has(zone)) return Promise.resolve();
    const active = preparing.get(zone);
    if (active) return active;
    const job = (async () => {
      const b = new Builder(lib, low);
      if (zone === "west") {
        const [mod, gate] = await Promise.all([
          import("./sports"),
          import("./south-door-model"),
          lib.load(zone),
        ]);
        const curtain = gate.southAssembly(lib, low);
        poseGate = curtain.pose;
        scene.add(mod.buildSports(b), curtain.root);
      } else {
        const [mod, relief] = await Promise.all([
          import("./lake"),
          import("./bronze"),
          lib.load(zone),
        ]);
        relief.patina(lib.materials.bronze, low, lib.materials.wallCast, lib.materials.wallStone);
        const pond = mod.buildLake(b, renderer, scene, refresh);
        await renderer.compileAsync(pond.root, camera, scene);
        // Move the compiled crowns into the sandbox's vegetation layer.
        trees.add(pond.trees);
        lake = pond.tick;
        scene.add(pond.root);
      }
      // Keep the old silhouettes on screen until the replacement is ready.
      const previous = distant.get(zone);
      if (previous) {
        scene.remove(previous);
        previous.traverse((item) => {
          if (item instanceof T.InstancedMesh) item.dispose();
        });
        distant.delete(zone);
      }
      present.add(zone);
      refresh();
    })().finally(() => preparing.delete(zone));
    preparing.set(zone, job);
    return job;
  }
  const all = () => Promise.all([load("west"), load("north")]);
  // The ground-floor fit-out is independent of the main west geometry.
  // Keep it off the path to the gallery, aerial views and east gate.
  let dining: Promise<void> | undefined;
  let furnished = false;
  function nearDining(x: number, z: number) {
    return !modelOnly && !furnished && x >= 10 && x <= 66 && z >= 72 && z <= 141;
  }
  function furnish() {
    return (dining ??= import("./dining-interior")
      .then(({ diningInterior }) => {
        const b = new Builder(lib, low);
        diningInterior(b);
        scene.add(b.build("膳食堂 · 取餐与用餐区"));
        furnished = true;
        refresh();
      })
      .finally(() => {
        dining = undefined;
      }));
  }
  // The glass doors open onto the upper flight. The running track and
  // outdoor courts sit outside that approach, even at the same longitude.
  const interiorAt = (x: number, z: number, yaw?: number) =>
    courtFloor(x, z) !== undefined ||
    (z >= upperStart && z < gym.door && Math.abs(x - gym.x) < gym.half)
      ? ("gym" as const)
      : nearbyHall(x, z, yaw);
  let besideTablets: ((x: number, z: number) => boolean) | undefined;
  let scoreboard: ((makes: number, attempts: number) => void) | undefined;
  const hallLoads = new Map<NonNullable<ReturnType<typeof interiorAt>>, Promise<void>>();
  const noHall = Promise.resolve();
  function nearHall(x: number, z: number, yaw?: number) {
    if (modelOnly) return false;
    const target = interiorAt(x, z, yaw);
    return target !== undefined && !hallLoads.has(target);
  }
  function ensureHall(x: number, z: number, yaw?: number): Promise<void> {
    const target = !modelOnly && interiorAt(x, z, yaw);
    if (!target) return noHall;
    const running = hallLoads.get(target);
    if (running) return running;
    const job = (async () => {
      const b = new Builder(lib, low);
      if (target === "gym") {
        const [room] = await Promise.all([import("./gym-equipment"), load("west")]);
        scoreboard = room.gymEquipment(b);
      } else if (target === "art") {
        const { exhibit } = await import("./hall-exhibit");
        exhibit(b, true);
        exhibit(b, false);
      } else {
        const p = facadePlan(target);
        if (p.home) {
          const { dormInterior } = await import("./dorm-interior");
          dormInterior(b, p.home);
        } else {
          const [{ plazaRoom }, room] = await Promise.all([
            import("./hall-plaza"),
            p.lobby < 0 ? import("./sizhen") : import("./library-room"),
            earlyBend &&
              p.photoHall &&
              import("./shuren-cast").then(({ installCast }) => installCast(b.root)),
          ]);
          const face = p.z + (p.lobby * p.depth) / 2;
          const f = facade(b, p.x, face, p.lobby > 0 ? 0 : Math.PI);
          plazaRoom(f, p, low);
          if ("installTablets" in room)
            besideTablets = p.photoHall
              ? room.furnishShuren(b, room.tablets)
              : room.installTablets(f, p, low);
          else room.readingRoom(f, p, low);
        }
      }
      const name = target === "gym" ? "怀求体育馆" : target === "art" ? "弼时艺术馆" : target[0];
      scene.add(b.build(name + " · 首层公共区"));
      refresh();
    })().catch((error) => {
      hallLoads.delete(target);
      throw error;
    });
    hallLoads.set(target, job);
    return job;
  }
  let school: ReturnType<typeof import("./school-interior").classrooms> | undefined;
  let fitting: Promise<void> | undefined;
  const nearSchool = (x: number, z: number) => !modelOnly && !school && !!schoolAt(x, z, 10);
  function fitSchool() {
    if (school) return Promise.resolve();
    return (fitting ??= import("./school-interior")
      .then(({ classrooms }) => {
        school = classrooms(scene, lib, low, refresh);
        refresh();
      })
      .finally(() => {
        fitting = undefined;
      }));
  }
  const rooms = (x: number, z: number, rise: number, visible: boolean, sunset: boolean) =>
    school?.update(x, z, rise, visible, sunset) ?? false;
  let basketball: ReturnType<typeof import("./basketball").createBasketball> | undefined;
  let loadingTeam: Promise<void> | undefined;
  const nearCourt = (x: number, z: number) =>
    !modelOnly && ((x < 1 && x > -63 && z > -139 && z < 13) || courtFloor(x, z) !== undefined);
  function practice() {
    if (basketball) return Promise.resolve();
    return (loadingTeam ??= import("./basketball")
      .then(({ createBasketball }) => {
        basketball = createBasketball(low, lib.geometry.get("block"));
        scene.add(basketball.root);
        refresh();
      })
      .finally(() => (loadingTeam = undefined)));
  }
  const required = (x: number, z: number, flying: boolean, altitude = 0, yaw?: number) => {
    if (flying) {
      if (altitude < 12 && courtFloor(x, z) !== undefined)
        return Promise.all([all(), surroundings(), ensureHall(x, z), practice()]);
      return Promise.all([all(), surroundings()]);
    }
    if (bySouth(x, z)) return Promise.all([load("west"), surroundings()]);
    if (!onSite(x, z))
      return x < -95 && x > -218 && z > -170 && z < 74
        ? Promise.all([load("west"), surroundings()])
        : surroundings();
    if (x < -128 || (x < -90 && z > 20)) return Promise.all([load("west"), surroundings()]);
    const zone = needed(x, z);
    const local = Promise.all([zone ? load(zone) : noHall, ensureHall(x, z, yaw)]);
    if (nearCourt(x, z)) return Promise.all([local, practice()]);
    if (nearSchool(x, z)) return Promise.all([local, fitSchool()]);
    return nearDining(x, z) ? Promise.all([local, furnish()]) : local;
  };
  function warm(x: number, z: number) {
    const next: Zone = x < 51 || z > 4 ? "west" : "north";
    if (!present.has(next)) lib.plan(next);
  }
  function dusk(on: boolean) {
    lib.materials.lantern.emissive.setHex(on ? 0xffc965 : 0x000000);
    lib.materials.clear.emissive.setHex(on ? 0x341706 : 0x000000);
    lib.materials.glass.emissive.setHex(on ? 0x2c1509 : 0x000000);
  }
  function tick(seconds: number, sunset: boolean, view: T.Camera, indoor = false) {
    prepareArtReflections(lib, renderer, view, low);
    lake?.(seconds, sunset, view);
    school?.animate(seconds);
    const moving = basketball?.tick(seconds, sunset, view, indoor) ?? false;
    if (indoor && moving && basketball && scoreboard) {
      const { makes, attempts } = basketball.score();
      scoreboard(makes, attempts);
    }
    return moving;
  }
  function overview(value: boolean) {
    poseGate?.(value || modelOnly ? 1 : southDoor.openness);
    if (value && !baseShadow.children.length) {
      const map = paint(1024, 1024, (p) => {
        p.translate(512, 512);
        p.fillStyle = "#453928";
        p.shadowColor = "#453928";
        p.shadowBlur = 31;
        p.beginPath();
        for (const [x, z] of boundary) p.lineTo(2 * x, 2 * z);
        p.closePath();
        p.fill();
      });
      const table = new T.Mesh(
        lib.geometry.get("panel")!,
        new T.MeshBasicMaterial({ map, transparent: true, opacity: 0.25, depthWrite: false }),
      );
      table.scale.set(512, 0.1, 512);
      table.position.set(-3, -7, -2);
      baseShadow.add(table);
    }
    roadside.visible = !value;
    exterior.visible = !value && !district;
    if (district) district.root.visible = !value;
    baseShadow.visible = value;
  }
  return {
    trees,
    roadside,
    surroundings,
    hasDistrict: () => !!district,
    nearDining,
    nearHall,
    ensureHall,
    nearSchool,
    fitSchool,
    rooms,
    roomCount: () => school?.size() ?? 0,
    roomMotion: () => school?.animating() ?? false,
    activeRoom: () => school?.currentRoom(),
    byTablets: (x: number, z: number) => besideTablets?.(x, z) ?? false,
    nearCourt: (x: number, z: number) => !basketball && !loadingTeam && nearCourt(x, z),
    practice,
    practiceVisible: () => basketball?.visible() ?? false,
    practicePending: () => basketball?.pending() ?? false,
    practiceWaiting: () => basketball?.waiting() ?? false,
    readyToShoot: () => basketball?.ready() ?? false,
    shoot: () => basketball?.shoot() ?? false,
    score: () => basketball?.score(),
    furnish,
    slab: () => lib.geometry.get("block")!,
    perimeter,
    plan: (zone: Zone) => lib.plan(zone),
    base,
    all,
    load,
    present,
    required,
    warm,
    tick,
    dusk,
    overview,
  };
}
