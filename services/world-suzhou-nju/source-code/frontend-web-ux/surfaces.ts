import * as T from "three";
import { textureImage } from "./resources";

export const uniform = {
  white: { value: 0 },
  dusk: { value: 0 },
  contour: { value: 0 },
  forest: { value: 1 },
  street: { value: 0 },
  detail: { value: 0 },
  baked: { value: 0 },
  shade: { value: null as T.Texture | null },
  grass: { value: null as T.Texture | null },
  paving: { value: null as T.Texture | null },
  bricks: { value: null as T.Texture | null },
  tiles: { value: null as T.Texture | null },
};
async function imageTexture(name: string, needed: () => boolean, tiled = false) {
  const t = new T.Texture(await textureImage(name, needed));
  if (tiled) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = 4;
  }
  t.needsUpdate = true;
  return t;
}
let mask: Promise<void> | undefined, fine: Promise<void> | undefined;
export function loadShade(needed: () => boolean) {
  return (mask ??= imageTexture("shade.bin", needed)
    .then((t) => {
      uniform.shade.value = t;
      uniform.baked.value = 1;
    })
    .catch((e) => {
      mask = undefined;
      throw e;
    }));
}
export function loadMaterials(needed: () => boolean) {
  return (fine ??= Promise.all(
    ["grass", "pavers", "brick", "roof"].map((k) => imageTexture(k + ".webp", needed, true)),
  )
    .then(([g, p, b, r]) => {
      uniform.grass.value = g;
      uniform.paving.value = p;
      uniform.bricks.value = b;
      uniform.tiles.value = r;
      uniform.detail.value = 1;
    })
    .catch((e) => {
      fine = undefined;
      throw e;
    }));
}
const atmosphere = `
uniform float dusk, street;
vec3 sun(){return normalize(mix(vec3(-.6,1.,.4),vec3(-.7,.25,.72),dusk));}
vec3 horizon(){return mix(vec3(.84,.91,.95),vec3(.98,.72,.55),dusk);}
vec3 skyColor(vec3 dir){
 float blend = pow(clamp(dir.y,0.,1.),.46);
 vec3 c=mix(horizon(),mix(vec3(.21,.53,.86),vec3(.23,.24,.46),dusk),blend);
 float h=max(dot(sun(),dir),0.);
 return c+vec3(1.,.86,.58)*(.14*pow(h,7.)+.29*pow(h,56.)+.52*smoothstep(.99945,.99986,h));
}
vec3 haze(vec3 color,float d){
 float fade=mix(smoothstep(1300.,5600.,d)*.43,smoothstep(85.,585.,d),street);
 return mix(color,horizon(),fade);
}`;

export function sky() {
  const g = new T.SphereGeometry(3000, 32, 16);
  const m = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: uniform,
    vertexShader: `varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}`,
    fragmentShader:
      atmosphere +
      `
  varying vec3 ray;
  float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main(){
    vec3 d=normalize(ray);vec3 color=skyColor(d);
    if(d.y>.006){
      vec2 p=d.xz/(d.y+.07)*vec2(1.4,2.9)+vec2(84.,22.);
      float n=.54*noise(p)+.26*noise(p*2.07)+.13*noise(p*4.3)+.07*noise(p*9.6);
      color=mix(color,mix(vec3(1.,.99,.96),vec3(.98,.77,.71),dusk),smoothstep(.5,.77,n)*.66*smoothstep(.01,.13,d.y));
    }
    gl_FragColor=vec4(color,1.);
  }`,
  });
  const mesh = new T.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}

