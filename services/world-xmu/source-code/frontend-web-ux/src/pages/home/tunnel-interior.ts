import * as T from "three";
import type { Campus } from "./campus";
import { noise } from "./noise";

const vertexShader = `
  varying vec3 lining, world;
  void main() {
    lining = position;
    vec4 p = vec4(position, 1.);
    #ifdef USE_INSTANCING
      lining.z *= sign(instanceMatrix[3].z);
      p = instanceMatrix * p;
    #endif
    world = (modelMatrix * p).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
  }
`;

const tunnelLight = `
  varying vec3 lining, world;
  uniform sampler2D grain;
  uniform float pitch, halfLength;
  uniform mat4 modelMatrix;
  float n(vec2 p) { return texture2D(grain, p).r - .5; }
  float pool(float x) {
    float lamp = abs(fract(x / pitch) - .5) * pitch;
    return exp(-lamp * lamp * .92);
  }
  vec3 depthColour(vec3 col, float x) {
    float end = min(x, halfLength * 2. - x);
    float day = 1. - smoothstep(0., 8., end);
    float range = length(cameraPosition - world);
    vec3 offset = cameraPosition - modelMatrix[3].xyz;
    float outside = smoothstep(halfLength - 2., halfLength + 5., abs(dot(offset, modelMatrix[0].xyz)));
    col *= .98 + .54 * day;
    col = mix(col, vec3(.14, .155, .16), smoothstep(36., 180., range) * .68);
    return col * (1. - .88 * outside * smoothstep(-1., 6., end)) * (1. - .47 * outside);
  }
`;

function finish(length: number, pitch: number, fragment: string) {
  return new T.ShaderMaterial({
    uniforms: {
      grain: { value: noise },
      pitch: { value: pitch },
      halfLength: { value: length / 2 },
    },
    vertexShader,
    fragmentShader: tunnelLight + fragment,
  });
}

export function tunnelVaultMaterial(length: number, pitch: number) {
  return finish(
    length,
    pitch,
    `
    void main() {
      float x = lining.x + halfLength;
      float h = lining.y;
      float across = abs(lining.z);
      float lamp = pool(x);
      vec2 q = vec2(x, h + lining.z);
      float mottling = n(q * .012) * .18 + n(q * .075) * .13 + n(q * .52) * .09;
      vec3 col;
      if (h < .02 && across < 3.9999) {
        // Broken contraction joints and darker patches along the shoulders.
        vec2 road = vec2(x, lining.z);
        float asphaltVariation = n(road * vec2(.018, .075)) + .58 * n(road * .145);
        float shifted = x + .12 * n(road * vec2(.1, .21));
        float groove = abs(fract(shifted / 4.83) - .5) * 4.83;
        float joint = 1. - smoothstep(.009, .026 + fwidth(x) * .24, groove);
        joint *= 1. - smoothstep(.06, .54, fwidth(x));
        float shoulder = smoothstep(2.41, 3.49, across);
        col = vec3(.172, .160, .141) * (.74 + .16 * lamp + mottling + .19 * asphaltVariation);
        col *= (1. - .46 * joint) * (1. - .45 * shoulder);
        float paint = 1. - smoothstep(.037, .067 + fwidth(lining.z) * .38, across + n(road * .21) * .014);
        vec3 ink = mix(vec3(.62, .51, .20), vec3(.70, .68, .62), step(.55, fract(x * .14)));
        col = mix(col, ink, paint * (.68 + .18 * n(road * vec2(.34, 1.2)) + .12 * lamp));
      } else if (h < 2.37) {
        // Abraded plaster shows through the gaps between the existing murals.
        float streak = n(vec2(.16 * x + .028 * h, .015 * h + lining.z * .1));
        float damp = 1. - smoothstep(.09, .76, h + .44 * streak + 1.04 * mottling);
        float scar = smoothstep(.24, .46, n(q * vec2(.062, .18))) * (1. - smoothstep(.51, 1.48, h));
        float flecks = smoothstep(.34, .49, n(q * vec2(.42, .37))) * smoothstep(.27, .52, h) *
          (1. - smoothstep(.7, 1.42, h));
        float seams = abs(fract((x + .23 * lining.z) / 6.8) - .5);
        float repair = smoothstep(.018, .055, seams);
        col = mix(vec3(.60, .576, .521), vec3(.66, .635, .578), repair);
        float wallLight = .5 - .5 * cos(6.2831853 * x / pitch);
        col *= (.78 + .14 * wallLight + mottling) * (1. - .44 * damp - .13 * scar - .14 * flecks);
      } else {
        // The two sides of the vault catch the lamps while the central
        // cable tray leaves a wide band of shadow at the crown.
        float wash = smoothstep(.48, .97, across);
        float shoulder = smoothstep(2.58, 4.39, h);
        float lobe = exp(-1.24 * (across - 1.25) * (across - 1.25));
        col = mix(vec3(.122, .135, .149), vec3(.344, .375, .404), wash);
        col *= .84 + mottling + .13 * shoulder;
        col += vec3(.19, .225, .255) * lamp * lobe * wash;
        col += vec3(.044, .05, .053) * lamp * shoulder * wash;
      }
      col = depthColour(col, x);
      gl_FragColor = vec4(max(col, vec3(.001)), 1.);
      #include <colorspace_fragment>
    }`,
  );
}

