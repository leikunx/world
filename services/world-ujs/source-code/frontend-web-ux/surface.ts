// Keep a whole row addressable by the original y*1800+x key. Each gzip
// member is independent so the walking client only needs local rows.
export const side = 1800;
export const rows = 120;
const bands = side / rows;
const size = side * rows;
const band = (y: number) => Math.max(0, Math.min(bands - 1, Math.floor((Math.round(y) + 850) / rows)));

export function createSurface(files: string[], expand: (names: string[]) => Promise<Uint8Array>) {
  if (files.length !== bands || new Set(files).size !== bands) throw Error("Invalid surface index");
  const data = new Uint8Array(side * side);
  const loaded = new Uint8Array(bands);
  const pending = new Map<number, Promise<void>>();

  function fetchBand(id: number) {
    const request = pending.get(id);
    if (request) return request;
    const next = expand([files[id]]).then(bytes => {
      if (bytes.length !== size) throw Error("Invalid land band");
      data.set(bytes, id * size);
      loaded[id] = 1;
    }).finally(() => pending.delete(id));
    pending.set(id, next);
    return next;
  }
  // A camera may travel seven units behind a car. Include the next frame's
  // displacement and the footprint of both wheel axles in the guard area.
  function ready(y: number, margin = 10) {
    const end = band(y + margin);
    for (let i = band(y - margin); i <= end; i++) if (!loaded[i]) return false;
    return true;
  }
  async function prepare(y: number, margin = 10) {
    if (!Number.isFinite(y) || !Number.isFinite(margin) || margin < 0) throw Error("Invalid surface range");
    const end = band(y + margin);
    const requests = [];
    for (let i = band(y - margin); i <= end; i++) if (!loaded[i]) requests.push(fetchBand(i));
    await Promise.all(requests);
  }
  return {data, ready, prepare};
}
