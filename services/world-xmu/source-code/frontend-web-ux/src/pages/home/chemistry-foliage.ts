import { MathUtils, Vector3, type Camera, type MeshLambertMaterial } from "three";
import { hallLocal, hallPoint, hallStairs } from "./chemistry-plan";
import { terrainHeight } from "./relief";

type Actor = { x: number; y: number; z: number };
let activeCamera: Camera | undefined;
let activeWeight = 0;
const feet = { value: new Vector3() };
const head = { value: new Vector3() };
const tread = { value: new Vector3() };
const stairLength = hallStairs.foot - hallStairs.landingFront;
const stairRun = stairLength / hallStairs.count;
const toe = hallPoint(0, hallStairs.foot);
const stairSlope = (hallStairs.top - terrainHeight(toe.x, toe.z)) / stairLength;

function sightWeight(u: number, v: number) {
  const smooth = MathUtils.smoothstep;
  const landing =
    smooth(v, -1.6, -0.45) *
    (1 - smooth(v, hallStairs.landingFront, hallStairs.landingFront + 0.7)) *
    (1 - smooth(Math.abs(u), 14, 18));
  const stairs =
    smooth(v, hallStairs.landingFront - 0.65, hallStairs.landingFront + 0.05) *
    (1 - smooth(v, hallStairs.foot, hallStairs.foot + 0.85)) *
    (1 - smooth(Math.abs(u), hallStairs.width / 2, hallStairs.width / 2 + 0.52));
  return Math.max(landing, stairs);
}

function viewRay(out: Vector3, camera: Camera, x: number, y: number, z: number) {
  out.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  const depth = -out.z;
  if (depth <= 0.25) return false;
  // Store perspective coordinates and reciprocal depth for ray interpolation.
  out.set(out.x / depth, out.y / depth, 1 / depth);
  return true;
}

// Call with the final camera for this frame. First person and photography
// omit the subject and use the same palms at their full density.
export function updateChemistryFoliage(camera: Camera, actor?: Actor) {
  activeCamera = undefined;
  if (!actor) return;
  const { x, y, z } = actor;
  const { u, v } = hallLocal(x, z);
  const weight = sightWeight(u, v);
  if (!weight) return;

  camera.updateMatrixWorld();
  if (!viewRay(feet.value, camera, x, y + 0.035, z)) return;
  if (!viewRay(head.value, camera, x, y + 1.83, z)) return;
  tread.value.copy(feet.value);
  if (v >= hallStairs.landingFront - 0.05 && v <= hallStairs.foot) {
    // Extend the clearance over two treads beyond the avatar. A rotated
    // camera can put either end of the staircase behind the avatar.
    const eye = hallLocal(camera.matrixWorld.elements[12]!, camera.matrixWorld.elements[14]!);
    const direction = Math.sign(v - eye.v);
    const nextV = MathUtils.clamp(
      v + direction * stairRun * 2,
      hallStairs.landingFront,
      hallStairs.foot,
    );
    const point = hallPoint(u, nextV);
    if (!viewRay(tread.value, camera, point.x, y - stairSlope * (nextV - v), point.z))
      tread.value.copy(feet.value);
  }
  activeCamera = camera;
  activeWeight = weight;
}

export function chemistryFoliageMaterial(material: MeshLambertMaterial) {
  const compileLeaves = material.onBeforeCompile;
  const renderLeaves = material.onBeforeRender;
  const enabled = { value: 0 };
  // Other render passes keep the fronds intact.
  material.onBeforeRender = (...args) => {
    renderLeaves.apply(material, args);
    enabled.value = args[2] === activeCamera ? activeWeight : 0;
  };
  const windProgram = material.customProgramCacheKey();
  material.customProgramCacheKey = () => windProgram + ":chemistry-stairs";
  material.onBeforeCompile = (shader, renderer) => {
    compileLeaves.call(material, shader, renderer);
    shader.uniforms.chemistryFoliageView = enabled;
    shader.uniforms.chemistryFoliageFeet = feet;
    shader.uniforms.chemistryFoliageHead = head;
    shader.uniforms.chemistryFoliageTread = tread;
    shader.fragmentShader =
      `uniform float chemistryFoliageView;
       uniform vec3 chemistryFoliageFeet, chemistryFoliageHead, chemistryFoliageTread;
       float chemistryLeafCover(vec2 leafRay, float leafDepth, vec3 lo, vec3 hi) {
         vec2 line = hi.xy - lo.xy;
         float t = clamp(dot(leafRay - lo.xy, line) / max(dot(line, line), 0.00001), 0.0, 1.0);
         vec3 ray = mix(lo, hi, t);
         float subjectDepth = 1.0 / ray.z;
         float offset = length(leafRay - ray.xy) * subjectDepth;
         float inFront = smoothstep(0.035, 0.24, subjectDepth - leafDepth);
         return inFront * (1.0 - smoothstep(0.37, 0.71, offset));
       }
      ` +
      shader.fragmentShader.replace(
        "#include <alphatest_fragment>",
        `#include <alphatest_fragment>
         if (chemistryFoliageView > 0.0) {
           float depth = max(0.001, vViewPosition.z);
           vec2 ray = -vViewPosition.xy / depth;
           float body = chemistryLeafCover(ray, depth, chemistryFoliageFeet, chemistryFoliageHead);
           float steps = chemistryLeafCover(ray, depth, chemistryFoliageFeet, chemistryFoliageTread);
           float coverage = chemistryFoliageView * max(body, steps);
           float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
           if (dither < coverage) discard;
         }
        `,
      );
  };
  return material;
}
