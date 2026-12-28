import { MeshPhongMaterial, Vector2, Vector3, Vector4, type Texture } from "three";
import { artCorner, squarePaving } from "./arts-square-plan";
import type { Builder, Library } from "./kit";

export const artReflectionTreeLimit = 12;
function reflectionUniforms() {
  return {
    artsDaylight: { value: 1 },
    artsAtlasReady: { value: 0 },
    artsAtlas: { value: null as Texture | null },
    artsCorner: { value: new Vector2(artCorner.x, artCorner.z) },
    artsPaving: {
      value: new Vector4(
        squarePaving.x,
        squarePaving.z,
        squarePaving.width / 2,
        squarePaving.depth / 2,
      ),
    },
    artsGrid: { value: new Vector2() },
    artsTreeCount: { value: 0 },
    artsTrees: { value: Array.from({ length: artReflectionTreeLimit }, () => new Vector4()) },
    artsPlanes: { value: Array.from({ length: artReflectionTreeLimit }, () => new Vector3()) },
  };
}
const captures = new WeakMap<Library, ReturnType<typeof reflectionUniforms>>();

export function artReflectionUniforms(lib: Library) {
  return captures.get(lib);
}

export function artEntranceFinishes(b: Builder) {
  const original = b.lib.materials.foyerPane;
  if (!(original instanceof MeshPhongMaterial))
    return { glass: "foyerPane", steel: "plain" } as const;

  const glass = original.clone();
  const steel = new MeshPhongMaterial({ name: "artsStainless", specular: 0xb2bbc0, shininess: 58 });
  const uniforms = reflectionUniforms();
  captures.set(b.lib, uniforms);

  glass.customProgramCacheKey = () => original.customProgramCacheKey() + ":arts-tree-reflection";
  glass.onBeforeRender = steel.onBeforeRender = (_renderer, scene) => {
    uniforms.artsDaylight.value = scene.userData.dusk ? 0 : 1;
  };
  glass.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader =
      forecourtShader +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        vec3 panePoint = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz;
        vec3 paneNormal = inverseTransformDirection(normal, viewMatrix);
        // The inner faces and the swung-open door leaves use the original glass.
        float exterior = smoothstep(.7, .96, dot(paneNormal.xz, normalize(panePoint.xz - artsCorner)));
        if (exterior > 0.) {
          vec3 forecourt = artsReflection(panePoint, reflected);
          outgoingLight = mix(outgoingLight, forecourt, exterior * (.81 + .16 * rim));
        }
        #include <opaque_fragment>
        `,
      );
  };

  steel.customProgramCacheKey = () => "arts-stainless";
  steel.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader =
      forecourtShader +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        vec3 point = cameraPosition - (vec4(vViewPosition, 0.) * viewMatrix).xyz;
        vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float skyBand = smoothstep(-.27, .24, ray.y);
        vec3 low = mix(vec3(.09, .075, .065), vec3(.108, .124, .142), artsDaylight);
        vec3 high = mix(vec3(.46, .29, .17), vec3(.67, .75, .82), artsDaylight);
        vec3 reflectedSteel = mix(mix(low, high, skyBand), artsReflection(point, ray), .27);
        outgoingLight = outgoingLight * .25 + reflectedSteel * diffuseColor.rgb * .97;
        #include <opaque_fragment>
        `,
      );
  };
  return { glass, steel };
}

const forecourtShader = `
  uniform float artsDaylight, artsAtlasReady;
  uniform int artsTreeCount;
  uniform vec2 artsCorner, artsGrid;
  uniform sampler2D artsAtlas;
  uniform vec4 artsPaving, artsTrees[${artReflectionTreeLimit}];
  uniform vec3 artsPlanes[${artReflectionTreeLimit}];

  vec4 artsCanopy(vec3 point, vec3 ray) {
    vec4 closest = vec4(0.);
    float distance = 52.;
    if (artsAtlasReady < .5) return closest;
    for (int i = 0; i < ${artReflectionTreeLimit}; i++) {
      if (i >= artsTreeCount) break;
      vec4 tree = artsTrees[i];
      vec3 plane = artsPlanes[i];
      float slope = dot(ray.xz, plane.xy);
      if (abs(slope) < .08) continue;
      vec3 toTree = tree.xyz - point;
      float travel = dot(toTree.xz, plane.xy) / slope;
      if (travel <= .1 || travel >= distance) continue;
      vec3 offset = travel * ray - toTree;
      vec2 uv = vec2(dot(offset.xz, vec2(plane.y, -plane.x)) * tree.w, offset.y * plane.z);
      if (max(abs(uv.x), abs(uv.y)) >= .49) continue;
      vec2 cell = vec2(float(i % 4), float(i / 4));
      vec4 crown = texture2D(artsAtlas, (cell + uv + .5) * artsGrid);
      if (crown.a < .06) continue;
      closest = crown;
      distance = travel;
    }
    return closest;
  }

  vec3 artsReflection(vec3 point, vec3 ray) {
    float horizon = smoothstep(-.11, .16, ray.y);
    vec3 daySky = mix(vec3(.52, .66, .77), vec3(.12, .29, .51), clamp(ray.y * 1.35, 0., 1.));
    vec3 sunset = mix(vec3(.58, .26, .13), vec3(.10, .12, .23), clamp(ray.y * 1.5, 0., 1.));
    float groundTravel = (point.y - ${squarePaving.top}) / max(.015, -ray.y);
    vec2 edge = abs(point.xz + ray.xz * groundTravel - artsPaving.xy) - artsPaving.zw;
    float paving = (1. - smoothstep(-.4, .6, max(edge.x, edge.y))) * step(0., -ray.y);
    vec3 ground = mix(vec3(.15, .16, .15), vec3(.4, .38, .34), paving);
    vec3 reflectedYard = mix(ground * mix(.35, 1., artsDaylight), mix(sunset, daySky, artsDaylight), horizon);
    vec4 crown = artsCanopy(point, ray);
    return reflectedYard * (1. - crown.a) + crown.rgb * mix(.27, .87, artsDaylight);
  }
`;
