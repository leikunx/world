import * as T from "three";

// Width, length and full joint in metres, alternate course offset, then
// dry roughness, mineral contrast and variation from one slab to the next.
// Negative joint selects fitted flags, zero an unbroken bituminous surface.
// A negative offset rotates staggered courses across the plaza's east axis.
export const finishes = {
  paving: [0.6, 0.6, 0.0055, 0, 0.76, 1.0, 0.13],
  plaza: [0.6, 0.3, 0.006, -0.5, 0.69, 0.88, 0.135],
  path: [0.6, 0.3, 0.006, 0.5, 0.84, 1.15, 0.13],
  gallery: [0.45, 0.45, 0.004, 0, 0.65, 0.75, 0.08],
  floor: [0.6, 0.6, 0.003, 0, 0.48, 0.43, 0.055],
  flagstone: [0.6, 0.6, -1, 0, 0.73, 0.92, 0.066],
  asphalt: [1, 1, 0, 0, 0.93, 1.65, 0],
} as const;
type Finish = keyof typeof finishes;

const size = 256;
export function mineralField() {
  // Four linear channels share one mip chain. They encode fine mineral
  // flecks, two scales of periodic staining, and the uneven flagstone bed.
  const data = new Uint8Array(size * size * 4);
  let seed = 67901;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed >>> 24;
  }
  for (let i = 0; i < data.length; i += 4) data[i] = random();
  const value = (x: number, y: number) => data[(((y & 255) << 8) + (x & 255)) * 4]!;
  function patch(x: number, y: number, step: number) {
    const x0 = x - (x % step),
      y0 = y - (y % step);
    const u = (x - x0) / step,
      v = (y - y0) / step;
    const x1 = x0 + step,
      y1 = y0 + step;
    return (
      ((1 - u) * value(x0, y0) + u * value(x1, y0)) * (1 - v) +
      ((1 - u) * value(x0, y1) + u * value(x1, y1)) * v
    );
  }

  // Jitter a four-by-four periodic lattice. The next ring of seeds outside
  // the tile uses the same offsets so joints continue across the wrap.
  const sx = new Float32Array(16),
    sy = new Float32Array(16);
  for (let i = 0; i < 16; i++) {
    sx[i] = 13 + random() * 0.15;
    sy[i] = 13 + random() * 0.15;
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      data[i + 1] = patch(x, y, 4);
      data[i + 2] = patch(x, y, 16) * 0.57 + patch(x, y, 64) * 0.43;
      let best = Infinity,
        second = Infinity,
        id = 0;
      for (let j = (y >> 6) - 1; j <= (y >> 6) + 1; j++)
        for (let k = (x >> 6) - 1; k <= (x >> 6) + 1; k++) {
          const s = (j & 3) * 4 + (k & 3);
          const dx = x - 64 * k - sx[s]!,
            dy = y - 64 * j - sy[s]!;
          const d = dx * dx + dy * dy;
          if (d < best) {
            second = best;
            best = d;
            id = s;
          } else if (d < second) second = d;
        }
      // Distance to the perpendicular bisector in pixels. Preserve a range
      // above the seam for each slab's stable variation in tone.
      const bevel = Math.min(1, (second - best) / 164);
      data[i + 3] = Math.round(20 + bevel * (183 + sx[id]!));
    }
  const map = new T.DataTexture(data, size, size, T.RGBAFormat);
  map.name = "明德 · 石材颗粒与拼缝";
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Coordinates are in metres within the campus, shared by touching slabs.
// For vertical risers, use the upright axis instead of stretching a tread.
const projection = /* glsl */ `
  #include <uv_vertex>
  vec3 pavePoint = position;
  vec3 paveFace = normal;
  #ifdef USE_INSTANCING
    pavePoint = (instanceMatrix * vec4(position, 1.0)).xyz;
    mat3 m = mat3(instanceMatrix);
    vec3 d = vec3(dot(m[0],m[0]), dot(m[1],m[1]), dot(m[2],m[2]));
    paveFace = m * (normal / max(d,vec3(1e-12)));
  #endif
  vec3 basis = abs(paveFace);
  vMapUv = basis.y > max(basis.x,basis.z) ? pavePoint.xz
      : (basis.x > basis.z ? pavePoint.zy : pavePoint.xy);
`;
const surface = /* glsl */ `
  vec2 pos = vMapUv;
  vec2 pixel = max(fwidth(pos), vec2(0.0001));
  float footprint = max(pixel.x,pixel.y);
  vec4 fines = texture2D(map,mat2(0.84,0.91,-0.91,0.84)*pos);
  vec4 patina = texture2D(map,mat2(0.067,-0.033,0.033,0.067)*pos);
  vec2 bed = tile.z < 0.0 ? mat2(0.89,0.28,-0.28,0.89)*pos + (patina.bg-0.5)*0.22 : pos;
  vec4 body = texture2D(map,bed/2.4);
  float fleck = (fines.r-0.5)*0.32 + (fines.g-0.5)*0.11 + (body.r-0.5)*0.18;
  float mottling = (body.g-0.5)*0.078 + (body.b-0.5)*0.095;
  float weather = (patina.b-0.5)*0.12 + (patina.g-0.5)*0.074;
  float seam = 0.0, soil = 0.0, course = 0.0;
  if (tile.z > 0.0) {
    vec2 field = pos + vec2(0.0,34.0);
    if (tile.w < 0.0) {
      field = field.yx;
      pixel = pixel.yx;
    }
    vec2 coord = field/tile.xy;
    coord.x += mod(floor(coord.y),2.0)*abs(tile.w);
    vec2 cell = floor(coord);
    vec3 tint = fract(cell.xyx*vec3(0.1031,0.1030,0.0973));
    tint += dot(tint,tint.yzx + 33.33);
    course = fract((tint.x + tint.y)*tint.z)-0.5;
    vec2 edge = (0.5-abs(fract(coord)-0.5))*tile.xy;
    float joint = tile.z*(0.94+0.19*fines.g+0.09*body.g);
    // Integrate the groove over the pixel's footprint. A narrow joint
    // still darkens a foreshortened pixel in proportion to its coverage.
    vec2 coverage = clamp((0.5*(pixel+joint)-edge)/pixel,vec2(0.0),min(vec2(1.0),joint/pixel));
    seam = max(coverage.x,coverage.y);
    soil = 1.0 - smoothstep(0.0,0.026,min(edge.x,edge.y));
    float level = 1.0-smoothstep(0.052,0.21,footprint);
    course *= level;
    soil *= level;
    seam = mix(joint*(1.0/tile.x+1.0/tile.y),seam,level);
  } else if (tile.z < 0.0) {
    // The sheltered paving has close, worn joints. Keep the stone
    // boundaries faint in colour and in the reflected light.
    seam = 0.18*(1.0 - smoothstep(0.14,0.82,body.a));
    soil = 0.31*(1.0 - smoothstep(0.5,0.9,body.a));
    course = clamp((body.a-0.88)*6.0,-0.5,0.5);
    diffuseColor.rgb *= vec3(1.01,0.925,0.79);
  }
  float textureGain = mineral.x;
  float stone = course*mineral.y + (fleck+mottling+weather)*textureGain;
  vec3 oxide = vec3(0.105,0.061,-0.028)*(body.b+patina.g-1.0);
  diffuseColor.rgb *= max(vec3(0.2), vec3(0.885+stone)+oxide*textureGain);
  diffuseColor.rgb *= (1.0-0.37*seam-0.064*soil);
  float relief = (fleck*0.00076+mottling*0.0057)*textureGain - 0.0014*seam;
`;

