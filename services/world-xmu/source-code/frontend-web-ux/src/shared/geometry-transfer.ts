// Precondition the Blender export for compression. Adjacent indices and positions
// often differ only in a few bits. Subtract their unsigned bit patterns, so
// even float attributes (including negative zero) survive without rounding.

// Keep a single typed array class in each inner loop. JavaScriptCore
// otherwise falls back to generic reads on the multi-million vertex site.
function delta16(data: Uint16Array, stride: number, encode: boolean) {
  if (encode) {
    for (let i = data.length - 1; i >= stride; i--) data[i] = data[i]! - data[i - stride]!;
  } else {
    for (let i = stride; i < data.length; i++) data[i] = data[i]! + data[i - stride]!;
  }
}
function delta32(data: Uint32Array, stride: number, encode: boolean) {
  if (encode) {
    for (let i = data.length - 1; i >= stride; i--) data[i] = data[i]! - data[i - stride]!;
  } else {
    for (let i = stride; i < data.length; i++) data[i] = data[i]! + data[i - stride]!;
  }
}

// The site exporter normalized four-decimal vectors. Store the integers
// together, followed by the small signed corrections to the predicted
// Float32 bit patterns. The corrections preserve full precision.
// Bit 30 is clear in any unit vector component (|x| <= 1). Keep the first
// vector intact except for that bit, which signals a packed accessor.
export function unitNormals(bits: Uint32Array, encode: boolean) {
  if (bits.length <= 3) return;
  const flag = 0x40000000;
  if (encode && bits[0]! & flag) throw Error("Expected a unit normal");
  if (!encode && !(bits[0]! & flag)) return;
  const count = bits.length - 3;
  const floats = new Float32Array(bits.buffer, bits.byteOffset + 12, count);
  const words = new Int16Array(bits.buffer, bits.byteOffset + 12, count * 2);
  const codes = encode ? new Int16Array(count * 2) : words.slice();
  const prediction = new Float32Array(1);
  const raw = new Int32Array(prediction.buffer);
  const f = Math.fround;
  for (let i = 0; i < count; i += 3) {
    if (encode) {
      for (let j = i; j < i + 3; j++) codes[j] = Math.round(floats[j]! * 10000);
    }
    const x = f(codes[i]! / 10000),
      y = f(codes[i + 1]! / 10000),
      z = f(codes[i + 2]! / 10000);
    const length = f(Math.sqrt(f(x * x + y * y + z * z))) || 1;
    for (let j = i; j < i + 3; j++) {
      prediction[0] = f(codes[j]! / 10000) / length;
      if (encode) {
        const difference = (bits[j + 3]! | 0) - raw[0]!;
        codes[count + j] = difference;
        // Keep the original accessor on overflow, including negative zero.
        if (codes[count + j] !== difference) return;
      } else bits[j + 3] = raw[0]! + codes[count + j]!;
    }
  }
  if (encode) words.set(codes);
  bits[0] = bits[0]! ^ flag;
}

function delta(bytes: ArrayBuffer, encode: boolean, site: boolean) {
  const header = new DataView(bytes).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, header)));
  const seen = new Set<number>();
  for (const mesh of glb.meshes) {
    for (const { indices, attributes } of mesh.primitives) {
      for (const id of [
        indices,
        attributes.POSITION,
        attributes.COLOR_0,
        attributes.TEXCOORD_0,
        attributes.NORMAL,
      ]) {
        if (id == null || seen.has(id)) continue;
        seen.add(id);
        const a = glb.accessors[id];
        const view = glb.bufferViews[a.bufferView];
        if (!view || view.byteStride || a.sparse) continue;
        const stride = a.type === "SCALAR" ? 1 : a.type === "VEC2" ? 2 : a.type === "VEC3" ? 3 : 0;
        if (!stride || ![5123, 5125, 5126].includes(a.componentType)) continue;
        const offset = 28 + header + (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
        if (id === attributes.NORMAL) {
          if (site && stride === 3 && a.componentType === 5126)
            unitNormals(new Uint32Array(bytes, offset, a.count * stride), encode);
          continue;
        }
        if (a.componentType === 5123)
          delta16(new Uint16Array(bytes, offset, a.count * stride), stride, encode);
        else delta32(new Uint32Array(bytes, offset, a.count * stride), stride, encode);
      }
    }
  }
  return bytes;
}

export const packGeometry = (bytes: ArrayBuffer, site = false) => delta(bytes, true, site);
export const unpackGeometry = (bytes: ArrayBuffer, site = false) => delta(bytes, false, site);
