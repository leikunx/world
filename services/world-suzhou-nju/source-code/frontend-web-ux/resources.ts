declare const NJU_ASSETS: Record<string, string[]>;
const assets = NJU_ASSETS;
export const available = (name: string) => Object.hasOwn(assets, name);
type Link = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number };
const connection = (navigator as Navigator & { connection?: Link }).connection;
export const canWarm = () =>
  new URLSearchParams(location.search).get("prefetch") !== "0" &&
  !document.hidden &&
  navigator.onLine &&
  !connection?.saveData &&
  !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "") &&
  (connection?.downlink ?? 10) >= 1.5;

// A new arrival, a requested tour or a blocking navigation tile may
// overtake queued visual refinements. Speculation gets one idle slot.
type Priority = "high" | "auto" | "low";
const rank = { high: 2, auto: 1, low: 0 };
// WebKit with ephemeral storage can fetch a binary twice for preload + fetch.
// Adopt the HTML entry's real promises, including any unfinished downloads.
type Downloads = Map<string, Promise<ArrayBuffer>>;
const page = window as Window & { njuOpening?: Downloads };
const requests: Downloads = page.njuOpening ?? new Map();
delete page.njuOpening;
let active = 0;
let disconnected = false;
// A district can leave the view while waiting behind a large texture.
// Keep already-started parts reusable and skip only work still in the queue.
export const superseded = Symbol("district outside view");
type Job = { run: () => boolean; priority: Priority; url: string };
const queue: Job[] = [];
let nearby: string[] = [];
function pump() {
  // Keep cached resources available offline. Only pause refinements after
  // an actual connection failure. A new explicit action can still take over.
  if (navigator.onLine) disconnected = false;
  // Leave two slots for a new scene or the terrain under a moving player.
  while (active < 10 && queue.length) {
    let next = queue.findIndex((i) => i.priority === "high");
    if (next < 0 && (active >= 8 || document.hidden || disconnected)) return;
    if (next < 0) next = queue.findIndex((i) => i.priority === "auto");
    if (next < 0 && (!canWarm() || active > 0)) return;
    const job = queue.splice(Math.max(0, next), 1)[0];
    if (job.run()) active++;
  }
  // Keep only URLs for the current neighbor. Holding off on creating the
  // request lets an explicit action claim it and lets a new view replace it.
  if (!active && nearby.length && canWarm()) {
    while (nearby.length) {
      const url = nearby.shift()!;
      if (requests.has(url)) continue;
      void part(url, "low").catch(() => {});
      break;
    }
  }
}
for (const event of ["online", "pageshow"]) window.addEventListener(event, pump);
document.addEventListener("visibilitychange", pump);
connection?.addEventListener("change", pump);
function promote(url: string, priority: Priority) {
  const job = queue.find((j) => j.url === url);
  if (job && rank[job.priority] < rank[priority]) {
    job.priority = priority;
    pump();
  }
}
export function prioritize(name: string) {
  for (const url of assets[name]) promote(url, "high");
}
function part(url: string, priority: Priority, needed?: () => boolean) {
  const pending = requests.get(url);
  if (pending) {
    if (priority !== "low") promote(url, priority);
    return pending;
  }
  const promise = new Promise<ArrayBuffer>((resolve, reject) => {
    let interrupted = false;
    const job: Job = {
      priority,
      url,
      run() {
        if (job.priority === "auto" && needed && !needed()) {
          reject(superseded);
          return false;
        }
        fetch(url, { priority: job.priority })
          .then((r) => {
            if (!r.ok) throw Error("Resource failed " + r.status + " " + url);
            return r.arrayBuffer();
          })
          .then(resolve, (error) => {
            // Leave the original promise in the cache. An online event can
            // resume this part once, subject to the same view and priority
            // checks. Never retry a server error or hold up a user action.
            if (
              job.priority === "auto" &&
              !interrupted &&
              !navigator.onLine &&
              error instanceof TypeError
            ) {
              interrupted = disconnected = true;
              queue.push(job);
            } else reject(error);
          })
          .finally(() => {
            active--;
            pump();
          });
        return true;
      },
    };
    queue.push(job);
    pump();
  });
  requests.set(url, promise);
  promise.catch(() => requests.delete(url));
  return promise;
}
// The selected spawn needs all these parts. Share requests with modelBytes
// and let the normal scene loader handle errors or retry a failed part.
export function startDownload(name: string) {
  if (!available(name)) return;
  for (const url of assets[name]) void part(url, "high").catch(() => {});
}
async function bytes(name: string, priority: Priority, needed?: () => boolean) {
  const ordered = await Promise.all(assets[name].map((url) => part(url, priority, needed)));
  return new Blob(ordered);
}
export async function modelBytes(
  name: string,
  priority: Priority = "high",
  needed?: () => boolean,
) {
  const source = await bytes(name, priority, needed);
  if (needed && !needed()) throw superseded;
  return new Response(source.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
export async function textureImage(name: string, needed: () => boolean) {
  const blob = await bytes(name, "auto", needed);
  if (!needed()) throw superseded;
  const image = new Image();
  const url = URL.createObjectURL(blob.slice(0, blob.size, "image/webp"));
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}
let chart: HTMLImageElement | undefined;
let chartJob: Promise<void> | undefined;
export function loadRadar(needed: () => boolean) {
  return (chartJob ??= textureImage("radar.webp", needed)
    .then((img) => {
      chart = img;
    })
    .catch((e) => {
      chartJob = undefined;
      throw e;
    }));
}
export function radarImage() {
  return chart;
}
export function warm(name?: string) {
  nearby = name && available(name) ? [...assets[name]] : [];
  if (nearby.length) pump();
}
