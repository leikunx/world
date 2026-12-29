// Development URLs have no declared length. Built sources list decoded sizes in assembly order.
export type Source = string | readonly (readonly [string, number])[];

// Check the whole manifest before adding a job or changing its priority.
export function validateParts(source: Source, jobs: ReadonlyMap<string, { size: number }>) {
  const parts = typeof source === "string" ? [[source, 0] as const] : source;
  if (!parts.length) throw Error("Empty resource");
  const unique = new Set<string>();
  for (const [url, size] of parts) {
    if (
      !url ||
      unique.has(url) ||
      (typeof source !== "string" && (!Number.isInteger(size) || size < 1 || size >= 100_000))
    )
      throw Error("Invalid resource part " + url);
    const job = jobs.get(url);
    if (job && job.size !== size) throw Error("Resource length mismatch " + url);
    unique.add(url);
  }
  return parts;
}

type Network = Navigator & {
  connection?: Partial<EventTarget> & {
    saveData?: boolean;
    effectiveType?: string;
    downlink?: number;
  };
};

export function watchPartQueue(pump: () => void) {
  document.addEventListener("visibilitychange", pump);
  window.addEventListener("online", pump);
  window.addEventListener("offline", pump);
  // Network estimates can be available without the corresponding events.
  const connection = (navigator as Network).connection;
  if (typeof connection?.addEventListener === "function")
    connection.addEventListener("change", pump);
}

export function canPrefetch() {
  const network = (navigator as Network).connection;
  return (
    !document.hidden &&
    navigator.onLine !== false &&
    !network?.saveData &&
    !/^(slow-2g|2g|3g)$/.test(network?.effectiveType ?? "") &&
    (network?.downlink == null || network.downlink > 1.5) &&
    new URLSearchParams(location.search).get("prefetch") !== "0"
  );
}

type Part = {
  phase: "queued" | "loading" | "done";
  controller?: AbortController;
};

export type CachedPart = Part & {
  url: string;
  size: number;
  cache: "reload" | undefined;
  promise: Promise<ArrayBuffer>;
  resolve: (bytes: ArrayBuffer) => void;
  reject: (error: unknown) => void;
};

// Each loader owns its cache and supplies the priority state for a new job.
export class PartCache<State extends object> {
  readonly jobs = new Map<string, CachedPart & State>();
  private retry = new Set<string>();

  request(url: string, size: number, state: State) {
    const existing = this.jobs.get(url);
    if (existing) return existing;
    let resolve!: (b: ArrayBuffer) => void, reject!: (e: unknown) => void;
    const promise = new Promise<ArrayBuffer>((ok, no) => {
      resolve = ok;
      reject = no;
    });
    const job: CachedPart & State = {
      ...state,
      url,
      size,
      phase: "queued",
      cache: this.retry.has(url) ? "reload" : undefined,
      promise,
      resolve,
      reject,
    };
    this.jobs.set(url, job);
    return job;
  }

  complete(job: CachedPart & State, bytes: ArrayBuffer) {
    if (this.jobs.get(job.url) === job) this.retry.delete(job.url);
    job.phase = "done";
    job.resolve(bytes);
  }

  fail(job: CachedPart & State, error: unknown) {
    // A broken immutable response can survive a new fetch of the same URL.
    if (this.jobs.get(job.url) === job) {
      this.jobs.delete(job.url);
      this.retry.add(job.url);
    }
    job.reject(error);
  }
}

// A paused transport may ignore abort. Release its slot after this dispatch,
// and let only the owner of the current attempt update the queue.
export function startPart(job: Part, pump: () => void) {
  const controller = new AbortController();
  job.controller = controller;
  job.phase = "loading";
  function finish() {
    controller.signal.removeEventListener("abort", paused);
    if (job.controller !== controller) return;
    if (controller.signal.aborted) job.phase = "queued";
    job.controller = undefined;
    pump();
  }
  function paused() {
    queueMicrotask(finish);
  }
  controller.signal.addEventListener("abort", paused, { once: true });
  return { controller, finish };
}

// The host owns retries and cancellation. Starting a part marks it loading synchronously.
export function dispatchParts<T extends Part>(
  jobs: ReadonlyMap<string, T>,
  allowed: () => boolean,
  priority: (job: T) => "high" | "low" | "paused" | undefined,
  start: (job: T) => void,
) {
  const active = [...jobs.values()].filter((job) => job.phase === "loading");
  const permitted = allowed();
  const foreground = (job: T) => priority(job) === "high";
  const eligible = (job: T) => permitted && priority(job) === "low";
  const prefetched = active.filter(eligible);
  for (const job of active) if (!foreground(job) && !eligible(job)) job.controller?.abort();
  for (const job of prefetched.slice(2)) job.controller?.abort();

  let slots = 6 - active.length;
  const waiting = [...jobs.values()].filter((job) => job.phase === "queued");
  for (const job of waiting) {
    if (!foreground(job)) continue;
    if (slots <= 0) return;
    start(job);
    slots--;
  }
  // A selection can arrive on the same call that resumes paused downloads.
  if (!permitted || slots <= 0 || active.some(foreground) || waiting.some(foreground)) return;
  slots = Math.min(slots, 2 - prefetched.length);
  for (const job of waiting) {
    if (!eligible(job) || job.phase !== "queued" || slots <= 0) continue;
    start(job);
    slots--;
  }
}

export function joinParts(buffers: readonly ArrayBuffer[]) {
  if (buffers.length === 1) return buffers[0]!;
  const output = new Uint8Array(buffers.reduce((sum, b) => sum + b.byteLength, 0));
  let position = 0;
  for (const b of buffers) {
    output.set(new Uint8Array(b), position);
    position += b.byteLength;
  }
  return output.buffer;
}
