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
