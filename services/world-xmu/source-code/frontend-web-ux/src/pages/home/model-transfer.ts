// Keep this entry dependency free of Three and scene data. Model transfers
// can start while the browser downloads and evaluates the game bundle.
import { directView, dockModel, heroModel, needsDockModel } from "./opening-route";
import type { Character } from "../../../../backend-service/save";
import { readModel } from "../../shared/read-model";
import { downloadParts, type ModelParts, type PartSchedule } from "../../shared/parts";
import { canWarm, warmPause } from "../../shared/warm";
import { download, MissingTransfer } from "../../shared/download";
import { districtTransfer, simingTransfer, unpackSiming } from "./siming-transfer";

declare const __MODEL_PATHS__: Record<string, ModelParts>;

export { MissingTransfer };
export const campusFile = import.meta.env.PROD ? simingTransfer : "siming.glb";
export const dockFile = dockModel + ".glb";
export function heroFile(armor: boolean, character?: Character) {
  return heroModel(armor, character) + ".glb";
}
export {
  directView,
  dockRequested,
  dockView,
  needsDockModel,
  viewpointName,
} from "./opening-route";

const pending = new Map<string, Promise<ArrayBuffer>>();
const catalog = typeof __MODEL_PATHS__ === "undefined" ? undefined : __MODEL_PATHS__;
const key = (file: string) => "/assets/" + file.replace(/\.glb$/, ".bin");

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
  const offlineFallback = file === "campus-overview.glb" || file === "campus-white.glb";
  const siming = file === simingTransfer || file === districtTransfer;
  if (catalog) {
    const name = key(file);
    const parts = catalog[name];
    if (!parts || retryAt.get(file) === Infinity) throw new MissingTransfer(name);
    const warm = prepared.get(file);
    warm?.pause.claim(background ? "low" : "high");
    prepared.delete(file);
    const avatar = file === heroFile(true) || file === heroFile(false);
    const encoding = siming
      ? "siming"
      : avatar
        ? "hero"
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
  // Development and offline inspection use source GLBs directly.
  const url = "/assets/" + file;
  const bytes = (await download(url, { offlineFallback })).buffer;
  return siming ? unpackSiming(bytes) : bytes;
}

function transfer(file: string, background = false, schedule?: PartSchedule) {
  let job = pending.get(file);
  if (!job) {
    // The transforms mutate their input. Decode inside the shared job
    // so simultaneous consumers cannot transform the same buffer twice.
    job = request(file, background, schedule);
    pending.set(file, job);
    // Warming may precede a consumer by several seconds.
    void job.catch(() => {});
  }
  return job;
}

export function warmDistrict(background: boolean, schedule?: PartSchedule) {
  if (import.meta.env.PROD) transfer(districtTransfer, background, schedule);
}

export function warmModels(armor: boolean, character?: Character, staged = false) {
  if (needsDockModel()) transfer(dockFile);
  transfer(heroFile(armor, character));
  transfer(campusFile, staged);
  if (directView()) warmDistrict(false);
}

export async function modelBytes(file: string, background = false, schedule?: PartSchedule) {
  const job = transfer(file, background, schedule);
  try {
    return await job;
  } finally {
    // The loader now owns the buffer. Do not retain the complete file after
    // creating its GPU resources and collision surfaces.
    if (pending.get(file) === job) pending.delete(file);
  }
}
