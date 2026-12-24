import { downloadParts, type ResourceParts } from "../../shared/parts";
import { canWarm, warmPause } from "../../shared/warm";
import { muralImage } from "./mural-catalog";

declare const __MURAL_PARTS__: Record<string, ResourceParts>;

// Each picture is its own immutable transfer. A direct selection claims an
// outstanding warm read, including a reader waiting for a shared slot.
export async function muralBitmap(
  path: string,
  signal: AbortSignal,
  warm?: ReturnType<typeof warmPause>,
) {
  let blob: Blob;
  const parts = typeof __MURAL_PARTS__ === "undefined" ? undefined : __MURAL_PARTS__[path];
  if (parts) {
    const bytes = await downloadParts(parts, { signal, speculative: warm, priority: "high" });
    blob = new Blob([bytes], { type: "image/webp" });
  } else {
    const response = await fetch(path, { signal, priority: warm ? "low" : "high" });
    if (!response.ok) throw new Error(path + " HTTP " + response.status);
    blob = await response.blob();
  }
  signal.throwIfAborted();
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type Demand = { number: number; full: boolean } | { strip: number };
export const stripImage = (index: number) =>
  "/assets/materials/mural-strip-" + String(index).padStart(2, "0") + "-far.webp";

type Task = { controller: AbortController; warm?: ReturnType<typeof warmPause> };
export function muralCache<T>(
  create: (image: HTMLImageElement) => T,
  release: (item: T) => void,
  invalidate: () => void,
  load = muralBitmap,
) {
  const cache = new Map<string, T>();
  const reads = new Map<string, Task>();
  const retry = new Map<string, number>();
  function enqueue(path: string, optional: boolean) {
    const controller = new AbortController();
    const task = { controller, warm: optional ? warmPause() : undefined };
    reads.set(path, task);
    void load(path, controller.signal, task.warm)
      .then((image) => {
        if (!controller.signal.aborted) cache.set(path, create(image));
      })
      .catch(() => {
        if (!controller.signal.aborted) retry.set(path, performance.now() + 5000);
      })
      .finally(() => {
        if (reads.get(path) === task) reads.delete(path);
        invalidate();
      });
  }
  const key = (request: Demand) =>
    "strip" in request ? stripImage(request.strip) : muralImage(request.number, request.full);
  function get(request: Demand) {
    const path = key(request);
    const item = cache.get(path);
    if (item) {
      cache.delete(path);
      cache.set(path, item);
    }
    return item;
  }

  // Recompute the short list on a jump. Do not drain a queue of stale views.
  function schedule(visible: Demand[], neighbour?: Demand) {
    const required = new Set(visible.map(key));
    const optional = neighbour && canWarm() ? key(neighbour) : undefined;
    let state: "ready" | "loading" | "error" = "ready";
    const now = performance.now();
    for (const [path, task] of reads) {
      if (required.has(path)) task.warm?.claim("high");
      else if (path !== optional) {
        task.controller.abort();
        reads.delete(path);
      }
    }
    for (const path of required) {
      if (cache.has(path)) continue;
      if ((retry.get(path) ?? 0) > now) {
        state = "error";
        continue;
      }
      if (state !== "error") state = "loading";
      if (!reads.has(path) && reads.size < 4) enqueue(path, false);
    }
    if (
      state === "ready" &&
      optional &&
      !cache.has(optional) &&
      !reads.size &&
      (retry.get(optional) ?? 0) <= now
    )
      enqueue(optional, true);

    // Do not keep a kilometre of decoded images and mipmaps on the GPU.
    let large = 0,
      small = 0,
      strips = 0;
    for (const [path, item] of Array.from(cache).reverse()) {
      const evict = path.includes("/mural-strip-")
        ? ++strips > 6
        : path.endsWith("-far.webp")
          ? ++small > 12
          : ++large > 6;
      if (evict && !required.has(path)) {
        release(item);
        cache.delete(path);
      }
    }
    return state;
  }
  return { schedule, get };
}
