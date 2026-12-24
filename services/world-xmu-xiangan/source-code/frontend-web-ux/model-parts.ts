type Connection = EventTarget & { saveData?: boolean; effectiveType?: string; downlink?: number };
const requests = new Map<string, Promise<ArrayBuffer>>();
const pending = new Map<string, { start: () => void; speculative: boolean }>();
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
    !network?.saveData &&
    !["slow-2g", "2g", "3g"].includes(network?.effectiveType ?? "") &&
    (network?.downlink ?? 10) >= 1.5 &&
    new URLSearchParams(location.search).get("prefetch") !== "0"
  );
}

function pump() {
  while (active < 6 && pending.size) {
    const next =
      [...pending.entries()].find(([, request]) => !request.speculative) ??
      (speculative < 2 && allowPrefetch() ? pending.entries().next().value : undefined);
    if (!next) return;
    pending.delete(next[0]);
    next[1].start();
  }
}

async function readPart(url: string, background: boolean) {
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
      priority: background ? "low" : "auto",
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
    if (background || !(error instanceof TypeError) || isOffline()) throw error;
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
    const waiting = pending.get(url);
    if (!low && waiting?.speculative) {
      waiting.speculative = false;
      pump();
    }
    return existing;
  }
  const result = new Promise<ArrayBuffer>((resolve, reject) => {
    const request = {
      speculative: low,
      async start() {
        const background = request.speculative;
        active++;
        if (background) speculative++;
        try {
          resolve(await readPart(url, background));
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
  requests.set(url, result);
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
