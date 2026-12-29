import {
  canPrefetch,
  dispatchParts,
  joinParts,
  PartCache,
  startPart,
  validateParts,
  type CachedPart,
  type Source,
} from "./resource-parts";

export { canPrefetch, type Source };

type Network = Navigator & { connection?: Partial<EventTarget> };
type Priority = "high" | "low" | "paused";
type Demand = {
  // A map choice temporarily promotes a chunk without taking ownership
  // away from the walker, a second visit or an existing background read.
  priority?: Priority;
  visits: number;
};
type Job = CachedPart & Demand;
const priorityOf = (job: Job) => (job.visits ? "high" : job.priority);
const urlsOf = (source: Source) =>
  typeof source === "string" ? [source] : source.map(([url]) => url);

export class Resources {
  private cache = new PartCache<Demand>();
  private nearby?: Set<string>;
  private listening = false;
  constructor(
    private allowed = canPrefetch,
    private get: (url: string, options: RequestInit) => Promise<Response> = (url, options) =>
      fetch(url, options),
    private idleMs = 30_000,
  ) {}
  private request(url: string, size: number, background: boolean, visit: boolean) {
    const job = this.cache.request(url, size, { visits: 0 });
    if (visit) job.visits++;
    else if (!background) job.priority = "high";
    else job.priority ??= "low";
    return job;
  }
  private async run(job: Job) {
    const { controller, finish } = startPart(job, this.pump);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    const stop = () => {
      clearTimeout(timer);
      void reader?.cancel().catch(() => {});
    };
    // Pause retains the job. An idle transfer instead releases its slot
    // and rejects every reader, even if the transport ignores abort.
    const expire = () => {
      controller.abort();
      this.cache.fail(job, Error("资源载入超时 " + job.url));
      this.pump();
    };
    const progress = () => {
      clearTimeout(timer);
      timer = setTimeout(expire, this.idleMs);
    };
    controller.signal.addEventListener("abort", stop, { once: true });
    progress();
    try {
      const res = await this.get(job.url, {
        signal: controller.signal,
        cache: job.cache,
        priority: priorityOf(job),
      } as RequestInit);
      controller.signal.throwIfAborted();
      if (!res.ok) throw Error("资源载入失败 " + res.status + " " + job.url);
      if (!res.body) throw Error("资源不完整 " + job.url);
      reader = res.body.getReader();
      progress();
      // Count decoded bytes, including compressed HTTP responses. Keep
      // partial data local to this attempt and bound it by the manifest.
      const body = new Uint8Array(job.size || 99_999);
      let offset = 0;
      for (;;) {
        const { value, done } = await reader.read();
        controller.signal.throwIfAborted();
        if (done) break;
        if (!value.byteLength) continue;
        if (offset + value.byteLength > body.length) throw Error("资源不完整 " + job.url);
        body.set(value, offset);
        offset += value.byteLength;
        progress();
      }
      clearTimeout(timer);
      if (!offset || (job.size && offset !== job.size)) throw Error("资源不完整 " + job.url);
      const bytes = job.size ? body.buffer : body.slice(0, offset).buffer;
      // A truncated or stale immutable response must never poison subsequent
      // visits. Match the source digest used in assets.ts on secure origins.
      const hash = /-([a-f0-9]{8})\.(?:bin|glb)$/.exec(job.url)?.[1];
      if (hash && globalThis.crypto?.subtle) {
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        if (new DataView(digest).getUint32(0) !== Number.parseInt(hash, 16))
          throw Error("资源校验失败 " + job.url);
      }
      controller.signal.throwIfAborted();
      this.cache.complete(job, bytes);
    } catch (e) {
      if (!controller.signal.aborted) {
        stop();
        this.cache.fail(job, e);
      }
    } finally {
      clearTimeout(timer);
      controller.signal.removeEventListener("abort", stop);
      reader?.releaseLock();
      finish();
    }
  }
  // Limit speculative requests, including ones queued by a module import
  // that finished after travel. Foreground reads always bypass this filter.
  prefetchOnly(sources: Source[]) {
    const next = new Set(sources.flatMap(urlsOf));
    if (this.nearby?.size === next.size && [...next].every((url) => this.nearby!.has(url))) return;
    this.nearby = next;
    this.pump();
  }
  // Update the whole group before dispatching any work. Even if one part
  // failed, its in-flight siblings still belong to the same destination.
  prioritize(sources: Source[], priority: Priority) {
    let changed = false;
    for (const source of sources) {
      for (const url of urlsOf(source)) {
        const job = this.cache.jobs.get(url);
        if (!job || job.phase === "done" || job.priority === priority) continue;
        job.priority = priority;
        changed = true;
      }
    }
    if (changed) this.pump();
  }
  readonly pump = () => {
    dispatchParts(
      this.cache.jobs,
      () => this.allowed(),
      (job) => {
        const level = priorityOf(job);
        return level === "low" && this.nearby && !this.nearby.has(job.url) ? "paused" : level;
      },
      (job) => void this.run(job),
    );
  };
  private async visit(jobs: Job[], ready: Promise<ArrayBuffer[]>, signal: AbortSignal) {
    let cancel!: () => void;
    const stopped = new Promise<never>((_, reject) => {
      cancel = () => reject(signal.reason);
      signal.addEventListener("abort", cancel, { once: true });
    });
    try {
      this.pump();
      return await Promise.race([ready, stopped]);
    } finally {
      signal.removeEventListener("abort", cancel);
      for (const job of jobs) {
        job.visits--;
        if (
          job.visits ||
          job.priority ||
          job.phase === "done" ||
          this.cache.jobs.get(job.url) !== job
        )
          continue;
        this.cache.jobs.delete(job.url);
        job.controller?.abort();
      }
      this.pump();
    }
  }
  async read(source: Source, background = false, signal?: AbortSignal): Promise<ArrayBuffer> {
    signal?.throwIfAborted();
    if (!this.listening && typeof window !== "undefined") {
      this.listening = true;
      document.addEventListener("visibilitychange", this.pump);
      window.addEventListener("online", this.pump);
      window.addEventListener("offline", this.pump);
      (navigator as Network).connection?.addEventListener?.("change", this.pump);
    }
    const parts = validateParts(source, this.cache.jobs);
    const jobs = parts.map(([url, size]) => this.request(url, size, background, !!signal));
    const ready = Promise.all(jobs.map((job) => job.promise));
    if (!signal) this.pump();
    const buffers = await (signal ? this.visit(jobs, ready, signal) : ready);
    signal?.throwIfAborted();
    return joinParts(buffers);
  }
}
export const resources = new Resources();
