import { changfengAttributes } from "../frontend-web-ux/src/pages/home/changfeng-transfer";

export function packChangfeng(buffer: ArrayBuffer) {
  return changfengAttributes(buffer, true, (data, count, start) => {
    const encoded = new Uint32Array(data.length);
    const refs = new Uint16Array(encoded.buffer, 4, count);
    const previous = new Map<string, number>();
    let next = start / 4;
    for (let vertex = 0, i = 0; i < data.length; vertex++, i += 3) {
      const x = data[i]!,
        y = data[i + 1]!,
        z = data[i + 2]!;
      const key = `${x},${y},${z}`;
      const last = previous.get(key);
      if (last === undefined) {
        if (next + 3 > data.length) throw Error("Changfeng normal table exceeds accessor");
        encoded[next++] = x;
        encoded[next++] = y;
        encoded[next++] = z;
      } else refs[vertex] = vertex - last;
      previous.set(key, vertex);
    }
    encoded[0] = previous.size;
    data.set(encoded);
  });
}