export function pavements() {
  const map = mineralField();
  function create(name: Finish) {
    const [w, h, joint, offset, roughness, grain, variation] = finishes[name];
    const mat = new T.MeshStandardMaterial({ map, roughness, metalness: 0 });
    mat.name = name;
    mat.customProgramCacheKey = () => "mingde-pavement-v1";
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.tile = { value: new T.Vector4(w, h, joint, offset) };
      shader.uniforms.mineral = { value: new T.Vector2(grain, variation) };
      shader.vertexShader = shader.vertexShader.replace("#include <uv_vertex>", projection);
      shader.fragmentShader =
        "uniform vec4 tile;\nuniform vec2 mineral;\n" +
        shader.fragmentShader
          .replace("#include <map_fragment>", surface)
          .replace(
            "#include <roughnessmap_fragment>",
            `
          #include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor + 0.17*seam + textureGain*(0.12*fleck+0.27*weather),0.36,1.0);
        `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
          #include <normal_fragment_maps>
          // Recover the height gradient in view space from screen-space
          // derivatives. Diffuse and glossy response share the same joints.
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 tangent = cross(py,normal);
          vec3 gradient = (tangent*dFdx(relief)+cross(normal,px)*dFdy(relief))
            / max(1e-10,dot(px,tangent));
          normal = normalize(normal - clamp(gradient,vec3(-0.32),vec3(0.32)));
        `,
          );
    };
    return mat;
  }
  return {
    paving: create("paving"),
    plaza: create("plaza"),
    path: create("path"),
    gallery: create("gallery"),
    floor: create("floor"),
    flagstone: create("flagstone"),
    asphalt: create("asphalt"),
  };
}
export function configurePaving(mats: ReturnType<typeof pavements>, maxAnisotropy: number) {
  const field = mats.paving.map!;
  field.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
}
