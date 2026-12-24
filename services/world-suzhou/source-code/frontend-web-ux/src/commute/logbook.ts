import type { OfficeId, Station } from "./offices";
const record = (id: OfficeId) => "world-suzhou:desk:v1:" + id;
const finished = new Set<OfficeId>();
export function completed(id: OfficeId) {
  if (finished.has(id)) return true;
  try {
    return localStorage.getItem(record(id)) === "1";
  } catch {
    return false;
  }
}
export function remember(id: OfficeId) {
  finished.add(id);
  try {
    const prior = localStorage.getItem(record(id));
    if (prior !== null) return prior === "1";
    localStorage.setItem(record(id), "1");
    return true;
  } catch {
    return false;
  }
}

const taskKey = (id: OfficeId, floor: number, s: Station["id"]) =>
  "world-suzhou:seat:v1:" + id + ":" + floor + ":" + s;
const stamped = new Set<string>();
export function reviewed(id: OfficeId, floor: number, s: Station["id"]) {
  const key = taskKey(id, floor, s);
  if (stamped.has(key)) return true;
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}
export function stamp(id: OfficeId, floor: number, s: Station["id"]) {
  const key = taskKey(id, floor, s);
  stamped.add(key);
  const ok = remember(id);
  try {
    const prior = localStorage.getItem(key);
    if (prior !== null) return prior === "1" && ok;
    localStorage.setItem(key, "1");
    return ok;
  } catch {
    return false;
  }
}
