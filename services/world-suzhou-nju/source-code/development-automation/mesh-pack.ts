import { meshMagic, meshStream, heights } from "../frontend-web-ux/mesh-stream";

function writeDelta(bytes: Uint8Array, cursor: number, delta: number) {
  let bits = ((delta << 1) ^ (delta >> 31)) >>> 0;
  while (bits >= 128) {
    bytes[cursor++] = (bits & 127) | 128;
    bits >>>= 7;
  }
  bytes[cursor++] = bits;
  return cursor;
}

export const meshFile = (name: string) =>
  /^(silhouette|campus|(?:ground|block|detail)-[0-7]{2})\.bin$/.test(name);

// NJU1 uses four byte lanes for each stream of signed 32-bit deltas.
// Preserve all source values, triangle order and swatches. Only the local
// build deals with this layout, including the 17 meshes in campus.bin.
function sourceMesh(bytes: Uint8Array, offset: number) {
  const header = new DataView(bytes.buffer, bytes.byteOffset + offset, 16);
  const count = header.getUint32(4, true);
  const length = header.getUint32(8, true);
  const end = offset + 16 + 4 * (count * 4 + length);
  if (
    header.getUint32(0, true) !== 0x31554a4e ||
    header.getUint32(12, true) ||
    !count ||
    !length ||
    length % 3 ||
    end > bytes.length
  )
    throw Error("Invalid source mesh");
  function eachDelta(visit: (delta: number) => void) {
    let start = offset + 16;
    for (const n of [count, count, count, count, length]) {
      for (let j = start; j < start + n; j++)
        visit(bytes[j] | (bytes[j + n] << 8) | (bytes[j + 2 * n] << 16) | (bytes[j + 3 * n] << 24));
      start += 4 * n;
    }
  }
  return { count, length, end, eachDelta };
}

export function packMeshes(source: Uint8Array) {
  // Each 4-byte source value uses at most five bytes in the transport.
  const bytes = new Uint8Array((source.byteLength / 4) * 5);
  const out = new DataView(bytes.buffer);
  let cursor = 0;
  for (let i = 0; i < source.byteLength; ) {
    const mesh = sourceMesh(source, i);
    const start = cursor;
    out.setUint32(start, meshMagic, true);
    out.setUint32(start + 4, mesh.count, true);
    out.setUint32(start + 8, mesh.length, true);
    cursor += 16;
    mesh.eachDelta((d) => {
      cursor = writeDelta(bytes, cursor, d);
    });
    out.setUint32(start + 12, cursor - start, true);
    i = mesh.end;
  }
  return bytes.subarray(0, cursor);
}

export function verifyMeshes(source: Uint8Array, transport: Uint8Array) {
  let offset = 0;
  for (let i = 0; i < source.length; ) {
    const original = sourceMesh(source, i);
    const unpacked = meshStream(transport, offset);
    if (unpacked.count !== original.count || unpacked.length !== original.length)
      throw Error("NJU mesh dimensions changed");
    original.eachDelta((delta) => {
      if (unpacked.delta() !== delta) throw Error("NJU mesh value changed");
    });
    offset = unpacked.finish();
    i = original.end;
  }
  if (!offset || offset !== transport.byteLength) throw Error("NJU mesh stream count changed");
}

export const heightFile = (name: string) => /^(land|walk-[0-3]{2})\.bin$/.test(name);

// The overview contains absolute heights with a size header. The precise
// tiles already store horizontal differences, with no size header.
function sourceHeight(name: string, source: Uint8Array) {
  const overview = name === "land.bin";
  const width = overview ? 384 : 768,
    height = overview ? 336 : 672;
  const skip = overview ? 8 : 0;
  if (source.length !== skip + width * height * 2) throw Error("Unexpected height field size");
  const header = new DataView(source.buffer, source.byteOffset);
  if (overview && (header.getUint32(0, true) !== width || header.getUint32(4, true) !== height))
    throw Error("Unexpected overview size");
  return {
    overview,
    width,
    height,
    cells: new Int16Array(source.buffer, source.byteOffset + skip, width * height),
  };
}

export function packHeights(name: string, source: Uint8Array) {
  const { overview, width, cells } = sourceHeight(name, source);
  const bytes = new Uint8Array(cells.length * 3);
  let cursor = 0;
  for (let i = 0; i < cells.length; i++) {
    const previous = overview && i % width ? cells[i - 1] : 0;
    cursor = writeDelta(bytes, cursor, cells[i] - previous);
  }
  return bytes.subarray(0, cursor);
}

export function verifyHeights(name: string, source: Uint8Array, transport: Uint8Array) {
  const { overview, width, height, cells } = sourceHeight(name, source);
  const decoded = heights(transport, width, height);
  for (let i = 0; i < cells.length; i++) {
    const value = !overview && i % width ? decoded[i] - decoded[i - 1] : decoded[i];
    if (value !== cells[i]) throw Error("Height field changed at " + name + " " + i);
  }
}
