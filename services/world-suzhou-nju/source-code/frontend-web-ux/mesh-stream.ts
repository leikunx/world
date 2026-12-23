// The transport keeps the source mesh boundaries. Each signed delta is
// ZigZag encoded and stored as unsigned LEB128, usually in a single byte.
export const meshMagic = 0x32554a4e; // NJU2

export function meshStream(bytes: Uint8Array, offset: number) {
  const header = new DataView(bytes.buffer, bytes.byteOffset + offset, 16);
  const count = header.getUint32(4, true);
  const length = header.getUint32(8, true);
  const end = offset + header.getUint32(12, true);
  const cursor = offset + 16;
  if (
    header.getUint32(0, true) !== meshMagic ||
    !count ||
    !length ||
    length % 3 ||
    end > bytes.length ||
    end < cursor + 4 * count + length
  )
    throw Error("Invalid NJU mesh");

  return { count, length, ...readDeltas(bytes, cursor, end) };
}

function readDeltas(bytes: Uint8Array, cursor: number, end: number) {
  function delta() {
    let bits = 0;
    for (let shift = 0; shift <= 28; shift += 7) {
      if (cursor >= end) throw Error("Truncated NJU delta");
      const b = bytes[cursor++];
      if (shift === 28 && b > 15) throw Error("Oversized NJU delta");
      bits |= (b & 127) << shift;
      if (b < 128) return (bits >>> 1) ^ -(bits & 1);
    }
    throw Error("Invalid NJU delta");
  }
  function finish() {
    if (cursor !== end) throw Error("Trailing NJU data");
    return end;
  }
  return { delta, finish };
}

// Each row starts at an absolute height and is followed by its horizontal differences.
// Most deltas fit in a single byte. The largest possible delta is ±65535.
export function heights(bytes: Uint8Array, width: number, height: number) {
  const size = width * height;
  if (bytes.length < size || bytes.length > size * 3) throw Error("Invalid NJU height field");
  const levels = new Int16Array(size);
  let k = 0;
  for (let row = 0; row < size; row += width) {
    let y = 0;
    for (let j = row; j < row + width; j++) {
      let n = bytes[k++];
      if (n & 128) {
        n = (n & 127) | (bytes[k++] << 7);
        if (n & 16384) {
          const last = bytes[k++];
          if (last > 7) throw Error("Invalid NJU height delta");
          n = (n & 16383) | (last << 14);
        }
      }
      y += (n >>> 1) ^ -(n & 1);
      if (y < -32768 || y > 32767) throw Error("Invalid NJU height");
      levels[j] = y;
    }
  }
  // Count once after the loop to catch truncated rows as well as extra bytes.
  if (k !== bytes.length) throw Error("Invalid NJU height length");
  return levels;
}
