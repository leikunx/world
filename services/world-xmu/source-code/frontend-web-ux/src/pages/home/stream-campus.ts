import { prepareModules } from "../../shared/warm";
import * as T from "three";
import { Game } from "./game";
import { buildGate, nearGate } from "./opening";
import { loadGround } from "./heightmap";
import { loadBuildings, roofMap } from "./blender-buildings";
import { directView, MissingTransfer, warmDistrict } from "./model-transfer";
import { districtTransfer, simingTransfer } from "./siming-transfer";
import type { SaveData } from "../../../../backend-service/save";

export function needsDistrict(state: SaveData) {
  return (
    state.rooftop || state.flightY !== undefined || !nearGate(state.player) || !nearGate(state.car)
  );
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

async function assemble(scene: T.Scene, game: Game, high: boolean, background: boolean) {
  // College cameras and landscaping read heights at module evaluation.
  // Install the full grid before the browser evaluates those modules.
  prepareModules("district", background ? "low" : "auto");
  await loadGround();
  const { worldSections } = await import("./scenery");
  let last = performance.now();
  for (const _ of worldSections(scene, game, high)) {
    if (background && performance.now() - last > 5) {
      await nextFrame();
      last = performance.now();
    }
  }
}

function releaseGate(objects: T.Object3D[]) {
  const materials = new Set<T.Material>();
  const textures = new Set<T.Texture>();
  for (const object of objects) {
    object.removeFromParent();
    if (!(object instanceof T.Mesh)) continue;
    // Instance shapes are shared by the gate and the full district.
    if (object instanceof T.InstancedMesh) object.dispose();
    else object.geometry.dispose();
    const list: T.Material[] = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of list) materials.add(material);
  }
  // A tile or a row of windows can share one material with its neighbours.
  for (const material of materials) {
    if ("map" in material && material.map instanceof T.Texture && material.map.image)
      textures.add(material.map);
    material.dispose();
  }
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
  const staged = import.meta.env.PROD && !directView() && !(state && needsDistrict(state));
  const gateScene = new T.Scene();
  const first = async () => {
    if (staged) {
      buildGate(gateScene, game, high);
      try {
        const gate = await loadBuildings(gateScene, simingTransfer, roofs);
        const opening = gateScene.children.slice();
        scene.add(...opening, gate.scene);
        scene.userData.streamingGate = true;
        canvas.dataset.buildings = "gate";
        canvas.dataset.buildingParts = String(gate.count);
        return { ...gate, temporary: opening };
      } catch (error) {
        releaseGate(gateScene.children.slice());
        throw error;
      }
    }
    if (import.meta.env.PROD) warmDistrict(false);
    await assemble(scene, game, high, false);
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
    return { ...campus, temporary: [] as T.Object3D[] };
  };
  const buildings = first();
  let pending: Promise<void> | undefined;
  async function complete() {
    const campus = await buildings;
    if (!campus.temporary.length) return;
    const stagedScene = new T.Scene();
    const collision = new Game();
    // Let low-priority desktop textures overlap decoding and the remaining
    // scene work, once all the district model bytes have arrived.
    warmDistrict(true, (done, total) => {
      if (done === total) canvas.dispatchEvent(new Event("districtdownload"));
    });
    await assemble(stagedScene, collision, high, true);
    const rest = await loadBuildings(stagedScene, districtTransfer, roofs, true);
    stagedScene.add(rest.scene);
    await nextFrame();
    scene.userData.completeGrass?.(stagedScene);
    scene.userData.clearGrass = stagedScene.userData.clearGrass;
    scene.userData.lightAddedMeshes?.(stagedScene);
    // The gate remains playable during shader linking and texture uploads.
    try {
      await scene.userData.prepareDistrict?.(stagedScene);
    } catch (error) {
      // A failed warm-up must not turn a successful download into a retry.
      console.warn("District shaders will compile on demand", error);
    }
    await nextFrame();
    releaseGate(campus.temporary);
    campus.temporary.length = 0;
    game.obstacles = collision.obstacles;
    game.footbridge = collision.footbridge;
    scene.add(...stagedScene.children.slice());
    delete scene.userData.streamingGate;
    delete scene.userData.completeGrass;
    delete scene.userData.prepareDistrict;
    canvas.dataset.buildingParts = String(campus.count + rest.count);
    canvas.dataset.buildings = "ready";
    canvas.dispatchEvent(new Event("districtready"));
  }
  function ready() {
    return (pending ??= complete().catch((error) => {
      // A retired URL cannot be retried against a newer set of collision
      // groups. Wait for a page refresh to request a consistent pair.
      if (!(error instanceof MissingTransfer)) pending = undefined;
      canvas.dataset.buildings = "error";
      throw error;
    }));
  }
  return { buildings, ready, staged, updateDetail: roofs.updateDetail };
}
