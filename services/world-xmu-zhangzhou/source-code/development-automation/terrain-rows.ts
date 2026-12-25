import {
  deltaCodes,
  literal,
  copyRows,
  rowsTag,
  readTerrainRows,
} from "../frontend-web-ux/src/terrain-rows";
import { height, width, Surface } from "../frontend-web-ux/src/land";
import { readRuns } from "../frontend-web-ux/src/runs";

type Span = { x: number; length: number; label: number };

// A road edge usually moves only a cell or two between survey rows.
// Match spans monotonically. The greedy match controls size only: a
// literal always carries the complete original length and surface.
export function encodeTerrainRows(cells: Uint8Array, w: number, h: number) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    w > 16383 ||
    h < 1 ||
    h > 65535 ||
    cells.length !== w * h
  )
    throw Error("地表尺寸不符");
  const bytes: number[] = [];
  let prev: Span[] = [];
  for (let row = 0; row < h; row++) {
    const next: Span[] = [];
    let ref = 0,
      copies = 0;
    function flush() {
      if (copies === 1) bytes.push(0);
      else if (copies > 1) bytes.push(copyRows, copies);
      copies = 0;
    }
    for (let x = 0; x < w; ) {
      const start = row * w + x;
      const label = cells[start]!;
      if (label > Surface.Kerb) throw Error("未知地表");
      let length = 1;
      while (x + length < w && cells[start + length] === label) length++;
      next.push({ x, length, label });
      let best = 28,
        token = -1,
        resume = ref;
      for (let j = ref; j < prev.length && (j - ref) * deltaCodes < literal; j++) {
        const s = prev[j]!;
        if (s.label !== label) continue;
        const change = length - s.length;
        const distance = Math.abs(s.x - x) + Math.abs(change);
        const zig = change < 0 ? -2 * change - 1 : 2 * change;
        if (zig < deltaCodes && distance < best) {
          best = distance;
          token = (j - ref) * deltaCodes + zig;
          resume = j + 1;
        }
      }
      ref = resume;
      if (token === 0) {
        if (++copies === 255) flush();
      } else {
        flush();
        if (token > 0) bytes.push(token);
        else {
          bytes.push(literal + label);
          if (length < 128) bytes.push(length);
          else bytes.push(128 | (length & 127), length >>> 7);
        }
      }
      x += length;
    }
    flush();
    prev = next;
  }
  const data = Buffer.alloc(8 + bytes.length);
  data.writeUInt32LE(rowsTag, 0);
  data.writeUInt16LE(w, 4);
  data.writeUInt16LE(h, 6);
  data.set(bytes, 8);
  return data;
}

// Refuse the output if a single cell of the source would change.
export function groundTransport(file: Buffer) {
  const cells = readRuns(Uint8Array.from(file).buffer, width * height, 4, Surface.Kerb);
  const packed = encodeTerrainRows(cells, width, height);
  const restored = readTerrainRows(Uint8Array.from(packed).buffer, width, height);
  if (!Buffer.from(cells.buffer).equals(restored)) throw Error("地表分块解码后存在差异");
  return packed;
}
