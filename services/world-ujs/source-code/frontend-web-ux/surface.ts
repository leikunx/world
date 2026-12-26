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

// Only used when the original footing has disappeared after a map change.
// Leave valid positions (including boat positions) at full precision.
export async function nearbyFooting(surface: ReturnType<typeof createSurface>, x: number, y: number) {
  const cx = Math.round(x)+900, cy = Math.round(y)+850;
  if (![cx, cy].every(i => Number.isInteger(i) && i >= 0 && i < side)) return null;
  const radius = 12;
  await surface.prepare(y, radius+1);
  const grid = surface.data;
  let best: [number, number] | null = null, distance = radius**2;
  for (let j = Math.max(1, cy-radius); j <= Math.min(side-2, cy+radius); j++) {
    for (let i = Math.max(1, cx-radius); i <= Math.min(side-2, cx+radius); i++) {
      const d = (i-900-x)**2+(j-850-y)**2;
      const k = j*side+i;
      if (!grid[k] || d > distance || (best && d === distance)) continue;
      if ([k-1,k+1,k-side,k+side].every(n => grid[n] && Math.abs(grid[n]-grid[k]) <= 6)) {
        best = [i-900, j-850];
        distance = d;
      }
    }
  }
  // A follow camera or the next movement can need another band.
  if (best && !surface.ready(best[1])) await surface.prepare(best[1]);
  return best;
}
