import * as T from "three";

// XQFG-6: low contrast red running bond. Estimated module 250 x 75 mm.
// Eight bricks and 24 courses per repeat, shared by both halls and lintel.
export function poolBrickMap() {
  const w = 320,
    h = 288;
  const bytes = new Uint8Array(w * h * 4);
  let seed = 383143;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const tones = Array.from({ length: 192 }, () => random() * 12 - 6);
  for (let y = 0; y < h; y++) {
    const row = Math.floor(y / 12);
    for (let x = 0; x < w; x++) {
      const u = (x + (row % 2) * 20) % w;
      const joint = y % 12 === 0 || u % 40 === 0;
      const t = tones[row * 8 + Math.floor(u / 40)] + (random() - 0.5) * 9;
      const i = (y * w + x) * 4;
      bytes[i] = (joint ? 114 : 137) + t;
      bytes[i + 1] = (joint ? 61 : 58) + t * 0.7;
      bytes[i + 2] = (joint ? 53 : 49) + t * 0.6;
      bytes[i + 3] = 255;
    }
  }
  const map = new T.DataTexture(bytes, w, h);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

export function poolBrickUV(g: T.BufferGeometry) {
  const { position: p, normal: n, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const side = Math.abs(n.getX(i)) > 0.5,
      top = Math.abs(n.getY(i)) > 0.5;
    uv.setXY(i, (side ? p.getZ(i) : p.getX(i)) / 2, (top ? p.getZ(i) : p.getY(i)) / 1.8);
  }
  return g;
}
