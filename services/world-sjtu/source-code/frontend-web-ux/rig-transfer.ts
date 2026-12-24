import { unpackGeometry } from "@libraries/xmu-traveler/geometry-transfer";
import { decompress } from "fzstd";

// Match the single-segment Zstandard frames used for World characters.
// Check the allocation before decoding. The GLB owns its restored data, so
// an outfit change never mutates a cached network fragment.
export function decodeRig(frame: Uint8Array) {
  const header = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
  if (
    frame.byteLength < 9 ||
    header.getUint32(0, true) !== 0xfd2fb528 ||
    header.getUint8(4) !== 0xa0
  )
    throw Error("角色资源格式异常");
  const size = header.getUint32(5, true);
  if (size < 28 || size % 4 || size > 4 * 1024 * 1024) throw Error("角色模型大小异常");
  const raw = decompress(frame);
  if (raw.byteLength !== size) throw Error("角色资源分片不完整");
  const bytes =
    raw.buffer instanceof ArrayBuffer && raw.buffer.byteLength === size
      ? raw.buffer
      : raw.slice().buffer;
  const glb = new DataView(bytes);
  if (
    glb.getUint32(0, true) !== 0x46546c67 ||
    glb.getUint32(4, true) !== 2 ||
    glb.getUint32(8, true) !== size ||
    glb.getUint32(12, true) + 20 > size ||
    glb.getUint32(16, true) !== 0x4e4f534a
  )
    throw Error("角色模型不完整");
  return unpackGeometry(bytes);
}
