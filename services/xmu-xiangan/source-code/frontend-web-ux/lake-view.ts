import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import { download } from "./model-parts";
declare const TEXTURE_PARTS: Record<string, string[]>;
export async function timberMaterial(model: T.Group) {
  const deck = model.getObjectByName("FurongBoardwalk") as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  if (!deck) return;
  const [map, normalMap] = await Promise.all(
    ["diff", "nor_gl"].map(async (kind) => {
      const raw = await download(TEXTURE_PARTS["wood_table_001_" + kind + "_1k.jpg"]);
      const url = URL.createObjectURL(new Blob([raw], { type: "image/jpeg" }));
      try {
        const t = await new T.TextureLoader().loadAsync(url);
        t.anisotropy = 8;
        t.wrapS = t.wrapT = T.RepeatWrapping;
        if (kind === "diff") t.colorSpace = T.SRGBColorSpace;
        return t;
      } finally {
        URL.revokeObjectURL(url);
      }
    }),
  );
  const mat = deck.material;
  mat.map = map;
  mat.normalMap = normalMap;
  mat.normalScale.set(2, 2);
  mat.color.setRGB(5.3, 11, 15);
  mat.needsUpdate = true;
}

// Tileable directional wave slopes. Integer frequencies keep opposite edges continuous.
function ripples() {
  const n = 256,
    bytes = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      let dx = 0,
        dz = 0;
      for (let k = 1; k <= 16; k++) {
        const a = 2 + ((k * 17) % 31),
          b = ((k * 23) % 37) - 16;
        const wave =
          (Math.sin((2 * Math.PI * (a * i + b * j)) / n + k * k) * 0.025) / Math.hypot(a, b);
        dx += wave * a;
        dz += wave * b;
      }
      bytes.set([128 + dx * 127, 128 + dz * 127, 255, 255], (j * n + i) * 4);
    }
  const tex = new T.DataTexture(bytes, n, n);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function lakeView(model: T.Group, sun: T.DirectionalLight) {
  const lake = model.getObjectByName("XA03_Lake") as T.Mesh;
  const mirror = new Water(lake.geometry.clone().rotateX(Math.PI / 2), {
    textureWidth: innerWidth < 700 ? 384 : 768,
    textureHeight: innerWidth < 700 ? 256 : 512,
    waterNormals: ripples(),
    sunDirection: sun.position.clone().normalize(),
    sunColor: 0xd1eced,
    waterColor: 0x205c56,
    distortionScale: 2.1,
    fog: true,
  });
  mirror.material.fragmentShader = mirror.material.fragmentShader.replace(
    "sunColor * diffuseLight * 0.3",
    "waterColor * diffuseLight * 0.75",
  );
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.copy(lake.position);
  mirror.material.uniforms.size.value = 20;
  mirror.userData.visualProxy = true;
  mirror.name = "FurongReflection";
  model.add(mirror);
  return (near: boolean) => {
    mirror.visible = near;
    lake.visible = !near;
    mirror.material.uniforms.time.value = performance.now() * 0.00015;
  };
}
