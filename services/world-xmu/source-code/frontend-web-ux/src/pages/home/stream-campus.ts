import { downloadParts } from "../../shared/parts";
import { canWarm, prepareModules, stageDistrict, warmSignal } from "../../shared/warm";
import * as T from "three";
import { Game } from "./game";
import { buildGate, entranceShell } from "./opening";
import { nearGate } from "./opening-route";
import type { FoliageMaterials } from "./campus";
import { groundMap } from "./grades";
import { loadGround } from "./heightmap";
import { loadBuildings, roofMap } from "./blender-buildings";
import { MissingTransfer, warmDistrict } from "./model-transfer";
import { districtTransfer, simingTransfer } from "./siming-transfer";

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function assemble(
  scene: T.Scene,
  game: Game,
  high: boolean,
  opening?: Opening,
  awaitSelection?: () => void | Promise<void>,
) {
  // College cameras and landscaping read heights at module evaluation.
  // Install the full grid before the browser evaluates those modules.
  prepareModules("district", opening ? "low" : "auto");
  await loadGround();
  if (awaitSelection) await awaitSelection();
  const { worldSections } = await import("./scenery");
  if (awaitSelection) await awaitSelection();
  let last = performance.now();
  for (const _ of worldSections(scene, game, high, opening?.roadMap, opening?.foliage)) {
    if (opening && performance.now() - last > 5) {
      await nextFrame();
      if (awaitSelection) await awaitSelection();
      last = performance.now();
    }
  }
}

type Opening = { objects: T.Object3D[]; roadMap: T.CanvasTexture; foliage?: FoliageMaterials };

export function releaseGate({ objects, roadMap, foliage }: Opening, reason: "failed" | "replaced") {
  const materials = new Set<T.Material>();
  // A build failure can occur before the first tile is attached.
  const textures = new Set<T.Texture>([roadMap]);
  for (const object of objects) {
    object.removeFromParent();
    if (!(object instanceof T.Mesh)) continue;
    // Instance shapes are shared by the gate and the full district.
    if (object instanceof T.InstancedMesh) object.dispose();
    else object.geometry.dispose();
    const list: T.Material[] = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) materials.add(material);
  }
  if (foliage) {
    for (const material of foliage.values()) {
      if (reason === "replaced") materials.delete(material);
      else materials.add(material);
    }
  }
  // A tile or a row of windows can share one material with its neighbours.
  for (const material of materials) {
    if ("map" in material && material.map instanceof T.Texture && material.map.image)
      textures.add(material.map);
    material.dispose();
  }
  if (reason === "replaced") textures.delete(roadMap);
  for (const texture of textures) texture.dispose();
}

