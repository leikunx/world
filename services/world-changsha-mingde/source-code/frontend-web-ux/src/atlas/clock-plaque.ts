import { edition, editionQuery } from "../edition";

export const clockPlaquePlace = "clock-plaque";
export const clockPlaqueHref = "/?place=" + clockPlaquePlace + "&view=first";
// The “看现状” links in dated comparisons deliberately open the current campus.
export const clockPlaqueWalkHref = clockPlaqueHref + (edition ? "" : editionQuery);

export function isClockPlaqueSearch(query: string | null) {
  const term = query?.trim();
  return term === "明德树人" || term === "明德樹人";
}

export function clockPlaqueLabel(edition: string) {
  return edition ? "看现状 · 乐诚堂钟楼四牌" : "看乐诚堂钟楼四牌";
}
