import { download, prefetch } from "./model-parts";
declare const TEXTURE_PARTS: Record<string, string[]>;
import * as T from "three";
declare const TEXTURE_PREVIEW: { parts: string[]; ranges: Record<string, [number, number]> };
const types = [
  ["xa_granite", 1.6, "ccc7b9 eae4d6 bcb4a6"],
  ["leafy_grass", 5, "bfd593"],
  ["granite_tile", 4, "e9dabc fbebbf d1c4aa d9d1bc"],
  ["clay_roof_tiles", 3, "ab482f bc5030 b35033 b45031 90432f 993d28"],
  [
    "white_plaster_02",
    5,
    "d4c6aa faf1da efe1c2 fff3db fff7e8 f2e4c7 e2d2b5 fbf2df f3e6c8 f8e8cb f9e6c1 f6e4be",
  ],
  ["aerial_asphalt_01", 9, "97a4a2 899b9e 839294 737978 747b7b"],
  ["rectangular_paving", 5, "eee5ce d8d3c7 d5c7ae d9c9b6 d6cbb6 d6cfc0"],
  ["bark_brown_02", 2, "73583e"],
] as const;
type Upgrade = { file: string; texture: T.Texture };

async function image(loader: Pick<T.TextureLoader, "loadAsync">, bytes: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }));
  try {
    return await loader.loadAsync(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Far views use the small texture atlas. Close views replace the image in each
// shared texture, so materials cloned for paving and trees update together.
export function surfaceDetail() {
  const upgrades: Upgrade[] = [];
  const levels = new Map<T.Texture, { overview: HTMLImageElement; detail: HTMLImageElement }>();
  function apply(texture: T.Texture, image: HTMLImageElement) {
    if (texture.image === image) return;
    // Three.js requires disposal before a texture can change size.
    texture.dispose();
    texture.image = image;
    texture.needsUpdate = true;
  }
  let running = false;
  let close = false;
  return {
    upgrades,
    warm() {
      const ground = ["leafy_grass_diff_1k.jpg", "aerial_asphalt_01_diff_1k.jpg"];
      prefetch(ground.flatMap((file) => TEXTURE_PARTS[file]));
    },
    update(near: boolean, draw: () => void) {
      if (near !== close) {
        close = near;
        for (const [texture, images] of levels)
          apply(texture, near ? images.detail : images.overview);
      }
      if (!near || running || !upgrades.length || document.hidden) return;
      running = true;
      const loader = new T.TextureLoader();
      async function upgrade() {
        while (upgrades.length && close && !document.hidden) {
          const { file, texture } = upgrades.shift()!;
          try {
            const loaded = await image(loader, await download(TEXTURE_PARTS[file]));
            levels.set(texture, { overview: texture.image, detail: loaded.image });
            if (close) {
              apply(texture, loaded.image);
              requestAnimationFrame(draw);
            }
          } catch (error) {
            console.warn("Keeping preview for " + file, error);
          }
        }
      }
      void upgrade().finally(() => {
        running = false;
      });
    },
  };
}

export async function finish(
  model: T.Group,
  loader: Pick<T.TextureLoader, "loadAsync"> = new T.TextureLoader(),
  upgrades?: Upgrade[],
) {
  const preview =
    upgrades && typeof TEXTURE_PREVIEW !== "undefined"
      ? await download(TEXTURE_PREVIEW.parts)
      : null;
  let bark: T.MeshStandardMaterial | undefined;
  await Promise.all(
    types.map(async ([name, size, colors]) => {
      const [map, normalMap] = await Promise.all(
        ["diff", "nor_gl"].map(async (k) => {
          if (name === "xa_granite" && k === "nor_gl") return null;
          const file = name + "_" + k + "_1k.jpg";
          const t = preview
            ? await image(loader, preview.slice(...TEXTURE_PREVIEW.ranges[file]))
            : typeof TEXTURE_PARTS === "undefined"
              ? await loader.loadAsync("/materials/" + file)
              : await image(loader, await download(TEXTURE_PARTS[file]));
          if (preview) upgrades!.push({ file, texture: t });
          t.name = name;
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = 4;
          if (k === "diff") t.colorSpace = T.SRGBColorSpace;
          return t;
        }),
      );
      const material = new T.MeshStandardMaterial({
        map,
        normalMap,
        roughness: 0.85,
        normalScale: new T.Vector2(0.65, 0.65),
      });
      material.name = name;
      if (name === "bark_brown_02") bark = material;
      if (name === "granite_tile") material.color.setScalar(3.15);
      if (name === "white_plaster_02") material.color.setScalar(1.55);
      if (name === "clay_roof_tiles") material.color.setHex(0xffded1);
      if (name === "leafy_grass") material.color.setHex(0x55bd62);
      if (name === "clay_roof_tiles") material.color.multiplyScalar(1.65);
      model.traverse((o: T.Mesh) => {
        if (!o.isMesh) return;
        if (name === "xa_granite" && !o.name.startsWith("XA02_")) return;
        if (o.name.startsWith("XA01") && name === "bark_brown_02") return;
        if (o.name !== "CampusTerrain" && !colors.split(" ").includes(o.material.name)) return;
        if (o.name === "CampusTerrain" && name !== "leafy_grass") return;
        const g = o.geometry,
          p = g.attributes.position,
          n = g.attributes.normal;
        const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i);
          const up = Math.abs(n.getY(i)) > 0.55;
          uv.setXY(i, (up || Math.abs(n.getZ(i)) > 0.65 ? x : z) / size, (up ? -z : y) / size);
        }
        g.setAttribute("uv", uv);
        if (o.name === "CampusTerrain")
          Object.assign(o.material, {
            map,
            normalMap,
            color: material.color,
            normalScale: material.normalScale,
          });
        else if (["d6cbb6", "d6cfc0", "747b7b"].includes(o.material.name)) {
          const street = material.clone();
          street.side = T.DoubleSide;
          if (name === "rectangular_paving") street.color.setRGB(1.65, 1.91, 2.18);
          o.material = street;
        } else if (/^(DewangPaving|DewangTerrace|CollegeCourts|CampusCourtyards)/.test(o.name)) {
          const paving = material.clone();
          paving.color.setRGB(1.72, 2.05, 2.46);
          paving.side = T.DoubleSide;
          o.material = paving;
        } else o.material = material;
      });
    }),
  );
  model.traverse((o: T.Mesh) => {
    if (!o.isMesh) return;
    if (o.material.name === "51baba") {
      o.material.color.setHex(0x338c9e);
      o.material.roughness = 0.19;
      o.material.metalness = 0.12;
      o.material.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 waterPoint;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n waterPoint=position;",
          );
        shader.fragmentShader =
          "varying vec3 waterPoint;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
 vec2 p=waterPoint.xz;
 float wave=sin(p.x*4.2+p.y*7.1+sin(p.y*3.5))+sin(p.x*1.75-p.y*13.7)+sin(p.y*26.+p.x*8.7);
 float f=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 wave*=1.-smoothstep(.04,.28,footprint);
 float shallows=.5+.25*sin(p.x*.043+p.y*.038)+.25*cos(p.y*.051-p.x*.02);
 vec3 lakeTint=mix(vec3(.009,.107,.153),vec3(.034,.369,.492),shallows);
 outgoingLight=mix(mix(outgoingLight,lakeTint,.73)*(1.+wave*.045),vec3(.46,.69,.79),clamp(f+wave*.025,0.,.88));
 #include <opaque_fragment>`,
          );
      };
    }
    if (o.material.name === "486578") {
      o.material.color.setHex(0x375365);
      o.material.roughness = 0.25;
    }
  });
  return bark;
}
