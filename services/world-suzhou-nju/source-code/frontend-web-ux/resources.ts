import { createResources, type Opening } from "@libraries/world-resources";

declare const NJU_ASSETS: Record<string, string[]>;
const page = window as Window & { njuOpening?: Map<string, Opening> };
const initial = page.njuOpening;
delete page.njuOpening;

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
  warm,
} = createResources({
  assets: NJU_ASSETS,
  initial,
  superseded,
  radar: "radar.webp",
  // Leave two slots for a new scene or the terrain under a moving player.
  autoLimit: 8,
});
