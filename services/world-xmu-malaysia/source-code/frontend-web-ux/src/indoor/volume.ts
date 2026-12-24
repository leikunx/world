import * as T from "three";
import type { Layout, Piece } from "./layout";

// A static, room-local occupancy texture. Filtering increasingly coarse mip
// levels in the direction of the normal produces soft contact shadows on
// shelves, walls and objects, including surfaces above the ground floor.
export function volume(r: Layout, small: boolean) {
  const bounds = new T.Box3();
  const blocks: { box: T.Box3; part: Piece; matrix: T.Matrix4 }[] = [];
  const model = new T.Object3D();
  for (const p of r.pieces) {
    model.position.set(p.x, p.y, p.z);
    model.rotation.set(p.pitch, p.yaw, p.roll, "YXZ");
    model.scale.set(p.w, p.h, p.d);
    model.updateMatrix();
    if (
      p.form === "panel" ||
      ["glass", "frost", "lamp", "warm", "day", "haze", "far"].includes(p.finish)
    )
      continue;
    const box = new T.Box3(
      new T.Vector3(-0.5, -0.5, -0.5),
      new T.Vector3(0.5, 0.5, 0.5),
    ).applyMatrix4(model.matrix);
    bounds.union(box);
    blocks.push({ box, part: p, matrix: model.matrix.clone() });
  }
  bounds.expandByScalar(0.45);
  const extent = bounds.getSize(new T.Vector3());
  const cell = Math.max(
    small ? 0.08 : 0.054,
    Math.max(...extent.toArray()) / (small ? 120 : 196),
    Math.cbrt((extent.x * extent.y * extent.z) / (small ? 760000 : 2400000)),
  );
  const [w, h, d] = [
    Math.ceil(extent.x / cell),
    Math.ceil(extent.y / cell),
    Math.ceil(extent.z / cell),
  ];
  const data = new Uint8Array(w * h * d);
  const scale = (p: T.Vector3) => p.clone().sub(bounds.min).divideScalar(cell).floor();
  const inv = new T.Matrix4(),
    pos = new T.Vector3();
  for (const { box, part: p, matrix } of blocks) {
    const lo = scale(box.min),
      hi = scale(box.max);
    const value = Math.round(255 * Math.min(1, (Math.min(p.w, p.d, p.h) * 1.45) / cell));
    if (value < 42) continue;
    const square =
      p.form === "box" && p.roll === 0 && p.pitch === 0 && Math.abs(Math.sin(p.yaw * 2)) < 0.00001;
    if (!square) inv.copy(matrix).invert();
    for (let z = lo.z; z <= hi.z; z++)
      for (let y = lo.y; y <= hi.y; y++) {
        const base = (z * h + y) * w;
        for (let x = lo.x; x <= hi.x; x++) {
          if (!square) {
            pos
              .set(x + 0.5, y + 0.5, z + 0.5)
              .multiplyScalar(cell)
              .add(bounds.min)
              .applyMatrix4(inv);
            if (
              Math.abs(pos.x) > 0.5 + (0.25 * cell) / p.w ||
              Math.abs(pos.y) > 0.5 + (0.25 * cell) / p.h ||
              Math.abs(pos.z) > 0.5 + (0.25 * cell) / p.d
            )
              continue;
            if (p.form === "ball" && pos.lengthSq() > 0.29) continue;
            if (p.form === "drum" && pos.x ** 2 + pos.z ** 2 > 0.29) continue;
          }
          if (data[base + x]! < value) data[base + x] = value;
        }
      }
  }
  const texture = new T.Data3DTexture(data, w, h, d);
  texture.format = T.RedFormat;
  texture.minFilter = T.LinearMipMapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return {
    uOcclusion: { value: texture },
    uLower: { value: bounds.min },
    uVoxel: { value: cell },
    uVolume: { value: new T.Vector3(w, h, d).multiplyScalar(cell) },
  };
}

// One repeatable numerical field shared by grain, plaster, stone and cloth.
// No photographs or scene measurements are embedded.
let field: Uint8Array<ArrayBuffer> | undefined;
export function noise(anisotropy: number) {
  if (!field) {
    let seed = 65285;
    field = new Uint8Array(256 * 256);
    for (let i = 0; i < field.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      field[i] = seed >>> 24;
    }
  }
  const texture = new T.DataTexture(field, 256, 256, T.RedFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.minFilter = T.LinearMipMapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.anisotropy = Math.min(4, anisotropy);
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
