import {
  canPrefetch,
  dispatchParts,
  joinParts,
  type Source,
} from "@libraries/city-runtime/resource-parts";

export { canPrefetch, type Source };

type Network = Navigator & { connection?: EventTarget };
type Job = {
  url: string;
  size: number;
  background: boolean;
  phase: "queued" | "loading" | "done";
  controller?: AbortController;
  promise: Promise<ArrayBuffer>;
  resolve: (bytes: ArrayBuffer) => void;
  reject: (error: unknown) => void;
};

export class Resources {
  private jobs = new Map<string, Job>();
  private listening = false;
  constructor(
    private allowed = canPrefetch,
    private get: (url: string, options: RequestInit) => Promise<Response> = (url, options) =>
      fetch(url, options),
  ) {}
  private request(url: string, size: number, background: boolean) {
    let job = this.jobs.get(url);
    if (job && size !== job.size) throw Error("Resource length mismatch " + url);
    if (!job) {
      let resolve!: (b: ArrayBuffer) => void, reject!: (e: unknown) => void;
      const promise = new Promise<ArrayBuffer>((ok, no) => {
        resolve = ok;
        reject = no;
      });
      job = { url, size, background, phase: "queued", promise, resolve, reject };
      this.jobs.set(url, job);
    }
    if (!background) job.background = false;
    return job.promise;
  }
  private async run(job: Job) {
    job.phase = "loading";
    const controller = new AbortController();
    job.controller = controller;
    try {
      const res = await this.get(job.url, {
        signal: controller.signal,
        priority: job.background ? "low" : "high",
      } as RequestInit);
      if (!res.ok) throw Error("资源载入失败 " + res.status + " " + job.url);
      const bytes = await res.arrayBuffer();
      if (!bytes.byteLength || (job.size !== 0 && bytes.byteLength !== job.size))
        throw Error("资源不完整 " + job.url);
      job.phase = "done";
      job.resolve(bytes);
    } catch (e) {
      if (controller.signal.aborted) job.phase = "queued";
      else {
        this.jobs.delete(job.url);
        job.reject(e);
      }
    } finally {
      job.controller = undefined;
      this.pump();
    }
  }
  readonly pump = () => {
    dispatchParts(
      this.jobs,
      () => this.allowed(),
      (job) => (job.background ? "low" : "high"),
      (job) => void this.run(job),
    );
  };
  async read(source: Source, background = false): Promise<ArrayBuffer> {
    if (!this.listening && typeof window !== "undefined") {
      this.listening = true;
      document.addEventListener("visibilitychange", this.pump);
      window.addEventListener("online", this.pump);
      window.addEventListener("offline", this.pump);
      (navigator as Network).connection?.addEventListener("change", this.pump);
    }
    const parts = typeof source === "string" ? [[source, 0] as const] : source;
    if (!parts.length) throw Error("Empty resource");
    const tasks = parts.map(([url, size]) => this.request(url, size, background));
    this.pump();
    const buffers = await Promise.all(tasks);
    return joinParts(buffers);
  }
}
export const resources = new Resources();
export async function readImage(asset: Source, background = false) {
  const bytes = await resources.read(asset, background);
  const data = new Blob([bytes], { type: "image/webp" });
  // Pre-orient upgrades while decoding. The WebGL upload of a large HTML
  // image would otherwise have to flip the entire panorama on a draw frame.
  if (background && typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(data, {
        imageOrientation: "flipY",
        premultiplyAlpha: "none",
        colorSpaceConversion: "none",
      });
    } catch {
      // Some WebKit versions reject these bitmap conversion options.
    }
  }
  const blob = URL.createObjectURL(data);
  const image = new Image();
  try {
    image.src = blob;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(blob);
  }
}
