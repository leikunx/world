import * as T from "three";

// Estimated aggregate and dressing marks for a four-metre paving panel.
// Independent seed keeps the campus planting sequence unchanged.
export function plazaStone() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 736;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const field = Array.from({ length: 256 }, random);
  const at = (x: number, y: number) => field[(y & 15) * 16 + (x & 15)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x >> 4,
        v = y >> 4,
        a = (x % 16) / 16,
        b = (y % 16) / 16;
      const cloud =
        (1 - b) * ((1 - a) * at(u, v) + a * at(u + 1, v)) +
        b * ((1 - a) * at(u, v + 1) + a * at(u + 1, v + 1));
      const grain = random() + random() - 1;
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      const value = Math.round(
        236 + 16 * (cloud - 0.5) + 11 * grain - (edge < 2 ? 10 : 0) - (random() < 0.025 ? 26 : 0),
      );
      const i = 4 * (y * size + x);
      pixels[i] = pixels[i + 1] = pixels[i + 2] = value;
      pixels[i + 3] = 255;
    }
  const map = new T.DataTexture(pixels, size, size);
  map.colorSpace = T.SRGBColorSpace;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
