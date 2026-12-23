// Both traveler rigs are GLB 2.0 with interleaved vertex data and Uint16
// indices. Group equal byte lanes before gzip and invert the permutation
// on the decoded buffer. No quantization or change to any animation track.
type Slice = { byteOffset?: number; byteLength: number; byteStride?: number; target?: number };
export function arrangeActor<T extends Uint8Array>(bytes: T, restore: boolean): T {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const word = (offset: number) => header.getUint32(offset, true);
  if (
    word(0) !== 0x46546c67 ||
    word(4) !== 2 ||
    word(8) !== bytes.length ||
    word(16) !== 0x4e4f534a
  )
    throw Error("Invalid traveler GLB");
  const end = 20 + word(12),
    start = end + 8;
  if (word(end + 4) !== 0x004e4942 || word(end) + start !== bytes.length)
    throw Error("Invalid traveler buffer");
  const { bufferViews, accessors } = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, end)),
  ) as { bufferViews: Slice[]; accessors: { bufferView: number; componentType: number }[] };
  for (const [id, view] of bufferViews.entries()) {
    if (view.target !== 34962 && view.target !== 34963) continue;
    const index = view.target === 34963;
    if (index && accessors.some((a) => a.bufferView === id && a.componentType !== 5123))
      throw Error("Expected 16-bit indices");
    const stride = index ? 2 : (view.byteStride ?? 0);
    const offset = start + (view.byteOffset ?? 0),
      n = view.byteLength / stride;
    if (
      !Number.isInteger(n) ||
      stride < 2 ||
      offset < start ||
      offset + view.byteLength > bytes.length
    )
      throw Error("Invalid traveler stride");
    const block = bytes.subarray(offset, offset + view.byteLength);
    const copy = new Uint8Array(block);
    if (index && !restore) {
      const indices = new Uint16Array(copy.buffer);
      for (let j = n - 1; j > 0; j--) indices[j] -= indices[j - 1];
    }
    for (let lane = 0; lane < stride; lane++) {
      for (let i = 0; i < n; i++) {
        const a = lane * n + i,
          b = i * stride + lane;
        if (restore) block[b] = copy[a];
        else block[a] = copy[b];
      }
    }
    if (index && restore) {
      const indices = new Uint16Array(block.buffer, block.byteOffset, n);
      for (let j = 1; j < n; j++) indices[j] += indices[j - 1];
    }
  }
  return bytes;
}
