import type * as T from "three";
import type { Reflector } from "three/addons/objects/Reflector.js";

type MirrorParts = Pick<typeof T, "PlaneGeometry" | "Matrix4" | "Group"> & {
  Reflector: typeof Reflector;
};

// Keep one target and project world coordinates into it, even when the plane moves.
export function waterMirror(
  { PlaneGeometry, Matrix4, Group, Reflector }: MirrorParts,
  noise: T.Texture,
  sunVector: T.Vector3,
  mobile: boolean,
) {
  const mirror = new Reflector(new PlaneGeometry(1, 1), {
    textureWidth: mobile ? 400 : 768,
    textureHeight: mobile ? 308 : 496,
    multisample: 0,
    clipBias: 0.00001,
  });
  mirror.rotation.x = -Math.PI / 2;
  const mirrorMaterial = mirror.material as T.ShaderMaterial;
  const matrix = new Matrix4(),
    inverse = new Matrix4(),
    group = new Group();
  const uniforms = {
    reflected: { value: mirror.getRenderTarget().texture },
    projection: { value: matrix },
    t: { value: 0 },
    noise: { value: noise },
    sun: { value: sunVector },
  };
  function project(renderer: T.WebGLRenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
    mirror.onBeforeRender(renderer, scene, camera, mirror.geometry, mirrorMaterial, group);
    matrix
      .copy(mirrorMaterial.uniforms.textureMatrix!.value)
      .multiply(inverse.copy(mirror.matrixWorld).invert());
  }
  return { mirror, uniforms, project };
}

// All expressions are static GLSL supplied by the scene.
export function waterShaders(options: {
  floatUniform?: string;
  swell?: string;
  depth: string;
  tint: string;
  fogColor: string;
  fogAmount: string;
}) {
  const { floatUniform, swell, depth, tint, fogColor, fogAmount } = options;
  return {
    vertexShader: `
  varying vec3 p;
  varying vec4 projected;
  uniform mat4 projection;
  void main(){
   p=position;
   projected=projection*vec4(p,1.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,
    fragmentShader: `
  varying vec3 p;
  varying vec4 projected;
  uniform sampler2D reflected,noise;
  uniform vec3 sun;
  uniform float t${floatUniform ? "," + floatUniform : ""};
  vec2 wave(vec2 d,float k,float slope,float footprint,float phase){
   float resolved=1.-smoothstep(.7,3.,k*footprint);
   return d*(resolved*slope*cos(dot(d,p.xz)*k-sqrt(9.81*k)*t*.47+phase));
  }
  void main(){
   vec3 V=normalize(cameraPosition-p);
   float pixel=max(length(dFdx(p.xz)),length(dFdy(p.xz)));
   vec4 ruffle=texture2D(noise,p.xz*.042+vec2(.003,-.006)*t);
   vec2 s=${swell ? swell + "+" : ""}wave(vec2(.25,-.968),5.3,.022,pixel,0.)+
     wave(vec2(-.9,.436),11.4,.018,pixel,1.)+
     wave(vec2(.69,.724),19.4,.016,pixel,ruffle.g*3.)+
     wave(vec2(-.45,.893),43.9,.018,pixel,ruffle.b*4.)+
     wave(vec2(.38,.925),77.,.014,pixel,ruffle.g*6.);
   s+=(texture2D(noise,p.xz*vec2(.18,.42)-vec2(.02,.035)*t).gb-.5)*.062;
   vec3 n=normalize(vec3(-s.x,1.,-s.y));
   float nv=clamp(dot(n,V),0.,1.);
   float fresnel=.02037+.97963*pow(1.-nv,5.);
   vec3 transmitted=refract(-V,n,1./1.333);
   vec3 pass=exp(-vec3(1.6,1.01,1.44)*${depth}/max(.22,-transmitted.y));
   vec3 body=${tint};
   body=body*(1.-pass)+vec3(.155,.173,.102)*pass;
   body*=.65+.48*ruffle.r+.23*ruffle.g;
   vec2 uv=projected.xy/projected.w;
   vec2 offset=(s.xy+vec2(.12,-.25)*s.y)*vec2(.14,.38);
   float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
   vec2 pos=mix(uv,uv+offset,smoothstep(.0,.056,edge));
   vec3 mirror=texture2D(reflected,pos).rgb;
   vec3 R=reflect(-V,n);
   vec3 lit=mix(body,mirror,min(.96,fresnel*.81+.18));
   float highlight=pow(max(0.,dot(sun,R)),850.);
   lit+=vec3(1.,.86,.6)*highlight*2.;
   lit=mix(lit,${fogColor},${fogAmount});
   gl_FragColor=vec4(lit,1.);
   #include <colorspace_fragment>
  }`,
  };
}
