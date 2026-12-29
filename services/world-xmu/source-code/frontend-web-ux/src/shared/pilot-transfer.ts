// Only for the existing game LOD of Lanyu. The detailed avatar and other
// characters keep their original encoding. All GLBs decode byte for byte.
export const pilotGrid = 2048;

type Channel = Float32Array | Uint16Array | Int16Array | Int8Array;

// Keep each component and the low and high bytes of its signed differences
// in consecutive runs. Integer overflow reverses at the same component width.
function planes(values: Channel, width: number, encode: boolean) {
  const coordinates = values instanceof Float32Array;
  const words = values.BYTES_PER_ELEMENT !== 1;
  const shift = words ? 16 : 24;
  const bytes = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
  const packed = encode ? new Uint8Array(bytes.length) : bytes.slice();
  let cursor = 0;
  for (let component = 0; component < width; component++) {
    let last = 0;
    for (let i = component; i < values.length; i += width) {
      if (encode) {
        let x = values[i]!;
        // avatarLod already puts positions on this grid. No extra rounding.
        if (coordinates) {
          if (!Number.isInteger(x * pilotGrid) || x <= -16 || x >= 16)
            throw Error("Unexpected Lanyu position");
          // The one unused signed word keeps the sign of an exact zero.
          x = Object.is(x, -0) ? -32768 : x * pilotGrid;
        }
        const d = ((x - last) << shift) >> shift;
        const folded = (d << 1) ^ (d >> 31);
        packed[cursor] = folded;
        if (words) packed[values.length + cursor] = folded >>> 8;
        last = x;
      } else {
        const folded = packed[cursor]! | (words ? packed[values.length + cursor]! << 8 : 0);
        const d = (folded >>> 1) ^ -(folded & 1);
        last = ((last + d) << shift) >> shift;
        values[i] = coordinates ? (last === -32768 ? -0 : last / pilotGrid) : last;
      }
      cursor++;
    }
  }
  if (encode) bytes.set(packed);
}

function transfer(bytes: ArrayBuffer, encode: boolean) {
  const header = new DataView(bytes).getUint32(12, true);
  const glb = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, header)));
  const seen = new Set<number>();
  function apply(id: number | undefined, type: string, component: number, width: number) {
    if (id === undefined || seen.has(id)) return;
    const a = glb.accessors[id];
    const v = glb.bufferViews[a.bufferView];
    const View =
      component === 5126
        ? Float32Array
        : component === 5120
          ? Int8Array
          : component === 5122
            ? Int16Array
            : Uint16Array;
    const stride = width * View.BYTES_PER_ELEMENT;
    if (
      a.componentType !== component ||
      a.type !== type ||
      a.sparse ||
      (v.byteStride ?? stride) !== stride ||
      (a.byteOffset ?? 0) + a.count * stride > v.byteLength
    )
      throw Error("Unexpected Lanyu accessor layout");
    seen.add(id);
    const offset = 28 + header + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    planes(new View(bytes, offset, a.count * width), width, encode);
  }
  for (const mesh of glb.meshes) {
    for (const p of mesh.primitives) {
      apply(p.indices, "SCALAR", 5123, 1);
      apply(p.attributes.POSITION, "VEC3", 5126, 3);
      // Quantized normals occupy four bytes including one padding byte.
      apply(p.attributes.NORMAL, "VEC3", 5120, 4);
    }
  }
  for (const clip of glb.animations)
    for (const { output } of clip.samplers)
      if (glb.accessors[output].componentType === 5122) apply(output, "VEC4", 5122, 4);
  return bytes;
}

export const packPilot = (bytes: ArrayBuffer) => transfer(bytes, true);
export const unpackPilot = (bytes: ArrayBuffer) => transfer(bytes, false);