export function streamCampus(scene: T.Scene, game: Game, high: boolean, canvas: HTMLCanvasElement) {
  const roofs = roofMap();
  game.roofHeight = roofs.height;
  game.roofSurface = roofs.surfaces.height;
  const { area, staged, record } = window.simingStartup!.plan;
  let local = !!area;
  let gateModel: T.Object3D | undefined;
  let surfaceReady: Promise<void> | undefined;
  let opening: Opening | undefined;
  let shell: T.Object3D[] | undefined;
  async function showEntrance() {
    if (!opening || shell) return;
    if (local) {
      if (!nearGate(game.subject) && game.loadedAt?.(game.subject)) return;
      // A legacy save inside a removed building can be reset by Game.restore.
      // In that case switch to the real gate surface before drawing anything.
      if (!nearGate(game.subject)) {
        // A building change can force the nearest safe landing outside
        // this square. Resolve it on the full survey before enabling input.
        await ready();
        if (record.state) game.restore(record.state);
        return;
      }
      local = false;
      releaseGate(opening, "replaced");
      const gateScene = new T.Scene();
      game.obstacles = [];
      game.areas = [];
      game.walls = [];
      game.walks = undefined;
      buildGate(gateScene, game, high, opening.roadMap, opening.foliage);
      opening.objects = gateScene.children.slice();
      scene.add(...opening.objects);
      game.loadedAt = nearGate;
      canvas.dataset.buildings = "gate";
      if (gateModel) scene.add(gateModel);
    }
    if (canvas.dataset.gate === "ready") return;
    // Use isolated colliders: buildGate already registered them on the player.
    shell = entranceShell(new Game());
    scene.add(...shell);
  }
  // Install ground and collision surfaces synchronously. Any failure here
  // goes to the welcome screen before the player can move.
  function prepareGate() {
    const gateScene = new T.Scene();
    // The full survey changes tile heights, but the road paint and
    // its UV footprint are identical through staging and retries.
    const roadMap = groundMap(high);
    const foliage: FoliageMaterials = new Map();
    function attach() {
      opening = { objects: gateScene.children.slice(), roadMap, foliage };
      scene.add(...opening.objects);
    }
    function failed(error: unknown): never {
      releaseGate({ objects: gateScene.children.slice(), roadMap, foliage }, "failed");
      throw error;
    }
    if (area) {
      game.loadedAt = area.covers;
      canvas.dataset.buildings = "local";
      surfaceReady = Promise.all([
        import("./vicinity"),
        downloadParts(area.parts, { priority: "high" }),
      ])
        .then(([{ buildVicinity }, data]) => {
          buildVicinity(gateScene, game, high, roadMap, foliage, area.key, data);
          attach();
        })
        .catch(failed);
    } else {
      game.loadedAt = nearGate;
      canvas.dataset.buildings = "gate";
      try {
        buildGate(gateScene, game, high, roadMap, foliage);
        attach();
      } catch (error) {
        failed(error);
      }
    }
    scene.userData.streamingGate = true;
    // Only the model is retried. Rebuilding the surface would duplicate the
    // existing obstacles and replace the ground under a moving player.
    return async function loadGate() {
      canvas.dataset.gate = "loading";
      const gate = await loadBuildings(gateScene, simingTransfer, roofs);
      scene.userData.lightAddedMeshes?.(gate.scene);
      if (shell) {
        releaseGate({ objects: shell, roadMap }, "replaced");
        for (const mesh of shell)
          if (mesh instanceof T.Mesh && mesh.geometry instanceof T.ExtrudeGeometry)
            mesh.geometry.dispose();
        shell = undefined;
      }
      gateModel = gate.scene;
      if (!local) scene.add(gate.scene);
      canvas.dataset.surveyParts = String(gate.surveyCount);
      canvas.dataset.buildingParts = String(gate.count);
      canvas.dataset.gate = "ready";
      return gate;
    };
  }
  async function startDistrict() {
    if (import.meta.env.PROD) warmDistrict(false);
    await assemble(scene, game, high);
    const campus = await loadBuildings(
      scene,
      import.meta.env.PROD ? simingTransfer : "siming.glb",
      roofs,
    );
    scene.add(campus.scene);
    let surveyCount = campus.surveyCount;
    let count = campus.count;
    if (import.meta.env.PROD) {
      const rest = await loadBuildings(scene, districtTransfer, roofs);
      scene.add(rest.scene);
      surveyCount += rest.surveyCount;
      count += rest.count;
    }
    canvas.dataset.surveyParts = String(surveyCount);
    canvas.dataset.buildingParts = String(count);
    canvas.dataset.buildings = "ready";
    return campus;
  }
  const load = staged ? prepareGate() : startDistrict;
  let layer: ReturnType<typeof load> | undefined;
  function buildings() {
    if (layer) return layer;
    const request = (layer = load());
    if (staged)
      void request.catch((error) => {
        // A later trip or reconnect can retry a transient failure. A retired
        // hash must stay retired until the player refreshes the entire page.
        if (!(error instanceof MissingTransfer)) layer = undefined;
        canvas.dataset.gate = "error";
        console.warn("Gate detail unavailable", error);
      });
    return request;
  }
  const initial = buildings();
  // Only a ground surface and the selected player are needed to walk.
  const surface = surfaceReady ?? (staged ? Promise.resolve() : initial);
  let pending: Promise<void> | undefined;
  let required = false;
  let paused: Promise<void> | undefined;
  let resume: (() => void) | undefined;
  const travel = new AbortController();
  // Park the remaining requests, retries and decoder together, retaining
  // successful parts until the player returns or chooses to travel.
  function awaitSelection() {
    if (!required && !canWarm())
      return (paused ??= new Promise<void>((resolve) => {
        resume = resolve;
      }));
  }
  async function complete() {
    const campus = await buildings();
    if (!opening) return;
    await awaitSelection();
    const prepare = scene.userData.loadDistrictShaders?.();
    const stagedScene = new T.Scene();
    const collision = new Game();
    // Let low-priority desktop textures overlap decoding and the remaining
    // scene work, once all the district model bytes have arrived.
    warmDistrict(!required, {
      interrupt: () => (required ? undefined : warmSignal()),
      progress(done, total) {
        if (done === total) canvas.dispatchEvent(new Event("districtdownload"));
      },
      awaitSelection,
    });
    if (!required) await stageDistrict(travel.signal, awaitSelection);
    await awaitSelection();
    await assemble(stagedScene, collision, high, opening, awaitSelection);
    const rest = await loadBuildings(stagedScene, districtTransfer, roofs, true);
    stagedScene.add(rest.scene);
    await nextFrame();
    scene.userData.completeGrass?.(stagedScene);
    scene.userData.clearGrass = stagedScene.userData.clearGrass;
    scene.userData.haiyunPaths = stagedScene.userData.haiyunPaths;
    scene.userData.lightAddedMeshes?.(stagedScene);
    // The gate remains playable during shader linking and texture uploads.
    try {
      await prepare?.(stagedScene);
    } catch (error) {
      // A failed warm-up must not turn a successful download into a retry.
      console.warn("District shaders will compile on demand", error);
    }
    await nextFrame();
    releaseGate(opening, "replaced");
    opening = undefined;
    if (local) {
      scene.add(campus.scene);
      local = false;
    }
    game.validateParking(collision);
    game.obstacles = collision.obstacles;
    game.areas = collision.areas;
    game.walls = collision.walls;
    game.footbridge = collision.footbridge;
    game.bridges = collision.bridges;
    game.walks = collision.walks;
    scene.add(...stagedScene.children.slice());
    delete scene.userData.streamingGate;
    delete scene.userData.completeGrass;
    delete scene.userData.loadDistrictShaders;
    canvas.dataset.surveyParts = String(campus.surveyCount + rest.surveyCount);
    canvas.dataset.buildingParts = String(campus.count + rest.count);
    canvas.dataset.buildings = "ready";
    canvas.dispatchEvent(new Event("districtready"));
  }
  function start() {
    resume?.();
    resume = paused = undefined;
    return (pending ??= complete().catch((error) => {
      // A retired URL cannot be retried against a newer set of collision
      // groups. Wait for a page refresh to request a consistent pair.
      if (!(error instanceof MissingTransfer)) pending = undefined;
      canvas.dataset.buildings = "error";
      throw error;
    }));
  }
  function ready() {
    required = true;
    travel.abort();
    return start();
  }
  return {
    buildings,
    surface,
    showEntrance,
    local: () => local,
    ready,
    warm: start,
    get staged() {
      return staged && !!opening;
    },
    updateDetail: roofs.updateDetail,
  };
}
