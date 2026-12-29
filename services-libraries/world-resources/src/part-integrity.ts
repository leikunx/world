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

// Count decoded bytes. Content-Length can describe a compressed response.
// A bad stream can keep sending after the declared part is already full.
export async function readPartBody(
  response: Response,
  size: number,
  signal: AbortSignal,
  invalidLength: string,
) {
  if (!size || !response.body) {
    const data = await response.arrayBuffer();
    if (!data.byteLength || (size && data.byteLength !== size)) throw Error(invalidLength);
    return data;
  }
  if (!Number.isInteger(size) || size < 1 || size >= 100_000) throw Error(invalidLength);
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
    }
    if (offset !== size) throw Error(invalidLength);
    return bytes.buffer;
  } finally {
    signal.removeEventListener("abort", stop);
    reader.releaseLock();
  }
}
