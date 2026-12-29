import * as T from "three";
import { grainTexture } from "@libraries/city-runtime/grain";
import * as finishes from "@libraries/city-runtime/finishes";

export function grain() {
  return grainTexture({
    DataTexture: T.DataTexture,
    LinearFilter: T.LinearFilter,
    LinearMipMapLinearFilter: T.LinearMipMapLinearFilter,
    RepeatWrapping: T.RepeatWrapping,
  });
}

// Keep the local bindings and grain import order so terrain retains its preload order.
export const Lime = finishes.Lime,
  Flags = finishes.Flags,
  Rock = finishes.Rock,
  Wood = finishes.Wood,
  Tile = finishes.Tile,
  Grass = finishes.Grass,
  Glass = finishes.Glass,
  Bark = finishes.Bark,
  Earth = finishes.Earth;

export function surfaces(texture: T.Texture, contact: { texture: T.Texture; origin: T.Vector2 }) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.name = "湖湘 · 材质";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.paper = { value: texture };
    shader.uniforms.contactMap = { value: contact.texture };
    shader.uniforms.fieldOrigin = { value: contact.origin };
    finishes.applyFinishes(
      shader,
      "uniform sampler2D paper,contactMap;uniform vec2 fieldOrigin;",
      `else if(kind>8.5 && kind<9.5){
   ${finishes.earthGLSL}
  }
  if(kind>9.5&&abs(plane.y)<.75){
   // Vertical windows are defined in the wall tangent, including on
   // diagonal streets. Fade the grid in the distance to avoid aliasing.
   float glass=step(10.5,kind);
   vec2 at=vec2(dot(P.xz,vec2(-plane.z,plane.x)),P.y);
   vec2 cell=at/mix(vec2(2.74,3.25),vec2(1.64,3.85),glass);
   vec2 f=fract(cell);
   vec2 filterSize=clamp(fwidth(cell),.001,.48);
   vec2 opening=1.-smoothstep(mix(vec2(.293,.286),vec2(.472,.419),glass)-filterSize,mix(vec2(.31,.30),vec2(.491,.446),glass)+filterSize,abs(f-.5));
   float g=opening.x*opening.y;
   float mood=randomStone(floor(cell));
   float reflectSky=clamp(.39+normalize(P-cameraPosition).y*.76+.33*mood+grain*.12,0.,1.);
   vec3 panes=mix(vec3(.047,.055,.061),vec3(.32,.44,.524),reflectSky);
   float mullion=1.-smoothstep(.02,.03+filterSize.x,abs(f.x-.5));
   panes*=1.-.49*mullion*(1.-glass)*(1.-smoothstep(.04,.22,filterSize.x));
   vec3 finish=mix(diffuseColor.rgb,panes,g);
   float dist=max(filterSize.x,filterSize.y);
   diffuseColor.rgb=mix(finish,mix(diffuseColor.rgb,panes,mix(.314,.81,glass)),smoothstep(.22,.47,dist));
   totalEmissiveRadiance+=panes*g*.134;
   shade=1.+grain*.29+grit*.51;
  }`,
    );
  };
  return mat;
}
