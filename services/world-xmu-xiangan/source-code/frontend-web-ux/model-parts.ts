import {
  canPrefetchOn,
  promotePart,
  retryableInterruption,
  type NetworkHints,
  type PartDemand,
} from "@libraries/world-resources/part-policy";

type Connection = EventTarget & NetworkHints;
const requests = new Map<string, { demand: PartDemand; result: Promise<ArrayBuffer> }>();
const pending = new Map<string, { start: () => void; demand: PartDemand }>();
let active = 0;
let speculative = 0;
let watching = false;

function connection() {
  return (navigator as Navigator & { connection?: Connection }).connection;
}

function isOffline() {
  return navigator.onLine === false;
}

export function allowPrefetch() {
  const network = connection();
  return (
    !document.hidden &&
    !isOffline() &&
    canPrefetchOn(network) &&
    new URLSearchParams(location.search).get("prefetch") !== "0"
  );
}

function pump() {
  while (active < 6 && pending.size) {
    const next =
      [...pending.entries()].find(([, request]) => request.demand.priority !== "low") ??
      (speculative < 2 && allowPrefetch() ? pending.entries().next().value : undefined);
    if (!next) return;
    pending.delete(next[0]);
    next[1].start();
  }
}

async function readPart(url: string, demand: PartDemand) {
  const read = async () => {
    // Unqualified HTML preloads use no-cors and include. Matching both
    // avoids a second base-mesh fetch in WebKit and Chromium. Only generated
    // local mesh paths use this policy, and they must never redirect.
    const baseMesh = /^\/assets\/campus-[\w-]+\.bin$/.test(url);
    const response = await fetch(url, {
      mode: baseMesh ? "no-cors" : "cors",
      credentials: baseMesh ? "include" : "same-origin",
      redirect: baseMesh ? "error" : "follow",
      cache: "force-cache",
      priority: demand.priority,
    });
    if (!response.ok) throw Error(url + " (HTTP " + response.status + ")");
    return response.arrayBuffer();
  };
  try {
    return await read();
  } catch (error) {
    // WebKit can interrupt a request on a navigation or a transient network
    // change. Give a still-visible, explicit request one retry. Do not retry
    // HTTP errors, corrupt files, prefetches or offline requests.
    if (!retryableInterruption(demand, error) || isOffline()) throw error;
    await new Promise<void>((resolve) => setTimeout(resolve, 450));
    if (document.hidden || isOffline()) throw error;
    return read();
  }
}

// Only keep promises while a piece is in flight. The immutable HTTP cache
// handles completed pieces without retaining a second copy of the whole campus.
function piece(url: string, low: boolean) {
  const existing = requests.get(url);
  if (existing) {
    if (!low && promotePart(existing.demand, "auto") && pending.has(url)) pump();
    return existing.result;
  }
  const demand: PartDemand = { priority: low ? "low" : "auto" };
  const result = new Promise<ArrayBuffer>((resolve, reject) => {
    const request = {
      demand,
      async start() {
        // Promotions affect retries. The original transfer still occupies its slot.
        const background = demand.priority === "low";
        active++;
        if (background) speculative++;
        try {
          resolve(await readPart(url, demand));
        } catch (error) {
          reject(error);
        } finally {
          requests.delete(url);
          active--;
          if (background) speculative--;
          pump();
        }
      },
    };
    pending.set(url, request);
  });
  requests.set(url, { demand, result });
  pump();
  return result;
}

export function prefetch(urls: string[], relevant: () => boolean = () => true) {
  if (new URLSearchParams(location.search).get("prefetch") === "0") return;
  if (!watching) {
    watching = true;
    document.addEventListener("visibilitychange", pump);
    window.addEventListener("online", pump);
    connection()?.addEventListener?.("change", pump);
  }
  const start = () =>
    relevant() &&
    urls.forEach((url) => {
      void piece(url, true).catch(() => {});
    });
  if (window.requestIdleCallback) window.requestIdleCallback(start);
  else window.setTimeout(start, 120);
}

export async function download(urls: string[], compressed = true) {
  const parts = await Promise.all(urls.map((url) => piece(url, false)));
  if (!compressed) return parts[0];
  const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream).arrayBuffer();
}
