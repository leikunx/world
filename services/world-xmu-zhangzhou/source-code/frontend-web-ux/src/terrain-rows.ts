// WZZ3 is only the transport representation of the ground survey. The
// authoring data, canopy, elevation and finishes keep their own formats.
export const rowsTag = 0x335a5a57;
export const deltaCodes = 30;
export const literal = 240;
export const copyRows = 254;

export function readTerrainRows(data: ArrayBuffer, width: number, height: number) {
  const bytes = new Uint8Array(data);
  const header = new DataView(data);
  function invalid(): never {
    throw new Error("地表行数据无效");
  }
  if (
    bytes.length < 8 ||
    header.getUint32(0, true) !== rowsTag ||
    header.getUint16(4, true) !== width ||
    header.getUint16(6, true) !== height
  )
    invalid();
  const cells = new Uint8Array(width * height);
  // One word per horizontal run: length in the high bits, class in
  // the low four bits. Only the two adjacent rows are needed.
  let prev = new Uint32Array(width),
    next = new Uint32Array(width),
    count = 0,
    at = 8;
  for (let start = 0; start < cells.length; start += width) {
    let ref = 0,
      used = 0,
      x = 0,
      remaining = 0;
    while (x < width) {
      if (!remaining && at >= bytes.length) invalid();
      let code = remaining ? 0 : bytes[at++]!;
      if (code === copyRows) {
        remaining = bytes[at++]!;
        if (!remaining || ref + remaining > count) invalid();
        code = 0;
      }
      let n: number, label: number;
      if (code < literal) {
        if (remaining) remaining--;
        ref += Math.floor(code / deltaCodes);
        if (ref >= count) invalid();
        const old = prev[ref++]!;
        const zig = code % deltaCodes;
        n = (old >>> 4) + ((zig >>> 1) ^ -(zig & 1));
        label = old & 15;
      } else {
        if (code >= copyRows || at >= bytes.length) invalid();
        label = code - literal;
        n = bytes[at++]!;
        if (n >= 128) {
          if (at >= bytes.length || !bytes[at] || bytes[at]! >= 128) invalid();
          n = (n & 127) + (bytes[at++]! << 7);
        }
      }
      if (n < 1 || x + n > width) invalid();
      next[used++] = (n << 4) | label;
      if (label) cells.fill(label, start + x, start + x + n);
      x += n;
    }
    if (remaining) invalid();
    const old = prev;
    prev = next;
    next = old;
    count = used;
  }
  if (at !== bytes.length) invalid();
  return cells;
}
