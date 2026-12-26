import { canWarm, prepareModules } from "../../shared/warm";
import * as T from "three";
import { Game } from "./game";
import { buildGate, entranceShell } from "./opening";
import { stageGate } from "./opening-route";
import type { FoliageMaterials } from "./campus";
import { groundMap } from "./grades";
import { loadGround } from "./heightmap";
import { loadBuildings, roofMap } from "./blender-buildings";
import { directView, MissingTransfer, warmDistrict } from "./model-transfer";
import { districtTransfer, simingTransfer } from "./siming-transfer";
import type { SaveData } from "../../../../backend-service/save";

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

export function streamCampus(
  scene: T.Scene,
  game: Game,
  high: boolean,
  canvas: HTMLCanvasElement,
  state?: SaveData | null,
) {
  const roofs = roofMap();
  game.roofHeight = roofs.height;
  game.roofSurface = roofs.surfaces.height;
  const staged = stageGate(state, directView());
  let opening: Opening | undefined;
  let shell: T.Object3D[] | undefined;
  function showEntrance() {
    if (!opening || canvas.dataset.gate === "ready" || shell) return;
    // Use isolated colliders: buildGate already registered them on the player.
    shell = entranceShell(new Game());
    scene.add(...shell);
  }
  // Install ground and collision surfaces synchronously. Any failure here
  // goes to the welcome screen before the player can move.
  function startGate() {
    const gateScene = new T.Scene();
    // The full survey changes tile heights, but the road paint and
    // its UV footprint are identical through staging and retries.
    const roadMap = groundMap(high);
    const foliage: FoliageMaterials = new Map();
    try {
      buildGate(gateScene, game, high, roadMap, foliage);
    } catch (error) {
      releaseGate({ objects: gateScene.children.slice(), roadMap, foliage }, "failed");
      throw error;
    }
    opening = { objects: gateScene.children.slice(), roadMap, foliage };
    scene.add(...opening.objects);
    scene.userData.streamingGate = true;
    canvas.dataset.buildings = "gate";
    function attachGate(gate: Awaited<ReturnType<typeof loadBuildings>>) {
      scene.userData.lightAddedMeshes?.(gate.scene);
      if (shell) {
        releaseGate({ objects: shell, roadMap }, "replaced");
        for (const mesh of shell)
          if (mesh instanceof T.Mesh && mesh.geometry instanceof T.ExtrudeGeometry)
            mesh.geometry.dispose();
        shell = undefined;
      }
      scene.add(gate.scene);
      canvas.dataset.buildingParts = String(gate.count);
      canvas.dataset.gate = "ready";
      return gate;
    }
    let detail: ReturnType<typeof loadBuildings> | undefined;
    function loadDetail() {
      if (detail) return detail;
      canvas.dataset.gate = "loading";
      detail = loadBuildings(gateScene, simingTransfer, roofs)
        .catch((error) => {
          // A travel retry can fetch a transiently unavailable gate again.
          // Keep the opening and its collision data, and retain retired hashes.
          if (!(error instanceof MissingTransfer)) detail = undefined;
          throw error;
        })
        .then(attachGate);
      void detail.catch((error) => {
        canvas.dataset.gate = "error";
        console.warn("Gate detail unavailable", error);
      });
      return detail;
    }
    void loadDetail();
    return loadDetail;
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
    let count = campus.count;
    if (import.meta.env.PROD) {
      const rest = await loadBuildings(scene, districtTransfer, roofs);
      scene.add(rest.scene);
      count += rest.count;
    }
    canvas.dataset.buildingParts = String(count);
    canvas.dataset.buildings = "ready";
    return campus;
  }
  const district = staged ? undefined : startDistrict();
  const buildings = district ? () => district : startGate();
  // Distant saves and tours need the complete collision map before entry.
  const surface = district ?? Promise.resolve();
  let pending: Promise<void> | undefined;
  let required = false;
  let paused: Promise<void> | undefined;
  let resume: (() => void) | undefined;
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
    const prepare = scene.userData.loadDistrictShaders?.();
    const stagedScene = new T.Scene();
    const collision = new Game();
    // Let low-priority desktop textures overlap decoding and the remaining
    // scene work, once all the district model bytes have arrived.
    warmDistrict(!required, {
      progress(done, total) {
        if (done === total) canvas.dispatchEvent(new Event("districtdownload"));
      },
      awaitSelection,
    });
    await assemble(stagedScene, collision, high, opening, awaitSelection);
    const rest = await loadBuildings(stagedScene, districtTransfer, roofs, true);
    stagedScene.add(rest.scene);
    await nextFrame();
    scene.userData.completeGrass?.(stagedScene);
    scene.userData.clearGrass = stagedScene.userData.clearGrass;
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
    return start();
  }
  return {
    buildings,
    surface,
    showEntrance,
    ready,
    warm: start,
    staged,
    updateDetail: roofs.updateDetail,
  };
}
