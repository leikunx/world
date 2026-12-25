import * as T from "three";
import type { Campus } from "./campus";
import { lakeLevel } from "./heightmap";
import { stepsAtDam } from "./reservoir-path";

// Two small, repeatable local samples. No pixels from the comparison photos.
// Stagger the centres across the wrap so the joints continue at tile edges.
function courtTile(pebbles: boolean) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const cols = pebbles ? 42 : 8;
  const rows = pebbles ? 44 : 10;
  let seed = 1027;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 16) / 65536;
  };
  const patches = Array.from({ length: rows * cols }, () => ({
    x: (random() - 0.5) * 0.32,
    y: (random() - 0.5) * 0.28,
    tone: random(),
    warm: random(),
  }));
  for (let y = 0; y < size; y++) {
    const v = (y * rows) / size;
    for (let x = 0; x < size; x++) {
      const u = (x * cols) / size;
      let nearest = Infinity,
        shade = 0,
        warm = 0;
      for (let j = Math.floor(v); j <= Math.ceil(v); j++) {
        const col = Math.round(u - (j % 2) * 0.5);
        for (let i = col - (pebbles ? 1 : 0); i <= col + (pebbles ? 1 : 0); i++) {
          const sample = patches[(j % rows) * cols + ((i + cols) % cols)]!;
          const dx = u - i - (j % 2) * 0.5,
            dy = v - j;
          const d = pebbles
            ? (dx - sample.x) ** 2 + ((dy - sample.y) * (0.88 + sample.warm * 0.22)) ** 2
            : Math.max(Math.abs(dx), 0.5 * Math.abs(dx) + 0.75 * Math.abs(dy));
          if (d >= nearest) continue;
          nearest = d;
          warm = sample.warm;
          shade = pebbles ? 100 + 116 * sample.tone - 28 * dy - 76 * d : 178 + 29 * sample.tone;
        }
      }
      const cut = pebbles ? 0.219 : 0.478;
      if (nearest > cut) shade = pebbles ? 107 : 127;
      else if (nearest > cut - 0.05) shade -= 21;
      shade += (random() - 0.5) * (pebbles ? 37 : 18);
      const offset = (size * y + x) * 4;
      data[offset] = Math.min(255, shade + 27 * warm);
      data[offset + 1] = Math.min(255, shade + 4 * warm);
      data[offset + 2] = Math.max(0, shade - 19 * warm);
      data[offset + 3] = 255;
    }
  }
  const map = new T.DataTexture(data, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

export function courtPaving(c: Campus) {
  const { x, z, count, rise } = stepsAtDam;
  for (const lower of [true, false]) {
    const shape = lower ? new T.RingGeometry(3.97, 9.95, 64) : new T.PlaneGeometry(22.98, 11.32);
    const p = shape.getAttribute("position");
    const uv = shape.getAttribute("uv");
    for (let i = 0; i < p.count; i++)
      uv.setXY(i, p.getX(i) / (lower ? 1.61 : 1.62), p.getY(i) / (lower ? 1.67 : 1.75));
    const finish = new T.MeshLambertMaterial({ color: lower ? "#958a7c" : "#c5b9aa" });
    const patch = new T.Mesh(shape, finish);
    patch.name = lower ? "思源谷 · 水洗石广场" : "思源谷 · 题石六角砖";
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(
      x,
      lakeLevel + (lower ? 0.029 - count * rise : 0.021),
      z - (lower ? 0 : 20.6),
    );
    patch.receiveShadow = patch.userData.ground = true;
    // Only allocate the tile on a visit. At a distance the original
    // tint is sufficient, including in the first district frame.
    patch.onBeforeRender = (renderer, _scene, camera) => {
      if (camera.position.distanceTo(patch.position) > 55) return;
      finish.map = courtTile(lower);
      finish.map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      finish.color.set(0xffffff);
      finish.needsUpdate = true;
      patch.onBeforeRender = () => {};
    };
    c.scene.add(patch);
  }
}
