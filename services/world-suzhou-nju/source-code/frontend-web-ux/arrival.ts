import { findPlace, getSaved, route, spawn } from "./places";
import { arrivalModels, walkTile, navFile, walkFile } from "./regions";
import { actorChoice } from "./preferences";
import { startDownload } from "./resources";

// Shared links override the last save. Use the same request cache as the
// scene in case it starts consuming a part during this module's evaluation.
export function arrival() {
  if (document.body?.dataset.ready) return false;
  const place = findPlace(route(new URL(location.href)).place);
  const saved = place ? undefined : getSaved();
  const at = place?.landing ?? place ?? saved ?? spawn;
  const id = walkTile(at.x, at.z);
  const files = [walkFile(id), navFile(id), ...arrivalModels(at)];
  if (saved?.mode === "fly") files.push("campus.bin");
  const { view, suit } = actorChoice();
  const actor = view === "third" && saved?.mode !== "car";
  if (actor) files.push(suit + ".glb");
  for (const name of files) startDownload(name);
  return actor;
}
