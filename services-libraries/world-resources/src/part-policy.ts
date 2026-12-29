export type Priority = "high" | "auto" | "low";
export type PartDemand = { priority: Priority; needed?: () => boolean };
const rank = { high: 2, auto: 1, low: 0 };

// Retain the same demand while queued and in flight. The original fetch
// keeps its priority, but a retry should honor the most recent promotion.
export function promotePart(part: PartDemand, priority: Priority, needed?: () => boolean) {
  if (rank[priority] <= rank[part.priority]) return false;
  part.priority = priority;
  part.needed = needed;
  return true;
}

export function retryableInterruption(part: PartDemand, error: unknown) {
  return part.priority !== "low" && error instanceof TypeError;
}

export type NetworkHints = { saveData?: boolean; effectiveType?: string; downlink?: number };

export function canPrefetchOn(link?: NetworkHints) {
  return (
    !link?.saveData &&
    !["slow-2g", "2g", "3g"].includes(link?.effectiveType ?? "") &&
    (link?.downlink ?? 10) >= 1.5
  );
}
