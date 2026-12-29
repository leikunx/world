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

// Bind the IDs here. Direct re-exports make Rollup load a second finishes chunk.
export const Lime = finishes.Lime,
  Flags = finishes.Flags,
  Rock = finishes.Rock,
  Wood = finishes.Wood,
  Tile = finishes.Tile,
  Grass = finishes.Grass,
  Glass = finishes.Glass,
  Bark = finishes.Bark,
  Earth = finishes.Earth;
export const Display = 10,
  TowerGlass = 11;

// Use identical clouds, sun direction and time of day in the sky and the
// reflective curtain wall. No environment map, extra pass or network asset.
export const skyLightGLSL = `
   uniform vec3 sun,mist;
   uniform float evening;
   uniform sampler2D paper;
   vec3 suzhouSky(vec3 r){
    float up=clamp(r.y,0.,1.);
    float glow=max(dot(r,sun),0.);
    vec2 q=r.xz/max(.04,r.y+.16)*.4;
    vec4 clouds=texture2D(paper,q*.19);
    float p=dot(clouds,vec4(.6,.27,.12,.05))+.12*texture2D(paper,q*.64).r;
    vec3 day=mix(mist,vec3(.24,.53,.78),smoothstep(.0,.72,pow(up,.7)));
    day=mix(day,vec3(1.06,1.,.9),smoothstep(.56,.82,p)*smoothstep(.0,.25,up)*.84);
    vec3 dusk=mix(vec3(1.,.41,.18),vec3(.088,.105,.30),smoothstep(0.,.68,up));
    dusk=mix(dusk,vec3(1.,.68,.44),smoothstep(.53,.81,p)*smoothstep(.04,.23,up)*.55);
    day=mix(day,dusk,evening);
    return day+vec3(1.,.73,.4)*(.52*pow(glow,18.)+.7*pow(glow,390.)+3.*smoothstep(.99991,.99998,glow));
   }
`;
export function surfaces(
  atmosphere: Record<string, T.IUniform>,
  contact: { texture: T.Texture; origin: T.Vector2 },
) {
  const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  mat.name = "江南 · 材质";
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, atmosphere);
    shader.uniforms.contactMap = { value: contact.texture };
    shader.uniforms.fieldOrigin = { value: contact.origin };
    finishes.applyFinishes(
      shader,
      skyLightGLSL + "uniform sampler2D contactMap;uniform vec2 fieldOrigin;",
      `else if(kind>10.5){
   vec3 dir=normalize(P-cameraPosition), N=normalize(plane);
   vec3 reflection=reflect(dir,N);
   float grazing=pow(1.-min(1.,abs(dot(N,dir))),3.);
   vec2 wallUV=vec2(dot(P.xz,normalize(vec2(N.z,-N.x))),P.y);
   vec2 grid=wallUV/vec2(1.95,4.05);
   float pane=randomStone(floor(grid));
   // Anti-aliased narrow mullions and small tint offsets between panels.
   float across=abs(fract(grid.x)-.5);
   float px=max(fwidth(grid.x)*.7,.003);
   float frame=smoothstep(.469-px,.496+px,across)*(1.-smoothstep(.24,.62,px));
   float high=smoothstep(-.015,.45,reflection.y);
   vec3 sky=suzhouSky(reflection);
   vec3 reflected=mix(vec3(.034,.073,.107),sky*vec3(.56,.72,.89),high);
   float tint=.80+.28*pane;
   shade=(.49+.09*high+grain*.1)*tint*(1.-frame*.48);
   totalEmissiveRadiance+=reflected*(.19+.20*high+.26*grazing)*tint*(1.-frame*.78);
   totalEmissiveRadiance+=evening*smoothstep(.89,.91,pane)*vec3(.28,.146,.054)*(1.-frame);
  } else if(kind>9.5){
   shade=.52+grain*.13;
   totalEmissiveRadiance+=diffuseColor.rgb*.57;
  } else if(kind>8.5){
   ${finishes.earthGLSL}
  }`,
    );
  };
  return mat;
}
