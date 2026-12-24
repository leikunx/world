import * as T from "three";
import { Campus } from "./campus";
import { terrainHeight } from "./relief";
import { noise } from "./noise";
import { studyLight } from "./light-study";

// Gate stone is cut in local courses. A separate small batch lets the lettering,
// flower beds and foliage keep their usual materials and shadow settings.
export function gateStone(
  c: Campus,
  draw: (g: Campus) => void,
  x: number,
  z: number,
  axis: number,
  kind: number,
) {
  const group = new Campus(c.scene, c.game, c.high);
  group.lot = c.lot;
  group.finishKey = "gate" + kind;
  group.seed = c.seed;
  group.place(x, z, axis);
  draw(group);
  c.seed = group.seed;
  group.flush();
}

export function gateFinish(kind: number) {
  const [x, z, axis] = (
    [
      [-745.8, -510, -1.972],
      [-1160.8, -308.2, -2.026],
      [-283.3, 155, 0.113],
    ] as const
  )[kind]!;
  const material = new T.MeshLambertMaterial({ flatShading: false });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.nightWeight = studyLight.nightWeight;
    shader.uniforms.grain = { value: noise };
    shader.uniforms.gate = { value: new T.Vector4(x, z, Math.cos(axis), Math.sin(axis)) };
    shader.uniforms.style = { value: kind };
    // Floodlights are mounted at the foot of each gate. World Y includes
    // the cliff above Baicheng Beach and the slope at the temple.
    shader.uniforms.gateBase = { value: terrainHeight(x, z) };
    shader.vertexShader =
      "uniform vec4 gate; uniform float gateBase; varying vec3 localGate;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      vec3 w=(instanceMatrix*vec4(transformed,1.)).xyz;
      vec2 d=w.xz-gate.xy;
      localGate=vec3(dot(d,vec2(gate.z,-gate.w)),w.y-gateBase,dot(d,gate.wz));
      #include <project_vertex>
    `,
      );
    shader.fragmentShader =
      "uniform float nightWeight,style; uniform sampler2D grain; varying vec3 localGate;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec3 q=localGate;
      vec2 g=vec2(q.x+.73*q.z,q.y);
      float scale=style>1.5?.72:style>.5?1.19:.64;
      vec2 cell=vec2((g.x+.9*mod(floor(g.y/scale),2.))/(scale*2.5),g.y/scale);
      vec2 seam=min(fract(cell),1.-fract(cell))*vec2(scale*2.5,scale);
      float grout=1.-smoothstep(.005,.022,min(seam.x,seam.y));
      float flecks=texture2D(grain,g*.29).r;
      float veins=texture2D(grain,g*.023).r;
      float age=texture2D(grain,(floor(cell)+.5)/256.).r;
      float ashlar=step(.19,vColor.r)*step(.17,vColor.g)*step(.09,vColor.b)*step(.035,q.y);
      float edge=max(fwidth(g.y),fwidth(g.x));
      float contact=smoothstep(0.,.83,q.y);
      diffuseColor.rgb*=mix(1.,(.65+.27*flecks+.22*veins+.17*age)*(1.-.53*grout*(1.-smoothstep(.035,.135,edge)))*(.74+.26*contact),ashlar);
    `,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
      #include <emissivemap_fragment>
      float side=abs(q.x);
      float flood=0.;
      if(style>1.5){
        float spread=.54+.115*q.y;
        float dist=min(abs(side-5.),abs(side-14.2));
        flood=(.11+1.4*exp(-pow(dist/spread,2.)))*exp(-q.y*.14);
        float vault=11.46-.088*side*side;
        flood+=1.15*exp(-abs(q.y-vault)*1.07)*step(side,4.1);
        flood+=.36*exp(-abs(side-3.8)*1.8)*step(q.y,10.5);
        flood+=.96*exp(-abs(q.y-3.42)*1.82)*step(6.32,side);
        flood+=1.4*exp(-abs(q.y-8.97)*1.3)*step(11.,side);
      }else if(style>.5){
        float beam=exp(-abs(7.-q.y)*.38);
        flood=.14+.86*beam+.33*exp(-abs(7.5-side)*2.)*exp(-.1*q.y);
        float canopy=exp(-abs(q.y-5.13)*3.)*(1.-smoothstep(5.35,6.83,side));
        totalEmissiveRadiance+=diffuseColor.rgb*nightWeight*ashlar*(
          vec3(1.22,1.44,1.7)*canopy+vec3(.38,.53,.65)*(1.-smoothstep(4.,6.75,side))*(1.-smoothstep(4.93,6.1,q.y))*exp(-.19*abs(q.z)));
      }else{
        flood=.14+.62*exp(-abs(4.8-side)*1.2)+.18*exp(-abs(q.y-11.));
      }
      totalEmissiveRadiance+=diffuseColor.rgb*ashlar*(vec3(.165,.157,.145)+nightWeight*(vec3(1.,.52,.18)*flood-.14));
    `,
        );
  };
  return material;
}
