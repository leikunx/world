// Only for manifests using splitAsset's base64url convention. A development
// URL can look like a built part but has no declared byte length.
const digestName = /^\/assets\/[\w-]+-([\w-]{8})\.(?:glb|bin|webp)$/;

export function expectedPartDigest(url: string, size: number) {
  return size ? digestName.exec(url)?.[1] : undefined;
}

export async function verifyPartDigest(data: ArrayBuffer, expected: string, message: string) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return; // Non-secure LAN previews still check length and decoding.
  const digest = await subtle.digest("SHA-256", data);
  const prefix = btoa(String.fromCharCode(...new Uint8Array(digest, 0, 6)))
    .replaceAll("+", "-")
    .replaceAll("/", "_");
  if (prefix !== expected) throw Error(message);
}

// A discarded response can still occupy a connection. Do not wait for transport cleanup.
function discardBody(response: Response) {
  void response.body?.cancel().catch(() => {});
}

// Count decoded bytes. Content-Length can describe a compressed response.
// A bad stream can keep sending after the declared part is already full.
export async function readPartBody(
  response: Response,
  size: number,
  signal: AbortSignal,
  invalidLength: string,
  progress?: () => void,
) {
  if (!size || !response.body) {
    const data = await response.arrayBuffer();
    if (!data.byteLength || (size && data.byteLength !== size)) throw Error(invalidLength);
    return data;
  }
  if (!Number.isInteger(size) || size < 1 || size >= 100_000) {
    discardBody(response);
    throw Error(invalidLength);
  }
  const bytes = new Uint8Array(size);
  const reader = response.body.getReader();
  // Never wait for a stalled source to acknowledge cancellation.
  const stop = () => void reader.cancel().catch(() => {});
  signal.addEventListener("abort", stop, { once: true });
  try {
    if (signal.aborted) stop();
    let offset = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (signal.aborted) throw signal.reason ?? new DOMException("Cancelled", "AbortError");
      if (done) break;
      if (offset + value.byteLength > size) {
        stop();
        throw Error(invalidLength);
      }
      bytes.set(value, offset);
      offset += value.byteLength;
      if (value.byteLength) progress?.();
    }
    if (offset !== size) throw Error(invalidLength);
    return bytes.buffer;
  } finally {
    signal.removeEventListener("abort", stop);
    reader.releaseLock();
  }
}

/** Bound inactivity for a built part, including time spent waiting for headers.
 * Keep the queue's pause signal separate so a timeout remains a failed attempt.
 */
export async function downloadPart(
  request: (signal: AbortSignal) => Promise<Response>,
  size: number,
  signal: AbortSignal,
  errors: { status: (code: number) => string; length: string; stalled: string },
) {
  async function read(active: AbortSignal, progress?: () => void) {
    const response = await request(active);
    if (active.aborted || !response.ok) {
      // A transport can ignore abort and eventually deliver a live body.
      const reason = active.aborted ? active.reason : Error(errors.status(response.status));
      discardBody(response);
      throw reason;
    }
    progress?.();
    return readPartBody(response, size, active, errors.length, progress);
  }

  signal.throwIfAborted();
  if (!size) return read(signal);
  const transfer = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let reject!: (error: unknown) => void;
  const stopped = new Promise<never>((_, fail) => {
    reject = fail;
  });
  function stop(reason: unknown) {
    reject(reason);
    transfer.abort(reason);
  }
  const pause = () => stop(signal.reason);
  const expire = () => stop(Error(errors.stalled));
  function progress() {
    clearTimeout(timer);
    timer = setTimeout(expire, 30_000);
  }

  signal.addEventListener("abort", pause, { once: true });
  progress();
  try {
    return await Promise.race([read(transfer.signal, progress), stopped]);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", pause);
  }
}
