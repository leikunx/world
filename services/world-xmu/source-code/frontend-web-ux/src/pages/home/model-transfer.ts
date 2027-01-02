// Keep this entry dependency free of Three and scene data. Model transfers
// can start while the browser downloads and evaluates the game bundle.
import { directView, dockModel, heroModel, lanyuGameModel, needsDockModel } from "./opening-route";
import { hasLightRig, isCharacter, type Character } from "../../../../backend-service/characters";
import { readModel } from "../../shared/read-model";
import { downloadParts, type ModelParts, type PartSchedule } from "../../shared/parts";
import { canWarm, warmPause } from "../../shared/warm";
import { download, MissingTransfer } from "../../shared/download";
import { districtTransfer, simingTransfer, unpackSiming } from "./siming-transfer";

declare const __MODEL_PATHS__: Record<string, ModelParts>;

export { MissingTransfer };
export const campusFile = import.meta.env.PROD ? simingTransfer : "siming.glb";
export const dockFile = dockModel + ".glb";
export { lanyuGameModel };
const catalog = typeof __MODEL_PATHS__ === "undefined" ? undefined : __MODEL_PATHS__;
export function heroFile(
  armor: boolean,
  character: Character = "lanyu",
  detail: "game" | "full" | "preview" = "full",
) {
  const name = heroModel(armor, character, detail === "game" && !!catalog);
  if (detail === "preview" && hasLightRig(name)) return name + "-lite.glb";
  return name + ".glb";
}
export {
  directView,
  dockRequested,
  dockView,
  needsDockModel,
  viewpointName,
} from "./opening-route";

type Transfer = {
  bytes: Promise<ArrayBuffer>;
  // Only jobs owned exclusively by cancellable consumers can be aborted.
  controller?: AbortController;
  readers: number;
};
const pending = new Map<string, Transfer>();
// Keep recently selected avatars available to both the wardrobe preview
// and the player. GLTFLoader parses its own buffer views for each rig.
const avatarBytes = new Map<string, ArrayBuffer>();
const previews = new Map<string, ArrayBuffer>();
const key = (file: string) => "/assets/" + file.replace(/\.glb$/, ".bin");
function avatarCache(file: string) {
  if (!file.endsWith(".glb")) return;
  if (file.endsWith("-lite.glb") && hasLightRig(file.slice(0, -9))) return previews;
  if (file === "egret.glb" || isCharacter(file.slice(0, -4))) return avatarBytes;
}

export function hasModel(file: string) {
  return avatarCache(file)?.has(file);
}

// Keep only compressed bytes for a possible visit. Loading the actual
// landmark takes over this same request and is the first to start a decoder.
const prepared = new Map<
  string,
  { bytes: Promise<ArrayBuffer>; pause: ReturnType<typeof warmPause> }
>();
// Keep one previous approach while preparing the next one. The build
// verifies the two largest compressed models together fit under 4 MB.
// Older pieces can still be reused from the browser's immutable HTTP cache.
export const nearbyLimit = 2;
const retryAt = new Map<string, number>();
export function warmNearby(file?: string) {
  for (const [name, job] of prepared) job.pause.select(name === file);
  if (!file) return;
  const cached = prepared.get(file);
  if (cached) {
    // Keep the most recently approached model, even after turning back.
    prepared.delete(file);
    prepared.set(file, cached);
    return;
  }
  const parts = catalog?.[key(file)];
  if (!parts || !canWarm() || pending.has(file) || performance.now() < (retryAt.get(file) ?? 0))
    return;
  if (prepared.size >= nearbyLimit) {
    const [name, oldest] = prepared.entries().next().value!;
    prepared.delete(name);
    oldest.pause.retire();
  }
  const pause = warmPause();
  const bytes = downloadParts(parts, { speculative: pause });
  prepared.set(file, { bytes, pause });
  void bytes.catch((error) => {
    // An evicted or claimed job no longer owns this cache entry.
    if (prepared.get(file)?.bytes !== bytes) return;
    prepared.delete(file);
    retryAt.set(file, error instanceof MissingTransfer ? Infinity : performance.now() + 15000);
  });
}

async function request(file: string, background: boolean, schedule?: PartSchedule) {
  const offlineFallback =
    !!schedule?.signal || file === "campus-overview.glb" || file === "campus-white.glb";
  const siming = file === simingTransfer || file === districtTransfer;
  if (catalog) {
    const name = key(file);
    const parts = catalog[name];
    if (!parts || retryAt.get(file) === Infinity) throw new MissingTransfer(name);
    const warm = prepared.get(file);
    warm?.pause.claim(background ? "low" : "high");
    prepared.delete(file);
    const avatar = file === "hero.glb" || file === "egret.glb";
    const encoding = siming
      ? "siming"
      : avatar
        ? "hero"
        : file === lanyuGameModel + ".glb"
          ? "lanyu-lite"
          : file === "changfeng.glb"
            ? "changfeng"
            : "geometry";
    return readModel(parts, encoding, {
      background,
      offlineFallback,
      ...schedule,
      preload: warm?.bytes,
    });
  }
  // Vite serves the original GLBs and derives light previews on demand.
  const url = "/assets/" + file;
  const bytes = (await download(url, { offlineFallback, signal: schedule?.signal })).buffer;
  return siming ? unpackSiming(bytes) : bytes;
}

function transfer(file: string, background = false, schedule?: PartSchedule): Transfer {
  const cache = avatarCache(file);
  const cached = cache?.get(file);
  if (cached && cache) {
    cache.delete(file);
    cache.set(file, cached);
    return { bytes: Promise.resolve(cached), readers: 0 };
  }
  let job = pending.get(file);
  if (!job) {
    // Decode inside the shared job. The transforms must run only once.
    const controller = schedule?.signal ? new AbortController() : undefined;
    const bytes = request(file, background, { ...schedule, signal: controller?.signal });
    job = { bytes, controller, readers: 0 };
    pending.set(file, job);
    // Warming may precede a consumer by several seconds.
    void bytes.catch(() => {});
  } else if (!schedule?.signal) {
    // A live player or a required warm-up has claimed the same bytes.
    job.controller = undefined;
  }
  return job;
}

export function warmDistrict(background: boolean, schedule?: PartSchedule) {
  if (import.meta.env.PROD) transfer(districtTransfer, background, schedule);
}

export function warmModels(armor: boolean, character?: Character, staged = false) {
  if (needsDockModel()) transfer(dockFile);
  transfer(heroFile(armor, character, "game"));
  transfer(campusFile, staged);
  if (directView()) warmDistrict(false);
}

export async function modelBytes(file: string, background = false, schedule?: PartSchedule) {
  const signal = schedule?.signal;
  signal?.throwIfAborted();
  const job = transfer(file, background, schedule);
  job.readers++;
  const abort = () => {
    if (--job.readers || !job.controller || pending.get(file) !== job) return;
    // Remove synchronously so a rapid A → B → A can start a fresh request.
    pending.delete(file);
    job.controller.abort();
  };
  signal?.addEventListener("abort", abort, { once: true });
  const cache = avatarCache(file);
  try {
    const bytes = await job.bytes;
    signal?.throwIfAborted();
    if (cache) {
      cache.set(file, bytes);
      if (cache.size > 3) cache.delete(cache.keys().next().value!);
    }
    return bytes;
  } catch (error) {
    if (cache && error instanceof MissingTransfer) retryAt.set(file, Infinity);
    throw error;
  } finally {
    signal?.removeEventListener("abort", abort);
    // Scene layers are released as soon as the renderer has their buffers.
    if (pending.get(file) === job) pending.delete(file);
  }
}
