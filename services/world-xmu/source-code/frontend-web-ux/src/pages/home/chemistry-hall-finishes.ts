import { BoxGeometry, Mesh, MeshBasicMaterial, MeshPhongMaterial, PlaneGeometry } from "three";
import { masonry } from "./atmosphere";
import type { Campus } from "./campus";
import { hallKey, hallName } from "./chemistry-plan";
import { daylight, surroundings } from "./daylight";
import { studyLight } from "./light-study";

const plaster = masonry();
plaster.userData.surface = "plaster";
plaster.customProgramCacheKey = () => "chemistry-hall-plaster";

export const hallPlaster = new BoxGeometry();
hallPlaster.userData.finish = plaster;

// The hall stays closed. An opaque surface reflects the sky over the dark
// backing, leaving the existing frames and pulls in front of each pane.
const glazing = new MeshPhongMaterial({
  shininess: 48,
  specular: "#374d56",
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -2,
});
glazing.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, daylight, { nightWeight: studyLight.nightWeight });
  shader.vertexShader = `varying vec2 pane;\n${shader.vertexShader}`.replace(
    "#include <begin_vertex>",
    "#include <begin_vertex>\npane = uv;",
  );
  shader.fragmentShader =
    `varying vec2 pane; uniform float nightWeight;\n${surroundings}` +
    shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
    vec3 eye = normalize(vViewPosition);
    vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
    float rim = pow(1. - clamp(dot(eye, normal), 0., 1.), 3.);
    float horizon = smoothstep(-.22, .35, ray.y);
    vec3 sky = skyColor(ray, vec3(.18, .31, .40));
    vec3 dayReflection = mix(vec3(.043, .063, .057), min(sky, vec3(.44, .58, .68)), horizon);
    vec3 nightReflection = mix(vec3(.012, .019, .023), vec3(.042, .067, .097), horizon);
    vec3 reflection = mix(dayReflection, nightReflection, nightWeight);
    vec2 edge = min(pane, 1. - pane);
    float gasket = smoothstep(.002, .019, min(edge.x, edge.y));
    outgoingLight = mix(outgoingLight * .74, reflection, .39 + .36 * rim);
    outgoingLight *= mix(.59, 1., gasket);
    #include <opaque_fragment>
      `,
    );
};

export const hallGlazing = new PlaneGeometry();
hallGlazing.userData.finish = glazing;

export function hallDisplay(c: Campus, y: number, width: number) {
  c.box(0, y, 0.2, width, 0.59, 0.085, "#70352f");
  c.box(0, y, 0.262, width - 0.12, 0.47, 0.041, "#421b1b");
  const name = `${hallKey}-led`;
  const nextChild = c.scene.children.length;
  c.sign(hallName, 0, y, 0.29, 6.24, 0.44, "transparent", "#ff9a52", 0, name);
  const sign = c.scene.children[nextChild];
  if (
    !(sign instanceof Mesh) ||
    sign.name !== name ||
    !(sign.material instanceof MeshBasicMaterial)
  )
    return;

  // Keep the shared lazy lettering texture. Fade the diode pattern as its
  // spacing approaches one screen pixel so the characters read at the stair foot.
  sign.material.customProgramCacheKey = () => "chemistry-hall-led";
  sign.material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec2 ledUv;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nledUv = uv;",
    );
    shader.fragmentShader = `varying vec2 ledUv;\n${shader.fragmentShader}`.replace(
      "#include <map_fragment>",
      `
      #include <map_fragment>
      vec2 grid = ledUv * vec2(227., 16.);
      vec2 pixel = fwidth(grid);
      float detail = 1. - smoothstep(.25, .7, max(pixel.x, pixel.y));
      float diode = 1. - smoothstep(.25, .45, length(fract(grid) - .5));
      diffuseColor.a *= mix(1., diode, detail);
      `,
    );
  };
}
