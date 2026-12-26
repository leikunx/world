import { MeshPhongMaterial, Vector4 } from "three";
import { laterBend } from "./edition";
import type { Builder } from "./kit";
import type { School } from "./school-plan";

type GallerySide = -1 | 1;
export type CourtSide = GallerySide | 0;

export function lechengCourtSide(p: School): CourtSide {
  if (!laterBend) return 0;
  if (p.name === "乐诚堂北翼") return 1;
  if (p.name === "乐诚堂南翼") return -1;
  return 0;
}

// The south wing faces north. Its projecting slabs shield the walk from
// the sky, leaving less reflected daylight than under the north wing.
const southShade = {
  soffit: 0x514e49,
  crossbeam: 0x625f59,
  reflection: new Vector4(0.006, 0.007, 0.007, 0.04),
  opacity: 0.91,
};
const northShade = {
  soffit: 0x76736e,
  crossbeam: 0x88847d,
  reflection: new Vector4(0.014, 0.017, 0.015, 0.11),
  opacity: 0.8,
};
export function galleryShade(side: number) {
  return side < 0 ? southShade : northShade;
}

const southGlass = new WeakMap<MeshPhongMaterial, MeshPhongMaterial>();
const northGlass = new WeakMap<MeshPhongMaterial, MeshPhongMaterial>();

export function galleryGlass(b: Builder, side: GallerySide) {
  const clear = b.lib.materials.clear;
  if (!(clear instanceof MeshPhongMaterial)) return "clear" as const;
  const cache = side < 0 ? southGlass : northGlass;
  const existing = cache.get(clear);
  if (existing) return existing;

  const finish = galleryShade(side);
  const shade = clear.clone();
  shade.emissive = clear.emissive;
  shade.customProgramCacheKey = () => clear.customProgramCacheKey() + ":gallery";
  shade.onBeforeCompile = (shader, renderer) => {
    clear.onBeforeCompile(shader, renderer);
    shader.uniforms.galleryReflection = { value: finish.reflection };
    shader.uniforms.galleryOpacity = { value: finish.opacity };
    // The room still sees the original translucent glass. The face under
    // the eave sees reflected light from the covered walk and less sky.
    const varying = "varying float vCourtFace;\n";
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\n vCourtFace = max(0.0, objectNormal.z);",
      );
    shader.fragmentShader =
      varying +
      "uniform vec4 galleryReflection;\nuniform float galleryOpacity;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 reflectedGallery = outgoingLight * galleryReflection.a + galleryReflection.rgb;
      outgoingLight = mix(outgoingLight, reflectedGallery + emissive * 0.63, vCourtFace);
      diffuseColor.a = mix(diffuseColor.a, galleryOpacity, vCourtFace);
      #include <opaque_fragment>
      `,
      );
  };
  cache.set(clear, shade);
  return shade;
}
