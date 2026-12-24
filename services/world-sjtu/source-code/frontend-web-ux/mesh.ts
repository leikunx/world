// SJT1 is a lossless transport of quantized indexed mesh streams. The
// Blender source is ENU. Convert once, at decoding, to Three.js Y up.
export type Span = { start: number; end: number; site: number };
export type Block = {
  key: number;
  position: Float32Array;
  color: Uint8Array;
  index: Uint32Array;
  spans: Span[];
};

export function decode(bytes: ArrayBuffer): Block[] {
  const data = new DataView(bytes);
  const u8 = new Uint8Array(bytes);
  let i = 0;
  function u16() {
    const n = data.getUint16(i, true);
    i += 2;
    return n;
  }
  function u32() {
    const n = data.getUint32(i, true);
    i += 4;
    return n;
  }
  function delta() {
    let b = u8[i++],
      raw = b & 127;
    if (b >= 128) {
      b = u8[i++];
      raw |= (b & 127) << 7;
      if (b >= 128) {
        b = u8[i++];
        raw |= (b & 127) << 14;
        if (b >= 128) {
          b = u8[i++];
          raw |= (b & 127) << 21;
          if (b >= 128) {
            b = u8[i++];
            if (b > 15) throw Error("Invalid coordinate");
            raw |= b << 28;
          }
        }
      }
    }
    return (raw >>> 1) ^ -(raw & 1);
  }
  if (u32() !== 0x31544a53) throw Error("Missing SJT1 mesh header");
  const count = u16();
  const result: Block[] = [];
  for (let l = 0; l < count; l++) {
    const key = u16(),
      pieces = u16(),
      spans: Span[] = [];
    const arrays: { position: Float32Array; color: Uint8Array; index: Uint32Array }[] = [];
    let vertices = 0,
      indices = 0;
    for (let j = 0; j < pieces; j++) {
      const site = u16(),
        n = u32(),
        m = u32() * 3,
        scale = u16();
      if (!scale || !n || !m || m + n * 7 > bytes.byteLength - i)
        throw Error("Invalid geometry length");
      const position = new Float32Array(n * 3),
        index = new Uint32Array(m);
      let q = 0;
      for (let k = 0; k < n; k++) position[3 * k] = (q += delta()) / scale;
      for (let k = 0; k < n; k++) position[3 * k + 2] = -(q += delta()) / scale;
      for (let k = 0; k < n; k++) position[3 * k + 1] = (q += delta()) / 4000;
      const color = u8.subarray(i, i + 4 * n);
      i += 4 * n;
      q = 0;
      for (let k = 0; k < m; k++) {
        q += delta();
        if (q < 0 || q >= n) throw Error("Mesh index out of range");
        index[k] = q + vertices;
      }
      if (site) spans.push({ start: indices, end: indices + m, site });
      arrays.push({ position, color, index });
      vertices += n;
      indices += m;
    }
    if (arrays.length === 1) {
      result.push({ key, ...arrays[0], spans });
    } else {
      const position = new Float32Array(vertices * 3),
        color = new Uint8Array(vertices * 4),
        index = new Uint32Array(indices);
      let v = 0,
        t = 0;
      for (const a of arrays) {
        position.set(a.position, v * 3);
        color.set(a.color, v * 4);
        index.set(a.index, t);
        v += a.position.length / 3;
        t += a.index.length;
      }
      result.push({ key, position, color, index, spans });
    }
  }
  if (i !== bytes.byteLength) throw Error("Truncated or extra scene data");
  return result;
}
