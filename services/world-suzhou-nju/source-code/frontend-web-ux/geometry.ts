import * as T from "three";

// The source writer keeps indexed triangle order and material boundaries.
// Delta decoding stays linear and uses only one scratch array per stream.
export function geometry(bytes: ArrayBuffer) {
  const [magic, count, length] = new Uint32Array(bytes, 0, 3);
  if (
    magic !== 0x31554a4e ||
    !length ||
    length % 3 ||
    bytes.byteLength !== 16 + 4 * (count * 4 + length)
  )
    throw Error("Invalid NJU mesh");
  const encoded = new Uint8Array(bytes);
  let at = 16;
  function read(n: number) {
    const data = new Uint32Array(n);
    let value = 0;
    for (let i = 0; i < n; i++) {
      const j = at + i;
      value =
        (value +
          (encoded[j] |
            (encoded[j + n] << 8) |
            (encoded[j + n * 2] << 16) |
            (encoded[j + n * 3] << 24))) |
        0;
      data[i] = value;
    }
    at += n * 4;
    return data;
  }
  const xyz = new Float32Array(count * 3);
  for (let k = 0; k < 3; k++) {
    const axis = new Int32Array(read(count).buffer),
      step = k === 1 ? 0.002 : 0.004;
    for (let i = 0; i < count; i++) xyz[i * 3 + k] = axis[i] * step;
  }
  const rgb = new Uint8Array(read(count).buffer),
    faces = read(length);
  for (let i = 0; i < faces.length; i++) if (faces[i] >= count) throw Error("Broken NJU index");
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(xyz, 3));
  g.setAttribute("swatch", new T.BufferAttribute(rgb, 4, true));
  g.setIndex(new T.BufferAttribute(count < 65536 ? new Uint16Array(faces) : faces, 1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}

// One compressed request group carries all 16 coarse ground tiles and
// peripheral water. Keep district seams intact when swapping in fine terrain.
export function districtMeshes(data: ArrayBuffer) {
  const result: T.BufferGeometry[] = [];
  let offset = 0;
  while (offset < data.byteLength) {
    const [, count, size] = new Uint32Array(data, offset, 3);
    const end = offset + 16 + count * 16 + size * 4;
    result.push(geometry(data.slice(offset, end)));
    offset = end;
  }
  if (result.length !== 17) throw Error("Invalid terrain districts");
  return result;
}
