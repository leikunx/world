import { expandModel, type ModelEncoding, type PackedModel } from "./expand-model";
import { downloadParts, type ModelParts, type PartSchedule } from "./parts";
import { MissingTransfer, yieldForInput } from "./download";

// The district and terrain can take several frames to expand. Give each
// large decode a short-lived worker and discard its scratch space on exit.
async function decodeInWorker(model: PackedModel) {
  const worker = new Worker(new URL("./model-worker.ts", import.meta.url), { type: "module" });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<ArrayBuffer>((resolve, reject) => {
      const fail = () => reject(new Error("无法解码模型"));
      let sent = false;
      timer = setTimeout(fail, 45_000);
      worker.onmessage = ({ data }) => {
        if (data === "ready" && !sent) {
          sent = true;
          try {
            // Clone only the compressed input so a worker crash or timeout
            // can fall back locally. The worker transfers its larger output.
            worker.postMessage(model);
          } catch (error) {
            reject(error);
          }
        } else if (data instanceof ArrayBuffer && data.byteLength === model.raw) resolve(data);
        else fail();
      };
      worker.onmessageerror = fail;
      worker.onerror = (event) => {
        event.preventDefault();
        fail();
      };
    });
  } finally {
    clearTimeout(timer);
    worker.terminate();
  }
}

export async function readModel(
  parts: ModelParts,
  encoding: ModelEncoding,
  {
    background,
    offlineFallback,
    progress,
    awaitSelection,
    preload,
  }: PartSchedule & {
    background: boolean;
    offlineFallback?: boolean;
    preload?: Promise<ArrayBuffer>;
  },
) {
  const get = () =>
    downloadParts(parts, {
      priority: background ? "low" : "high",
      progress,
      awaitSelection,
      offlineFallback,
    });
  const buffer = preload
    ? await preload.catch((error) => {
        if (error instanceof MissingTransfer) throw error;
        return get();
      })
    : await get();
  const model = { buffer, raw: parts.raw, encoding };
  if (parts.raw > 2 * 1024 * 1024) {
    try {
      return await decodeInWorker(model);
    } catch (error) {
      console.warn("模型解码进程不可用", error);
    }
  }
  if (background) await yieldForInput();
  // The game never needs the full terrain codec. The worker bundles it,
  // so only a failed or unavailable worker needs this separate module.
  if (encoding !== "site") return expandModel(model);
  const { unpackSite } = await import("../campus/site-transfer").catch((cause) => {
    // Module failures can stick for the lifetime of the page. Let the
    // visitor refresh instead of fetching all the terrain parts again.
    throw new MissingTransfer("site-transfer", { cause });
  });
  return expandModel(model, unpackSite);
}
