import type { NetworkHints } from "./part-policy";

export type NetworkConnection = NetworkHints & Partial<EventTarget> & { rtt?: number };

export function networkConnection() {
  return (navigator as Navigator & { connection?: NetworkConnection }).connection;
}

// Estimates and event methods are independently optional. A temporary view
// must be able to release its callback when the user switches scenes.
export function watchNetworkChanges(
  link: NetworkConnection | undefined,
  change: () => void,
  lifetime: "page" | "view",
) {
  if (typeof link?.addEventListener !== "function") return;
  if (lifetime === "page") {
    link.addEventListener("change", change);
    return;
  }
  const remove = link.removeEventListener;
  if (typeof remove !== "function") return;
  link.addEventListener("change", change);
  return () => remove.call(link, "change", change);
}
