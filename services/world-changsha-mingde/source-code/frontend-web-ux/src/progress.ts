import {
  interiorCollisionRevision,
  landscapeRevision,
  libraryEntryRevision,
  sizhenRoofRevision,
} from "./edition";
import { readSave, savedWalk, saveKey, type State } from "./navigation";

export function combinedVisits(current: State, other: State) {
  return Array.from(new Set([...other.visited, ...current.visited]));
}

// Tabs have independent cameras. Only write fields the user has actually
// changed in this tab, preserving the latest position on a light-only save.
export function combine(
  current: State,
  latest: State | undefined,
  pose: boolean,
  light: boolean,
): State {
  if (!latest) return current;
  return {
    ...(pose ? current : latest),
    dusk: light ? current.dusk : latest.dusk,
    visited: combinedVisits(current, latest),
  };
}
export function progress(
  current: State,
  requested: boolean,
  time: boolean,
  refresh: () => void,
  destination?: () => State | undefined,
) {
  let pose = requested,
    light = time,
    visits = false,
    last = 0;
  // Preserve throttling when the renderer sleeps before the final save.
  let timer: number | undefined;
  function flush(now: number, force = false) {
    if (!(pose || light || visits)) return;
    if (!force && now - last < 950) {
      timer ??= window.setTimeout(() => flush(performance.now(), true), 950 - (now - last));
      return;
    }
    clearTimeout(timer);
    timer = undefined;
    try {
      // A light or stamp save upgrades the latest pose even if this tab
      // has stayed still. Carry over the entrance turn before tagging it.
      const latest = readSave(savedWalk(localStorage), { adjustLibraryHeading: !pose });
      // An intermediate foot height can be below the campus flight datum.
      // A reload during an approach resumes at the checked endpoint.
      const target = destination?.();
      const saved = target
        ? { ...current, flying: target.flying, altitude: target.altitude }
        : current;
      const result = combine(saved, latest, pose, light);
      if (result.visited.length > current.visited.length) {
        current.visited = result.visited;
        refresh();
      }
      localStorage.setItem(
        saveKey,
        JSON.stringify({
          v: 1,
          layout: 6,
          landscape: landscapeRevision,
          libraryEntry: libraryEntryRevision,
          interiors: interiorCollisionRevision,
          sizhenRoof: sizhenRoofRevision,
          ...result,
        }),
      );
    } catch {
      // Private browsing and storage quotas should not interrupt a walk.
    }
    last = now;
    pose = light = visits = false;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== saveKey) return;
    const other = readSave(e.newValue);
    if (!other) return;
    const merged = combinedVisits(current, other);
    if (merged.length > current.visited.length) {
      current.visited = merged;
      refresh();
    }
    // If two tabs earned different stamps concurrently, the next flush
    // must also publish the missing local stamp. Do not echo equal sets.
    if (merged.length > other.visited.length) {
      visits = true;
      flush(performance.now());
    }
  });
  return {
    flush,
    move() {
      pose = true;
    },
    sky() {
      light = true;
    },
    stamp() {
      visits = true;
    },
  };
}