export function material() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: uniform,
    vertexShader: `attribute vec4 swatch; varying vec4 tint; varying vec3 pos;
  void main(){tint=swatch;pos=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:
      atmosphere +
      `
  varying vec4 tint; varying vec3 pos;
  uniform float white,contour,forest,detail,baked;
  uniform sampler2D shade,grass,paving,bricks,tiles;
  void main(){
   vec3 view=cameraPosition-pos;
   float dist=length(view);
   vec3 eye=normalize(view);
   vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
   float face=max(dot(n,sun()),0.);
   float up=max(n.y,0.);
   vec3 color=tint.rgb;
   int kind=int(tint.a*255.+.5);
   vec2 uv=pos.xz;
   if(abs(n.y)<.65)uv=vec2(abs(n.x)>abs(n.z)?pos.z:pos.x,pos.y);
   float shadow=0.;
   vec2 st=vec2(.5)+pos.xz/vec2(1536.,-1344.);
   if(white<.5 && baked>.5 && abs(pos.y)<6. && abs(n.y)>.52 && all(lessThan(abs(st-.5),vec2(.499)))){
     vec2 shadeAt=texture2D(shade,st).rg;
     shadow=max(shadeAt.r,shadeAt.g*forest*.76)*(.98-.35*dusk);
   }
   if(white>.5){
     bool terrain=kind==3 || kind==7;
     color=kind==1?vec3(.50,.725,.79):terrain?vec3(.72,.79,.74):kind==4?vec3(.82,.815,.79):vec3(.995,.99,.975);
     // Preserve relief even before any colour layers have been opened.
     color*=vec3(.52,.58,.67)+vec3(.28*up+.19*face);
     if(terrain)color=mix(color,vec3(.66,.76,.73),.16);
   }else{
     if(detail>.5 && dist<185.){
       float sampleVal=.55;
       if(kind==3)sampleVal=texture2D(grass,uv*.34).r;
       if(kind==4)sampleVal=texture2D(paving,uv*.29).r;
       if(kind==5)sampleVal=texture2D(tiles,uv*.34).r;
       if(kind==6)sampleVal=texture2D(bricks,uv*.52).r;
       color*=1.+(sampleVal-.55)*(.9-.86*smoothstep(65.,185.,dist));
     }
     vec3 ambient=mix(vec3(.68,.73,.82),vec3(.52,.47,.61),dusk);
     color=color*(ambient*(.88+.16*up)+mix(vec3(.56,.49,.39),vec3(.84,.45,.23),dusk)*face);
     color*=1.-.33*shadow;
     if(kind==2){
       vec3 reflectDir=reflect(-eye,n);
       vec3 env=skyColor(reflectDir)*smoothstep(-.2,.13,reflectDir.y);
       color=mix(color,env,.17+.45*pow(1.-max(0.,dot(n,eye)),3.));
       color+=dusk*vec3(.56,.29,.07)*.82;
     }
     if(kind==1){
       vec2 wave=vec2(sin(pos.x*3.1+pos.z*.95)+sin(pos.z*3.6),cos(pos.z*5.2+pos.x*.8));
       vec3 nr=normalize(vec3(wave.x*.037,1.,wave.y*.052));
       vec3 r=reflect(-eye,nr);
       float f=pow(1.-max(dot(nr,eye),0.),3.);
       color=mix(color*vec3(.83,1.18,1.42),skyColor(r),.15+.75*f);
       color+=pow(max(dot(sun(),r),0.),128.)*vec3(.96,.85,.66);
     }
     color=haze(color,dist);
   }
   if(contour>.5&&(kind==3||kind==4)){
     float h=clamp(pos.y/65.,0.,1.);
     float line=abs(fract(pos.y*.2+.5)-.5);
     color=mix(color,mix(vec3(.35,.69,.53),vec3(.9,.55,.29),h),.68);
     if(pos.y>1.)color*=.61+.39*smoothstep(.015,.04,line);
   }
   gl_FragColor=vec4(color,1.);
  }`,
  });
}

export async function foliage(needed: () => boolean) {
  const crown = await imageTexture("crowns.bin", needed);
  return new T.ShaderMaterial({
    uniforms: { ...uniform, crown: { value: crown } },
    side: T.DoubleSide,
    vertexShader: `attribute vec4 tree;attribute vec4 shape;attribute vec3 hue;
     varying vec2 sampleUv; varying vec3 t; varying float dist;
     void main(){
       float angle=shape.x+position.z;
       vec2 side=vec2(cos(angle),sin(angle));
       vec3 world=tree.xyz+vec3(side.x*position.x*tree.w,position.y*shape.y,side.y*position.x*tree.w);
       if(position.z>5.){
        world=tree.xyz+vec3(position.x*tree.w,(.69+.08*position.x)*shape.y,(position.y-.5)*2.2*tree.w);
       }
       sampleUv=(uv+vec2(mod(shape.z,4.),3.-floor(shape.z/4.)))*.25;
       t=hue*1.33;
       dist=distance(cameraPosition,world);
       gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
     }`,
    fragmentShader:
      atmosphere +
      `uniform sampler2D crown;varying vec2 sampleUv; varying vec3 t;varying float dist;
     void main(){
       vec4 leaf=texture2D(crown,sampleUv);
       if(leaf.a<.39)discard;
       vec3 color=leaf.rgb*mix(vec3(1.),t,smoothstep(-.04,.045,leaf.g-leaf.r));
       color*=mix(vec3(1.),vec3(.92,.68,.57),dusk);
       gl_FragColor=vec4(haze(color,dist),1.);
     }`,
  });
}
