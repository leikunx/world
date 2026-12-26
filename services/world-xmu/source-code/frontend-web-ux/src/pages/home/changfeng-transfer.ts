import { attributeDelta, geometryAttributes } from "../../shared/geometry-transfer";

// Changfeng has many flat faces. Keep one copy of each normal per accessor,
// using the original three float bits (including signed zero) as the key.
// Layout: u32 unique count, u16 backward distances, 4-byte aligned triples.
// A zero distance consumes the next literal; another value reuses a vertex.
export function changfengAttributes(
  buffer: ArrayBuffer,
  encode: boolean,
  normals: (data: Uint32Array<ArrayBuffer>, count: number, start: number) => void,
) {
  return geometryAttributes(buffer, (data, stride, name, component) => {
    if (name !== "NORMAL") return attributeDelta(data, stride, encode);
    const count = data.length / 3;
    if (
      !(data instanceof Uint32Array) ||
      component !== 5126 ||
      stride !== 3 ||
      !count ||
      count > 65535
    )
      throw Error("Unsupported Changfeng normals");
    normals(data, count, (4 + count * 2 + 3) & ~3);
  });
}

export function unpackChangfeng(buffer: ArrayBuffer) {
  return changfengAttributes(buffer, false, (data, count, start) => {
    const unique = data[0]!;
    const used = start + unique * 12;
    if (!unique || used > data.byteLength) throw Error("Invalid normal stream");

    // Preserve only the compact prefix while expanding in place.
    const packed = new Uint8Array(buffer, data.byteOffset, used).slice();
    const refs = new Uint16Array(packed.buffer, 4, count);
    const table = new Uint32Array(packed.buffer, start, unique * 3);
    let next = 0;
    for (let vertex = 0, i = 0; vertex < count; vertex++, i += 3) {
      const back = refs[vertex]!;
      if (back > vertex || (!back && next === table.length))
        throw Error("Invalid normal reference");
      const from = back ? i - back * 3 : next;
      const values = back ? data : table;
      data[i] = values[from]!;
      data[i + 1] = values[from + 1]!;
      data[i + 2] = values[from + 2]!;
      if (!back) next += 3;
    }
    if (next !== table.length) throw Error("Unused normal values");
  });
}
