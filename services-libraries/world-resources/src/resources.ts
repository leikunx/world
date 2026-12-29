type Link = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number };
type Priority = "high" | "auto" | "low";
const rank = { high: 2, auto: 1, low: 0 };
type Part = Uint8Array<ArrayBuffer>[];
type Job = { run: () => boolean; priority: Priority; needed?: () => boolean; inFlight: number };
export type Opening = { response: Promise<Response | null>; controller: AbortController };

type Options = {
  assets: Record<string, string[]>;
  initial?: Map<string, Opening> | null;
  radar: string;
  superseded: symbol;
  // Stop starting automatic reads at this many total active transfers.
  autoLimit: number;
  whileUrgent?: number;
  warmFirstOnly?: boolean;
  rawModel?: (name: string) => boolean;
};

// One queue per page. Keep the HTML's early controllers with their response
// so a stalled body can be aborted even after the module graph takes over.
export function createResources({
  assets,
  initial: opening,
  radar,
  superseded,
  autoLimit,
  whileUrgent = autoLimit,
  warmFirstOnly,
  rawModel,
}: Options) {
  const initial = opening ?? new Map<string, Opening>();
  const available = (name: string) => Object.hasOwn(assets, name);
  const connection = (navigator as Navigator & { connection?: Link }).connection;
  let moving = false;
  const canWarm = () =>
    !moving &&
    new URLSearchParams(location.search).get("prefetch") !== "0" &&
    !document.hidden &&
    navigator.onLine &&
    !connection?.saveData &&
    !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "") &&
    (connection?.downlink ?? 10) >= 1.5;
  const requests = new Map<string, Promise<Part>>();
  let active = 0;
  let urgent = 0;
  let disconnected = false;
  // A player can enter a district while its preview is still downloading.
  // Keep the job addressable until the body finishes, even after dequeue.
  const jobs = new Map<string, Job>();
  const queue: Job[] = [];
  let nearby: string[] = [];
  function pump() {
    // Keep cached resources available offline. Only pause refinements after
    // an actual connection failure. A new explicit action can still take over.
    if (navigator.onLine) disconnected = false;
    // A player action can reserve more capacity for immediate input.
    // Allow a limited number of refinements even during a stalled read.
    while (active < 10 && queue.length) {
      let next = queue.findIndex((i) => i.priority === "high");
      if (
        next < 0 &&
        (active >= (urgent ? whileUrgent : autoLimit) || document.hidden || disconnected)
      )
        return;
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
      // Count active attempts now. Queued parts reserve their slot only when started.
      if (priority === "high") urgent += job.inFlight;
      job.priority = priority;
      job.needed = needed;
      pump();
    }
  }
  function prioritize(name: string) {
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
        inFlight: 0,
        run() {
          if (job.priority === "auto" && job.needed && !job.needed()) {
            reject(superseded);
            return false;
          }
          job.inFlight++;
          if (job.priority === "high") urgent++;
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
              job.inFlight--;
              if (job.priority === "high") urgent--;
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
  function startDownload(name: string) {
    if (!available(name)) return;
    for (const url of assets[name]) void part(url, "high").catch(() => {});
  }
  async function bytes(name: string, priority: Priority, needed?: () => boolean) {
    const ordered = await Promise.all(assets[name].map((url) => part(url, priority, needed)));
    return new Blob(ordered.flat());
  }
  async function modelBytes(name: string, priority: Priority = "high", needed?: () => boolean) {
    const source = await bytes(name, priority, needed);
    if (needed && !needed()) throw superseded;
    if (rawModel?.(name)) return source.arrayBuffer();
    return new Response(source.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }
  async function textureImage(name: string, needed: () => boolean) {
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
  function loadRadar(needed: () => boolean) {
    return (chartJob ??= textureImage(radar, needed)
      .then((img) => {
        chart = img;
      })
      .catch((e) => {
        chartJob = undefined;
        throw e;
      }));
  }
  function radarImage() {
    return chart;
  }
  // Resume a queued neighbor only once input and camera motion settle.
  // Existing fetches are retained for reuse if the player turns back.
  function setMoving(value: boolean) {
    if (moving === value) return;
    moving = value;
    if (!moving && nearby.length) pump();
  }
  function warm(name?: string) {
    const urls = name && available(name) ? assets[name] : [];
    nearby = warmFirstOnly ? urls.filter((url) => !requests.has(url)).slice(0, 1) : [...urls];
    if (nearby.length) pump();
  }

  return {
    available,
    canWarm,
    prioritize,
    startDownload,
    modelBytes,
    textureImage,
    loadRadar,
    radarImage,
    setMoving,
    warm,
  };
}
