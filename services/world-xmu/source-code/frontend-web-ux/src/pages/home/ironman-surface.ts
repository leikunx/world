import * as T from "three";
import { shellMaterials } from "./ironman-motion";
import { skinDetail } from "./ironman-skin";

// Softboxes above the horizon, a cool ceiling and a warm reflected ground.
// Supply an environment to this character only. The campus renderer owns
// scene lighting; the studio uses its own PMREM.
export function reflection() {
  const width = 256,
    height = 128;
  const data = new Uint16Array(width * height * 4);
  const half = T.DataUtils.toHalfFloat;
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const u = i / width,
        v = j / height;
      const band = (c: number, w: number) => Math.exp(-(((u - c) / w) ** 8));
      const horizon = Math.exp(-(((v - 0.52) / 0.049) ** 2));
      const sky = T.MathUtils.smoothstep(v, 0.45, 0.84);
      const slit =
        (band(0.08, 0.016) + band(0.44, 0.01) + band(0.83, 0.025)) *
        Math.exp(-(((v - 0.62) / 0.18) ** 8));
      const panel = (band(0.2, 0.07) + band(0.632, 0.08)) * Math.exp(-(((v - 0.744) / 0.069) ** 6));
      const tint = 0.057 + 0.32 * sky + 0.47 * horizon;
      const k = (j * width + i) * 4;
      data[k] = half(tint + slit * 3.1 + panel * 4.2);
      data[k + 1] = half(tint * 0.93 + sky * 0.086 + slit * 3.85 + panel * 3.9);
      data[k + 2] = half(tint * 0.91 + sky * 0.15 + slit * 5.0 + panel * 3.35);
      data[k + 3] = half(1);
    }
  const env = new T.DataTexture(data, width, height, T.RGBAFormat, T.HalfFloatType);
  env.mapping = T.EquirectangularReflectionMapping;
  env.magFilter = env.minFilter = T.LinearFilter;
  env.needsUpdate = true;
  return env;
}

// Vertex UV.x stores anatomical propagation time, common to both surfaces.
// The material phase uses undeformed positions for noise that stays attached
// to a swinging arm. Use the same test for depth and for highlight passes.
function reveal(material: T.Material, frame: T.IUniform<number>, armor: boolean, depth = false) {
  const previous = material.onBeforeCompile.bind(material);
  const key = material.name === "Skin" ? material.customProgramCacheKey() : "";
  material.customProgramCacheKey = () => "iron-flex-4-" + Number(armor) + Number(depth) + key;
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    shader.uniforms.imFrame = frame;
    shader.vertexShader =
      "varying vec4 imVertex;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nimVertex=vec4(position,uv.x*72.0);",
      );
    shader.fragmentShader =
      "uniform float imFrame;\nvarying vec4 imVertex;\n" +
      shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\n" +
          "vec3 hashP=fract(floor(imVertex.xyz*385.)*vec3(.1031,.1030,.0973));\n" +
          "hashP += dot(hashP,hashP.yzx+33.33);\n" +
          "float dust=fract((hashP.x+hashP.y)*hashP.z);\n" +
          "float advance=imFrame-imVertex.w+1.46*(dust-.5);\n" +
          (armor ? "if(advance<-.17)discard;\n" : "if(advance>.33)discard;\n"),
      );
    if (!depth)
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "float rim = 1.-smoothstep(.05,1.68,abs(advance));\n" +
          "outgoingLight=mix(outgoingLight,vec3(.65,.85,1.)*(.085+pow(dust,3.)*3.1),rim);\n" +
          "#include <opaque_fragment>",
      );
  };
}

export function suitLighting(material: T.MeshStandardMaterial, env?: T.Texture) {
  if (env) {
    material.envMap = env;
    material.envMapIntensity = shellMaterials.has(material.name) ? 1.12 : 0.38;
  }
  if (material.name === "Emitter") material.emissiveIntensity = 2.7;
  if (material.name === "Skin") skinDetail(material);
}

type Segment = {
  mesh: T.SkinnedMesh;
  armor: boolean;
  depth: T.MeshDepthMaterial;
  original: T.MeshStandardMaterial;
  originalDepth: T.Material | undefined;
};
type Speck = { mesh: T.SkinnedMesh; vertex: number; t: number; seed: number };

