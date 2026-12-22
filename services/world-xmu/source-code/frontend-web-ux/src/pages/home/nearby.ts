import { edgeDistance, furong, reservoir, map } from "./geography";
import { dockOrigin } from "./training-dock";
import { dockFile, warmNearby } from "./model-transfer";
import { canWarm, prepareModules } from "../../shared/warm";

export const monumentRange = 240;
export function monumentSites() {
  return [
    { name: "chen-jiageng", x: -986.0569786, z: -230.6110563, yaw: -0.437, retryAt: 0 },
    { name: "luxun", x: -752, z: -71, yaw: -3.04, retryAt: 0 },
  ];
}
export type Monument = ReturnType<typeof monumentSites>[number];

// At either plaza the other sculpture is inside its speculative band.
// Let the current view finish without assuming a visit to the other one.
export function nextModel(x: number, z: number, dock: boolean, sites: readonly Monument[]) {
  let gap = dock ? Math.hypot(x - dockOrigin.x, z - dockOrigin.z) - 680 : Infinity;
  let file = dockFile;
  for (const site of sites) {
    const distance = Math.hypot(x - site.x, z - site.z) - monumentRange;
    if (distance <= 0) return;
    if (!site.retryAt && distance < gap) {
      gap = distance;
      file = site.name + ".glb";
    }
  }
  if (gap > 0 && gap <= 100) return file;
}

export function nearby(sites: readonly Monument[]) {
  let nextCheck = 0,
    lastVisit = -1,
    warming = false,
    shorePrepared = false;
  function pause() {
    if (warming) warmNearby();
    warming = false;
  }
  function warm(now: number, x: number, z: number, dock: boolean, visit: number, walking: boolean) {
    // A teleport invalidates the previous approach immediately.
    if (visit === lastVisit && now < nextCheck) return;
    // A connection change can wake a parked transfer before the next frame.
    // Drop its selection now, even if the new approach cannot start yet.
    if (!canWarm()) return pause();
    lastVisit = visit;
    nextCheck = now + 300;
    // The board activates automatically when a walker crosses a shore.
    if (
      walking &&
      !shorePrepared &&
      [furong, reservoir, map.land].some((ring) => edgeDistance(ring, x, z) < 20)
    ) {
      prepareModules("surf", "low");
      shorePrepared = true;
    }
    const file = nextModel(x, z, dock, sites);
    if (!file) return pause();
    if (file !== dockFile) prepareModules("monuments", "low");
    warming = true;
    warmNearby(file);
  }
  return { warm, pause };
}
