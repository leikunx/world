import { decompress } from "fzstd";
import { unpackGeometry } from "@libraries/xmu-traveler/geometry-transfer";

// Only the complete Changfeng export uses this encoding. Check the one-frame
// size before allocation and never apply deltas to cached transport buffers.
export function decodeChangfeng(payload: Uint8Array) {
  const frame = new DataView(payload.buffer, payload.byteOffset, payload.byteLength);
  const size = 1_959_000;
  if (
    payload.length < 9 ||
    frame.getUint32(0, true) !== 0xfd2fb528 ||
    frame.getUint8(4) !== 0xa0 ||
    frame.getUint32(5, true) !== size
  )
    throw Error("长风模型分片不匹配");
  const buffer = new Uint8Array(size);
  decompress(payload, buffer);
  const glb = new DataView(buffer.buffer);
  if (glb.getUint32(0, true) !== 0x46546c67 || glb.getUint32(8, true) !== size)
    throw Error("长风模型不完整");
  return unpackGeometry(buffer.buffer);
}