export function armorSurface(body: T.Object3D, studio = false) {
  const clock = { value: 17 };
  const segments: Segment[] = [];
  const bins: Speck[][] = Array.from({ length: 73 }, () => []);
  const env = studio ? undefined : reflection();
  const owned: T.Material[] = [];
  body.traverse((child) => {
    if (!(child instanceof T.SkinnedMesh) || !(child.material instanceof T.MeshStandardMaterial))
      return;
    // Network costumes share source materials. A change of form must affect one peer.
    const original = child.material;
    const originalDepth = child.customDepthMaterial;
    const material = (child.material = original.clone() as T.MeshStandardMaterial);
    owned.push(material);
    const armor = shellMaterials.has(material.name);
    suitLighting(material, env);
    const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
    reveal(material, clock, armor);
    reveal(depth, clock, armor, true);
    child.customDepthMaterial = depth;
    child.frustumCulled = false;
    segments.push({ mesh: child, armor, depth, original, originalDepth });
    if (!armor) return;
    const uv = child.geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i += 3) {
      const t = uv.getX(i) * 72;
      bins[Math.floor(t)]!.push({ mesh: child, vertex: i, t, seed: (i * 17.47) % 6.283 });
    }
  });
  // Flakes sample a narrow moving band of the actual skinned panels.
  const grains = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xe0f7ff, toneMapped: false }),
    440,
  );
  grains.instanceMatrix.setUsage(T.DynamicDrawUsage);
  grains.visible = false;
  grains.frustumCulled = false;
  body.add(grains);
  const position = new T.Vector3(),
    normal = new T.Vector3(),
    m = new T.Matrix4(),
    inv = new T.Matrix4();
  let last = -1;
  function show(frame: number, cockpit = false, finely = true) {
    if (last === frame && (frame <= 17 || frame >= 72) && !cockpit) return;
    last = cockpit ? -1 : frame;
    clock.value = frame;
    for (const { mesh, armor } of segments) {
      const visible = armor ? frame >= 25.1 : frame < 71;
      mesh.visible = visible && (!cockpit || !!mesh.geometry.index?.count);
    }
    const count = finely ? 440 : 152;
    grains.visible = !cockpit && frame >= 25.1 && frame < 70;
    if (!grains.visible) return;
    body.updateWorldMatrix(true, true);
    inv.copy(body.matrixWorld).invert();
    let n = 0;
    for (let k = Math.floor(frame) - 2; k <= Math.min(72, Math.ceil(frame) + 2); k++) {
      const pool = bins[k]!;
      const step = Math.max(1, Math.floor((pool.length * 3) / count));
      for (let j = 0; j < pool.length && n < count; j += step) {
        const { mesh, vertex, t, seed } = pool[j]!;
        const band = 1 - Math.abs(frame - t) / 1.94;
        if (band <= 0) continue;
        position.fromBufferAttribute(mesh.geometry.getAttribute("position"), vertex);
        normal.fromBufferAttribute(mesh.geometry.getAttribute("normal"), vertex);
        position.addScaledVector(normal, (0.004 + 0.022 * Math.abs(Math.sin(seed * 3))) * band);
        mesh.applyBoneTransform(vertex, position).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
        const size = (0.0021 + 0.0028 * Math.abs(Math.sin(seed + frame * 1.3))) * band;
        m.makeScale(size, size * 1.37, size).setPosition(position);
        grains.setMatrixAt(n++, m);
      }
    }
    grains.count = n;
    grains.instanceMatrix.needsUpdate = true;
  }
  function dispose() {
    // The caller retains the original rig. Release only the per-instance
    // shader copies here, then return ownership of the source materials.
    for (const { mesh, depth, original, originalDepth } of segments) {
      mesh.material = original;
      mesh.customDepthMaterial = originalDepth;
      depth.dispose();
    }
    for (const mat of owned) mat.dispose();
    env?.dispose();
    grains.removeFromParent();
    grains.dispose();
    grains.material.dispose();
    grains.geometry.dispose();
  }
  return { show, dispose };
}
