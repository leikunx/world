import { download } from "./model-parts";
import type { ModelFile } from "./landmark-models";
declare const XA_ASSETS: Record<string, string[]>;
// The manifest is injected only in the browser build. CPU-only geometry
// tests can construct a campus without any network access.
export function assetPaths() {
  return XA_ASSETS;
}
export function imagePath(name: string) {
  return assetPaths()[name][0];
}

const pending = new Map<ModelFile, Promise<ArrayBuffer>>();
export function modelBytes(name: ModelFile) {
  let request = pending.get(name);
  if (!request) {
    request = download(assetPaths()[name], name !== "bench.glb").finally(() =>
      pending.delete(name),
    );
    pending.set(name, request);
  }
  return request;
}
