import { MeshPhongMaterial } from "three";
import { laterBend } from "./edition";
import type { Builder } from "./kit";
import { chengSouth, wall } from "./school-plan";

const exteriorGlass = new WeakMap<MeshPhongMaterial, MeshPhongMaterial>();

export function chengdeCasementGlass(b: Builder, x: number, z: number) {
  // The classroom and landing casements share this south-facing wall plane.
  if (
    !laterBend ||
    z !== chengSouth.back + wall / 2 ||
    x <= chengSouth.left ||
    x >= chengSouth.right
  )
    return "clear" as const;

  const clear = b.lib.materials.clear;
  if (!(clear instanceof MeshPhongMaterial)) return "clear" as const;
  const cached = exteriorGlass.get(clear);
  if (cached) return cached;

  const glass = clear.clone();
  glass.emissive = clear.emissive;
  glass.customProgramCacheKey = () => clear.customProgramCacheKey() + ":chengde-south";
  glass.onBeforeCompile = (shader, renderer) => {
    clear.onBeforeCompile(shader, renderer);
    const varying = "varying float vChengdeExterior;\n";
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\n vChengdeExterior = max(0.0, objectNormal.z);",
      );
    // The bridge and pavilion photos show a dark exterior reflection. The
    // room and landing still see the original clear pane on the reverse face.
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 chengdeReflection = outgoingLight * 0.11 + vec3(0.014, 0.018, 0.021) + emissive * 0.55;
      outgoingLight = mix(outgoingLight, chengdeReflection, vChengdeExterior);
      diffuseColor.a = mix(diffuseColor.a, 0.88, vChengdeExterior);
      #include <opaque_fragment>
      `,
      );
  };
  exteriorGlass.set(clear, glass);
  return glass;
}
