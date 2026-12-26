import { Color, Vector3, Vector4, type MeshStandardMaterial } from "three";

// 002, 俯25. The photograph shows a broad pale inlay within the darker
// square field. Radii are estimated from its span relative to the square.
export const forecourtSeal = {
  x: 117,
  z: -34,
  tint: 0x9ea5a4,
} as const;
const inlay = new Vector4(forecourtSeal.x, forecourtSeal.z, 3.66, 4.55);
const stone = new Color(forecourtSeal.tint);
const pale = new Color(0xd7d9d4);
const inlayGain = new Vector3(pale.r / stone.r, pale.g / stone.g, pale.b / stone.b);

export function forecourtPaving(base: MeshStandardMaterial) {
  const material = base.clone();
  material.customProgramCacheKey = () => base.customProgramCacheKey() + "-forecourt";
  material.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    shader.uniforms.forecourtInlay = { value: inlay };
    shader.uniforms.forecourtInlayGain = { value: inlayGain };
    // Change only the stone tint so the same mineral grain and joints
    // continue across the inlay on the original slab.
    shader.fragmentShader =
      "uniform vec4 forecourtInlay;\nuniform vec3 forecourtInlayGain;\n" +
      shader.fragmentShader.replace(
        "vec2 pos = vMapUv;",
        `vec2 pos = vMapUv;
  float radius = distance(pos, forecourtInlay.xy);
  float feather = max(fwidth(radius), 0.001);
  float inner = clamp((radius - forecourtInlay.z) / feather + 0.5, 0.0, 1.0);
  float outer = clamp((radius - forecourtInlay.w) / feather + 0.5, 0.0, 1.0);
  diffuseColor.rgb *= mix(vec3(1.0), forecourtInlayGain, inner - outer);`,
      );
  };
  return material;
}
