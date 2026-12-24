declare const SJTU_ASSETS: Record<string, string[]>;
const assets = SJTU_ASSETS;
export const available = (name: string) => Object.hasOwn(assets, name);
type Link = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number };
const connection = (navigator as Navigator & { connection?: Link }).connection;
let moving = false;
export const canWarm = () =>
  !moving &&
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
// The HTML starts critical downloads before the module graph. Adopt each
// response once, including the controller so a stalled body can be stopped.
type Opening = { response: Promise<Response | null>; controller: AbortController };
const page = window as Window & { sjtuOpening?: Map<string, Opening> };
const initial = page.sjtuOpening ?? new Map<string, Opening>();
delete page.sjtuOpening;
type Part = Uint8Array<ArrayBuffer>[];
const requests = new Map<string, Promise<Part>>();
let active = 0;
let urgent = 0;
let disconnected = false;
// A district can leave the view while waiting behind a large texture.
// Keep already-started parts reusable and skip only work still in the queue.
export const superseded = Symbol("district outside view");
type Job = { run: () => boolean; priority: Priority; needed?: () => boolean };
// A player can enter a district while its preview is still downloading.
// Keep the job addressable until the body finishes, even after dequeue.
const jobs = new Map<string, Job>();
const queue: Job[] = [];
let nearby: string[] = [];
function pump() {
  // Keep cached resources available offline. Only pause refinements after
  // an actual connection failure. A new explicit action can still take over.
  if (navigator.onLine) disconnected = false;
  // While the selected suit or destination is in flight, keep HTTP slots
  // free for immediate input (such as mounting a bike or entering a car).
  // One stalled part on its own must not block scene refinements.
  while (active < 10 && queue.length) {
    let next = queue.findIndex((i) => i.priority === "high");
    if (next < 0 && (active >= (urgent ? 2 : 6) || document.hidden || disconnected)) return;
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
function promote(url: string, priority: Priority, needed?: () => boolean) {
  const job = jobs.get(url);
  if (job && rank[job.priority] < rank[priority]) {
    job.priority = priority;
    job.needed = needed;
    pump();
  }
}
export function prioritize(name: string) {
  for (const url of assets[name]) promote(url, "high");
}
// Apply the deadline to inactivity, not to total transfer time. A slow body
// can keep making progress indefinitely. A stalled part must release its slot.
async function download(url: string, priority: Priority, retry: boolean) {
  const opening = initial.get(url);
  initial.delete(url);
  const controller = opening?.controller ?? new AbortController();
  const { signal } = controller;
  let timer = 0;
  const progress = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => controller.abort(), 30_000);
  };
  progress();
  try {
    const response = await (opening?.response ??
      fetch(url, { priority, signal, cache: retry ? "reload" : undefined }));
    if (!response) throw new TypeError("Opening request interrupted");
    if (!response.ok) throw Error("Resource failed " + response.status + " " + url);
    if (!response.body) throw new TypeError("Missing resource body");
    const expected = response.headers.get("Content-Encoding")
      ? 0
      : Number(response.headers.get("Content-Length"));
    if (!Number.isInteger(expected) || expected < 0 || expected >= 100_000)
      throw Error("Invalid resource length " + url);
    const chunks: Part = [];
    const reader = response.body.getReader();
    let offset = 0;
    try {
      progress();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value.byteLength) continue;
        offset += value.byteLength;
        if (offset >= 100_000 || (expected && offset > expected))
          throw Error("Oversized resource " + url);
        chunks.push(value);
        progress();
      }
    } finally {
      reader.releaseLock();
    }
    if (!offset || (expected && offset !== expected)) throw new TypeError("Incomplete resource");
    return chunks;
  } catch (error) {
    if (signal.aborted) throw new TypeError("Resource stalled " + url);
    controller.abort();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
function part(url: string, priority: Priority, needed?: () => boolean) {
  const pending = requests.get(url);
  if (pending) {
    if (priority !== "low") promote(url, priority, needed);
    return pending;
  }
  const promise = new Promise<Part>((resolve, reject) => {
    let interrupted = false;
    const job: Job = {
      priority,
      needed,
      run() {
        if (job.priority === "auto" && job.needed && !job.needed()) {
          reject(superseded);
          return false;
        }
        const critical = job.priority === "high";
        if (critical) urgent++;
        download(url, job.priority, interrupted)
          .then(resolve, (error) => {
            // Only the failed part gets another attempt, shared by all users.
            // A real HTTP error, speculative fetch or second failure is final.
            if (interrupted || job.priority === "low" || !(error instanceof TypeError)) {
              reject(error);
              return;
            }
            interrupted = true;
            if (job.priority === "high" && navigator.onLine) {
              queue.push(job);
            } else if (job.priority === "auto") {
              // A single response can break while the link stays online.
              // Requeue so visibility, current view and priority still apply.
              if (!navigator.onLine) disconnected = true;
              queue.push(job);
            } else if (
              job.priority === "high" &&
              !document.body?.dataset.ready &&
              !navigator.onLine
            ) {
              // Don't occupy a slot while offline. Other parts may be cached.
              window.addEventListener(
                "online",
                () => {
                  queue.push(job);
                  pump();
                },
                { once: true },
              );
            } else reject(error);
          })
          .finally(() => {
            if (critical) urgent--;
            active--;
            pump();
          });
        return true;
      },
    };
    jobs.set(url, job);
    queue.push(job);
    pump();
  });
  requests.set(url, promise);
  promise.then(
    () => jobs.delete(url),
    () => {
      jobs.delete(url);
      requests.delete(url);
    },
  );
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
  return new Blob(ordered.flat());
}
export async function modelBytes(
  name: string,
  priority: Priority = "high",
  needed?: () => boolean,
) {
  const source = await bytes(name, priority, needed);
  if (needed && !needed()) throw superseded;
  // The optional rider module owns the Zstandard decoder. Keep it out of
  // the campus map, first-person walk and initial engine download.
  if (name.endsWith(".glb")) return source.arrayBuffer();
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
// Resume a queued neighbor only once input and camera motion settle.
// Existing fetches are retained for reuse if the player turns back.
export function setMoving(value: boolean) {
  if (moving === value) return;
  moving = value;
  if (!moving && nearby.length) pump();
}
export function warm(name?: string) {
  nearby =
    name && available(name) ? assets[name].filter((url) => !requests.has(url)).slice(0, 1) : [];
  if (nearby.length) pump();
}
