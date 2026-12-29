import { sample } from "./planar";

// Tiled multiscale noise. Each channel has a distinct frequency and a
// continuous seam. Mipmaps filter the fine grain at street scale.
export function grainTexture(
  T: Pick<
    typeof import("three"),
    "DataTexture" | "LinearFilter" | "LinearMipMapLinearFilter" | "RepeatWrapping"
  >,
) {
  const n = 256,
    data = new Uint8Array(n * n * 4);
  for (let k = 0; k < 4; k++) {
    const span = [32, 9, 3, 1][k]!,
      m = Math.round(n / span);
    const val = (x: number, y: number) => sample((x % m) + (y % m) * m + k * 5987);
    const blend = (x: number) => x * x * (3 - 2 * x);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const u = (x * m) / n,
          v = (y * m) / n,
          i = Math.floor(u),
          j = Math.floor(v),
          a = blend(u - i),
          b = blend(v - j);
        data[(y * n + x) * 4 + k] = Math.round(
          255 *
            ((1 - b) * ((1 - a) * val(i, j) + a * val(i + 1, j)) +
              b * ((1 - a) * val(i, j + 1) + a * val(i + 1, j + 1))),
        );
      }
  }
  const tex = new T.DataTexture(data, n, n);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
