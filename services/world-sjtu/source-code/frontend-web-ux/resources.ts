import { createResources, type Opening } from "@libraries/world-resources";

declare const SJTU_ASSETS: Record<string, string[]>;
const page = window as Window & { sjtuOpening?: Map<string, Opening> };
const initial = page.sjtuOpening;
delete page.sjtuOpening;

export const superseded = Symbol("district outside view");
export const {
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
} = createResources({
  assets: SJTU_ASSETS,
  initial,
  superseded,
  radar: "radar.webp",
  autoLimit: 6,
  whileUrgent: 2,
  warmFirstOnly: true,
  // The lazy rider owns Zstandard decoding. Other models still use gzip.
  rawModel: (name) => name.endsWith(".glb"),
});