function kerbMaterial(length: number, pitch: number) {
  return finish(
    length,
    pitch,
    `
    void main() {
      float x = lining.x + halfLength;
      vec2 q = vec2(x, lining.z + lining.y * .74);
      float grit = n(q * .7) * .24 + n(q * .023) * .28;
      float groove = abs(fract(x / 1.34) - .5) * 1.34;
      float joint = 1. - smoothstep(.007, .023 + fwidth(x) * .19, groove);
      joint *= 1. - smoothstep(.1, .55, fwidth(x));
      float index = mod(floor(x / (pitch * .25)), 2.);
      float paint = 1. - smoothstep(.14, .4, fwidth(x));
      vec3 lip = mix(vec3(.147, .118, .073), mix(vec3(.042, .045, .045), vec3(.49, .331, .079), index), paint);
      vec3 cover = vec3(.239, .219, .181) * (1. - .46 * joint);
      float top = step(.073, lining.y);
      float damp = smoothstep(.065, .254, lining.z) * top;
      vec3 col = mix(lip, cover, top) * (.79 + .21 * pool(x) + grit) * (1. - damp * .3);
      gl_FragColor = vec4(max(depthColour(col, x), vec3(.001)), 1.);
      #include <colorspace_fragment>
    }`,
  );
}

// The source model supplies the shell, original fixtures and raised gutter.
// Layer the runtime lining over them without changing any walkable surface.
export function tunnelEquipment(c: Campus, length: number, pitch: number) {
  if (c.scene.userData.recordLot || c.scene.userData.localSurvey) return;
  const root = new T.Group();
  const at = c.project(0, 0);
  root.name = "芙蓉隧道灯架和路缘";
  root.position.set(at.x, c.base!, at.z);
  root.rotation.y = c.axis;

  const count = Math.round(length / pitch);
  const lens = new T.InstancedMesh(
    new T.BoxGeometry(0.88, 0.06, 0.23),
    new T.MeshBasicMaterial({ color: "#f2f6ff", fog: false }),
    count,
  );
  const steel = new T.MeshLambertMaterial();
  const rack = new T.InstancedMesh(new T.BoxGeometry(), steel, count * 3 + 2);
  const pose = new T.Object3D();
  const colour = new T.Color();
  const transform = new T.Matrix4();
  let rackIndex = 0;
  function piece(x: number, y: number, z: number, w: number, h: number, d: number, tint: string) {
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    pose.updateMatrix();
    rack.setMatrixAt(rackIndex, pose.matrix);
    rack.setColorAt(rackIndex++, colour.set(tint));
  }
  for (const side of [-1, 1]) piece(0, 4.52, side * 0.362, length - 0.64, 0.072, 0.305, "#40464c");
  for (let i = 0; i < count; i++) {
    const x = -length / 2 + (i + 0.5) * pitch;
    lens.setMatrixAt(i, transform.makeTranslation(x, 4.214, 0));
    piece(x + 0.67, 4.385, 0, 0.049, 0.046, 1.94, "#3e4045");
    for (const side of [-1, 1]) piece(x + 0.67, 4.51, side * 0.889, 0.038, 0.257, 0.039, "#505457");
  }

  const cylinder = new T.CylinderGeometry(0.033, 0.033, length - 0.74, 8).rotateZ(Math.PI / 2);
  const pipe = new T.InstancedMesh(cylinder, steel, 3);
  for (const [i, z, tint] of [
    [0, 0.421, "#a34634"],
    [1, 0.538, "#87382a"],
    [2, -0.456, "#535861"],
  ] as const) {
    pipe.setMatrixAt(i, transform.makeTranslation(0, 4.332, z));
    pipe.setColorAt(i, colour.set(tint));
  }

  const kerbs = new T.InstancedMesh(
    new T.BoxGeometry(length - 0.68, 0.15, 0.55),
    kerbMaterial(length, pitch),
    2,
  );
  for (const [i, side] of [
    [0, -1],
    [1, 1],
  ] as const)
    kerbs.setMatrixAt(i, transform.makeTranslation(0, 0.079, side * 3.724));
  lens.name = "隧道灯列";
  rack.name = "冠部线槽和横撑";
  pipe.name = "冠部纵向管线";
  kerbs.name = "墙脚排水沟缘石";
  for (const mesh of [lens, rack, pipe, kerbs]) mesh.computeBoundingBox();
  root.add(lens, rack, pipe, kerbs);
  c.scene.add(root);
}
