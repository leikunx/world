import { createHash } from "node:crypto";
import { basename, extname } from "node:path";

export const partSize = 96_000;
export const digest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("base64url");
export const hexDigest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

// The service chooses the wire representation and suffix before splitting.
// Each part is a view into that representation, including singleton files.
export function* namedParts(
  stem: string,
  suffix: string,
  bytes: Buffer,
  numbering: "always" | "multiple" = "multiple",
) {
  const indexed = numbering === "always" || bytes.length > partSize;
  for (let i = 0; i < bytes.length; i += partSize) {
    const data = bytes.subarray(i, i + partSize);
    const part = indexed ? "-" + i / partSize : "";
    yield ["assets/" + stem + part + "-" + digest(data).slice(0, 8) + suffix, data] as const;
  }
}

// Input names are validated by the service. A shared table may already
// contain other entries. Return only the URLs produced for this resource.
export function indexedParts(name: string, bytes: Buffer, parts = new Map<string, Buffer>()) {
  const ext = extname(name);
  const urls: string[] = [];
  for (const [url, data] of namedParts(basename(name, ext), ext, bytes, "always")) {
    parts.set(url, data);
    urls.push(url);
  }
  return { urls, parts };
}

export function splitAsset(bytes: Buffer, name: string) {
  if (!bytes.length) throw Error("Empty asset " + name);
  const ext = extname(name);
  const suffix = bytes.length > partSize ? ".bin" : ext;
  return Array.from(namedParts(basename(name, ext), suffix, bytes), ([url, data]) => ({
    url,
    data,
  }));
}

// Model manifests use hexadecimal hashes and also accept Uint8Array views.
export function modelParts(key: string, data: Uint8Array, suffix: ".glb" | ".bin" = ".glb") {
  const parts: { filename: string; chunk: Uint8Array }[] = [];
  const multi = data.length > partSize;
  for (let i = 0; i < data.length; i += partSize) {
    const chunk = data.subarray(i, i + partSize);
    const stem = multi ? key + "-" + parts.length : key;
    const filename =
      "assets/" + stem + "-" + hexDigest(chunk).slice(0, 8) + (multi ? ".bin" : suffix);
    parts.push({ filename, chunk });
  }
  return parts;
}
