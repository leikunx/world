import { detectTier, profiles, type Tier } from "./quality";

export const qualityKey = "world-xmu:graphics:v1";
export type Choice = "low" | "high";

export function gameQuality(device: Tier, choice: string | null): Tier {
  return choice === "low" ? "mobile" : choice === "high" ? "high" : device;
}

// The launcher and the renderer must select exactly the same resources.
// Leave the campus viewer and other consumers' device defaults alone.
export function selectedQuality() {
  const device = detectTier();
  try {
    return gameQuality(device, localStorage.getItem(qualityKey));
  } catch {
    return device;
  }
}

export function adjustScale(scale: number, avgMs: number, tier: Tier, phone: boolean) {
  const slow = phone ? 36 : tier === "high" ? 22 : 29;
  const fast = phone ? 29 : 17.6;
  return Math.max(
    profiles[tier].minimum,
    Math.min(1, scale + (avgMs > slow ? -0.12 : avgMs < fast ? 0.06 : 0)),
  );
}
