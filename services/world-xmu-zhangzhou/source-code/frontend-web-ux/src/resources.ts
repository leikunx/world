import {
  canPrefetch,
  dispatchParts,
  joinParts,
  PartCache,
  startPart,
  validateParts,
  watchPartQueue,
  type CachedPart,
  type Source,
} from "@libraries/city-runtime/resource-parts";
import { expectedPartDigest, verifyPartDigest } from "@libraries/world-resources/part-integrity";

export { canPrefetch, type Source };

type Demand = {
  background: boolean;
};
type Job = CachedPart & Demand;

export class Resources {
  private cache = new PartCache<Demand>();
  private listening = false;
  constructor(
    private allowed = canPrefetch,
    private get: (url: string, options: RequestInit) => Promise<Response> = (url, options) =>
      fetch(url, options),
  ) {}
  private request(url: string, size: number, background: boolean) {
    const job = this.cache.request(url, size, { background });
    if (!background) job.background = false;
    return job.promise;
  }
  private async run(job: Job) {
    const { controller, finish } = startPart(job, this.pump);
    try {
      const res = await this.get(job.url, {
        signal: controller.signal,
        cache: job.cache,
        priority: job.background ? "low" : "high",
      } as RequestInit);
      controller.signal.throwIfAborted();
      if (!res.ok) throw Error("资源载入失败 " + res.status + " " + job.url);
      const bytes = await res.arrayBuffer();
      controller.signal.throwIfAborted();
      if (!bytes.byteLength || (job.size !== 0 && bytes.byteLength !== job.size))
        throw Error("资源不完整 " + job.url);
      const digest = expectedPartDigest(job.url, job.size);
      if (digest) {
        await verifyPartDigest(bytes, digest, "资源校验失败 " + job.url);
        controller.signal.throwIfAborted();
      }
      this.cache.complete(job, bytes);
    } catch (e) {
      if (!controller.signal.aborted) {
        this.cache.fail(job, e);
      }
    } finally {
      finish();
    }
  }
  readonly pump = () => {
    dispatchParts(
      this.cache.jobs,
      () => this.allowed(),
      (job) => (job.background ? "low" : "high"),
      (job) => void this.run(job),
    );
  };
  async read(source: Source, background = false): Promise<ArrayBuffer> {
    const parts = validateParts(source, this.cache.jobs);
    if (!this.listening && typeof window !== "undefined") {
      watchPartQueue(this.pump);
      this.listening = true;
    }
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
