import { sameCoverage } from "./draw-scene";
import { detectTier } from "../../shared/quality";
import { eveningSky, eveningSea, afterglowSky, eveningLake } from "./evening";
import { beachLimits, oceanSurface, seaLevel, tideTime } from "./beach-profile";
import sails from "../../../../../data/survey/landmark-shells/sails.json" with { type: "json" };
import { studyLight } from "./light-study";
import { daylight, streamSky, surroundings } from "./daylight";
import { lakeBirds } from "./swans";
import { noise } from "./noise";
import * as T from "three";
import { furongLevel } from "./heightmap";
import { reservoir, lakeLevel } from "./relief";
import { furong, furongIslands } from "./geography";
import { surface, overviewShade } from "./terrain";
import { grid } from "./heightmap";

const uniforms = { ...studyLight, grain: { value: noise }, time: tideTime };
const common = `
uniform sampler2D grain;
uniform float time;
uniform float nightWeight,amberWeight,cloudWeight,afterglowWeight;
uniform vec3 keyDirection;
varying vec3 pos;
float n(vec2 v) { return texture2D(grain,v/256.).r; }
float fbm(vec2 p) {
 return n(p)*.50+n(p*2.06)*.26+n(p*4.1)*.14+n(p*8.5)*.07+n(p*17.)*.03;
}
`;
const vertexShader = `
 varying vec3 pos;
 varying vec2 coast;
 void main(){
 vec4 w=modelMatrix*vec4(position,1.);
 pos=w.xyz;
 coast=uv;
 gl_Position=projectionMatrix*viewMatrix*w;
 }`;
const output = `
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`;
const clouds =
  common +
  surroundings +
  `
void main(){
 vec3 dir=normalize(pos-cameraPosition);
 float up=max(0.,dir.y);
 vec3 sun=keyDirection;
 float glare=max(0.,dot(dir,sun));
 vec3 col=mix(vec3(.98,.88,.68),vec3(.227,.483,.763),smoothstep(-.03,.24,up));
 col=mix(col,vec3(.028,.265,.68),smoothstep(.15,.79,up));
 vec2 uv=dir.xz/(up+.09)*1.8+vec2(time*.009,0.);
 float field=fbm(uv+vec2(fbm(uv*2.0),0.));
 vec3 vapor=mix(vec3(.61,.82,.98),vec3(1.,.98,.88),smoothstep(.42,.68,field));
 col=mix(col,vapor,smoothstep(.545,.665,field)*smoothstep(.01,.15,up));
 if (amberWeight < .5) col=skyColor(dir,col);
 col+=vec3(1.,.71,.37)*(.34*pow(glare,6.)+.8*pow(glare,75.)+2.*smoothstep(.9991,.9995,glare));
` +
  eveningSky +
  `
 col=mix(col,vec3(.67,.699,.733)+.25*(field-.4),cloudWeight);
 vec3 horizon=mix(vec3(.039,.075,.166),vec3(.003,.009,.036),smoothstep(-.005,.37,up));
 float feather=smoothstep(.0,.12,up);
 horizon*=1.+.71*(field-.5)*feather;
 horizon=mix(vec3(.014,.023,.048),horizon,smoothstep(-.1,.06,dir.y));
 col=mix(col,horizon,nightWeight);
` +
  afterglowSky +
  output;
const ripples =
  common +
  `
uniform bool inland;
uniform sampler2D siteMap;
uniform float siteWeight;
uniform vec4 siteExtent;
uniform vec2 beachLimits;
varying vec2 coast;
uniform sampler2D mirror;
uniform sampler2D bridgeMap;
// Limit the footprint of displaced lookups. Using the derivative of
// the high-frequency noise here would smear each column over its span.
vec4 bridgeAt(vec2 p){
 return textureLod(bridgeMap,(p+vec2(1920.,320.))/vec2(1664.,704.),0.);
}
uniform mat4 mirrorView;
uniform vec3 towerA,towerB;
// Angular reflection lobe of the two landmark crowns. A flat mirror
// would concentrate a 300 m tower into a few pixels at the horizon.
// The wind roughens the water, pulling the brightest parts into streaks.
float towerGlow(vec3 tower,vec2 p,vec2 side,float slope,float grain,float jitter) {
 vec2 delta=tower.xy-p;
 float tangent=dot(side,delta);
 float toward=dot(delta,vec2(-side.y,side.x));
 float l=length(delta);
 float height=l*slope;
 float spread=20.+.035*l;
 float dist=abs(tangent+spread*jitter)/spread;
 float crest=smoothstep(.12,.83,height/tower.z)*(1.-smoothstep(.93,1.29,height/tower.z));
 float beam=1.-smoothstep(.01,1.7,dist);
 return beam*beam*(.08+.94*crest+.08*smoothstep(15.,127.,height))*
   smoothstep(0.,.66,grain)*smoothstep(.03,.24,toward/max(1.,l));
}

void main(){
 vec2 p=pos.xz;
 vec3 dir=normalize(cameraPosition-pos);
 vec2 uv=p*vec2(2.62,8.75);
 float f=fbm(uv+vec2(time*.29,time*.54));
 float g=fbm(uv*1.68-vec2(time*.19,time*.49));
 float d=(p.y-coast.x)*coast.y;
 float sandy=smoothstep(beachLimits.x-6.,beachLimits.x+9.,p.x)
           *(1.-smoothstep(beachLimits.y-12.,beachLimits.y+2.,p.x));
 float chop=d+sin(p.x*.42+time)*.28+sin(time*1.7)*.32+f*.85;
 vec3 col=mix(vec3(.098,.212,.197),vec3(.027,.126,.172),smoothstep(0.,57.,chop));
 float fresnel=pow(1.-abs(dir.y),4.);
 // Long swells turn into separate patches of whitewater in the shallows.
 float patchiness=fbm(vec2(p.x*.135,d*.25+time*.25));
 float wave=sin(d*.75+time*1.48+sin(p.x*.064+d*.13)*1.06+patchiness*3.3+g);
 float swell=mix(wave*.034,(patchiness-.5)*.086,smoothstep(6.,40.,abs(d)));
 col+=vec3(.34,.58,.63)*(fresnel*.39+f*.48+g*.28-.37+swell);
 float shore=(1.-smoothstep(.4,2.4,chop+g*.66))*smoothstep(-1.,.32,d);
 float breaking=smoothstep(.70,.99,wave)*smoothstep(.40,.68,patchiness*.76+g*.24);
 float foam=shore*(.46+.48*f)+breaking*.68*(1.-smoothstep(2.,23.,abs(d)));
 col=mix(col,vec3(.87,.96,.95),sandy*min(foam,1.));
 col+=vec3(1.,.95,.76)*smoothstep(.65,.77,(f+g)*.5);
 col=mix(col,col*.56+vec3(.27,.086,.036)*(1.-abs(dir.y)),amberWeight);

 if(inland){
 if (length(cameraPosition.xz-(pos.y>20.?vec2(-32.,-410.):vec2(-628.,-254.)))>260. || cameraPosition.y>100.) {
 float basin=fbm(p*.027+time*.008);
 float shade=1.;
 float depth=.7;
 if(siteWeight>.001){
   vec2 sampleUV=(p-siteExtent.xy)/siteExtent.zw;
   vec3 c=texture2D(siteMap,sampleUV).rgb;
   shade=mix(1.,c.r,siteWeight);
   depth=mix(depth,c.g,siteWeight);
 }
 float wind=fbm(vec2(p.x*.16+p.y*.12, p.y*1.08-p.x*.54+time*.53));
 float light=.79+.26*basin+.18*(f-.5)+.13*(g-.5)+.47*(wind-.5);
 vec3 shallows=vec3(.018,.24,.242);
 vec3 blue=pos.y>20.?vec3(.008,.237,.369):vec3(.012,.276,.406);
 col=mix(shallows,blue,smoothstep(.16,.94,depth))*(.65+.39*depth)*light*shade;
 col+=vec3(.002,.025,.034)*smoothstep(.60,.78,basin);
 col=mix(col,col*.63+vec3(.095,.039,.019),amberWeight);
 } else {
 vec4 coord=mirrorView*vec4(pos,1.);
 vec2 uvw=.5+.5*coord.xy/coord.w;
 if (amberWeight>.5 && pos.y<20.) {
` +
  eveningLake +
  `
 } else {
   uvw+=vec2(f-.5,g-.5)*vec2(.014,.047);
   vec3 reflection=texture2D(mirror,uvw).rgb;
   col=mix(vec3(.027,.112,.064),reflection*.73,.24+.57*fresnel)+vec3(.105,.18,.12)*(f+g-.98);
 }
 }
 }
 float heightFade=smoothstep(70.,350.,cameraPosition.y);
 float haze=smoothstep(170.,2080.,length(pos-cameraPosition))*(1.-.96*heightFade);
 vec3 rim=mix(vec3(.77,.831,.87),vec3(1.06,.49,.245),amberWeight);
 rim=mix(rim,vec3(.68,.71,.74),cloudWeight);
 col=mix(col,rim,haze);
 col=mix(col,col*.079+vec3(.004,.009,.027)+vec3(.002,.005,.025)*haze,nightWeight);
` +
  eveningSea +
  `
 // Intersect the reflected point with each horizontal line of fixtures.
 // The same waves that turn sky reflections into strips break up the lights.
 if(!inland && nightWeight>.001 && p.y<1070.){
   vec2 ray=(p-cameraPosition.xz)/max(.52,cameraPosition.y-pos.y);
   vec2 across=vec2(-dir.z,dir.x);
   float rough=clamp(length(ray)*.13,.14,1.);
   float skew=(f-.5)*1.79+(g-.5)*1.11+.11*wave;
   float rake=(g-f)*1.26+.64*(patchiness-.5)+.11*wave;
   float spread=mix(clamp(.95+rake,.48,1.63),1.,heightFade);
   vec2 bend=ray*mix(1.,spread,rough);
   vec2 scatter=across*skew*mix(1.,5.,rough);
   vec4 wash=bridgeAt(p+scatter*.24);
   vec4 rail=bridgeAt(p+bend*14.8+scatter);
   vec4 pier=bridgeAt(p+bend*(10.89+skew*1.6)+scatter*.72);
   vec4 deck=bridgeAt(p+bend*4.43+scatter*.42);
   float gloss=.022+.978*pow(1.-clamp(dir.y,0.,1.),5.);
   float pillar=bridgeAt(p+ray*(1.34+skew*.63)+scatter*.29).g;
   pillar+=bridgeAt(p+ray*(3.6+rake*3.1)+scatter*.4).g;
   pillar+=bridgeAt(p+ray*(7.2+skew*4.35)+scatter*.6).g;
   float shine=rail.r*.27+deck.b*.22+pier.g*.94+pillar*.52;
   float glint=smoothstep(.45,.704,f*.58+g*.42);
   float shadow=0.;
   if(heightFade<.9) {
     vec2 foot=p+scatter*.21;
     for(int j=0;j<5;j++){
       float depth=(float(j)+.3)*.27;
       shadow=max(shadow,bridgeAt(foot+ray*depth).g);
     }
   }
   if(p.x< -510. && dir.y<.88) {
     vec2 side=across/max(.001,length(across));
     float slope=max(.001,dir.y)/max(.01,length(dir.xz));
     float normal=max(.001,slope+.16*skew+.018*wave);
     float light=towerGlow(towerA,p,side,normal,glint,skew)+towerGlow(towerB,p,side,normal,glint,rake);
     col+=nightWeight*light*vec3(.59,.51,.455)*(.11+.36*gloss)*(1.-haze);
   }
   float flicker=.048+.23*g+1.84*glint;
   vec3 flood=wash.a*mix(vec3(.016,.037,.039),vec3(.034,.165,.148),heightFade);
   vec3 streak=vec3(.73,1.,.94)*(shine+.035*(pier.a+rail.a+deck.a))*flicker*(.22+.52*gloss);
   col*=1.-.78*shadow*(1.-heightFade);
   col+=nightWeight*(1.-haze)*((flood*(.37+1.26*g)+streak)*(1.-.89*shadow));
 }
` +
  output;

function water(scene: T.Scene, inland: boolean, target: T.WebGLRenderTarget, view: T.Matrix4) {
  const shape = inland ? surface(furong, furongIslands) : oceanSurface();
  const mat = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: ripples.replace(
      "vec4(col,1.)",
      inland
        ? "vec4(col,mix(.49,.94,amberWeight))"
        : "vec4(col,mix(.49,.93,max(nightWeight,amberWeight)))",
    ),
    uniforms: {
      ...uniforms,
      ...overviewShade,
      siteExtent: {
        value: new T.Vector4(grid.x, grid.z, grid.cols * grid.step, grid.rows * grid.step),
      },
      inland: { value: inland },
      beachLimits: { value: beachLimits },
      mirror: { value: inland ? target.texture : null },
      bridgeMap: { value: null as T.DataTexture | null },
      towerA: { value: new T.Vector3(sails[0]!.x, sails[0]!.z, sails[0]!.h) },
      towerB: { value: new T.Vector3(sails[1]!.x, sails[1]!.z, sails[1]!.h) },
      mirrorView: { value: view },
    },
  });
  const mesh = new T.Mesh(shape, mat);
  // The opening and the rest of campus may be assembled in different scenes.
  // Resolve the atlas on the actual draw scene when the district has arrived.
  if (!inland)
    mesh.onBeforeRender = (_, current) => {
      if (studyLight.nightWeight.value <= 0 || mat.uniforms.bridgeMap!.value) return;
      const bridge = current.children.find((c) => c.userData.bridgeLamps);
      if (bridge) mat.uniforms.bridgeMap!.value = bridge.userData.bridgeLamps();
    };
  mesh.position.y = inland ? furongLevel + 0.013 : seaLevel;
  scene.add(mesh);
  return mesh;
}
// Reflect only the lake at reduced resolution. Use the same projection for
// sampling between updates so a moving camera doesn't pull the reflection along.
function reflection(scene: T.Scene, tier: string) {
  const mobileHigh = tier === "high" && detectTier() === "mobile";
  const cadence = mobileHigh ? 0.054 : tier === "high" ? 0.032 : tier === "mobile" ? 0.125 : 0.075;
  const w = mobileHigh ? 640 : tier === "high" ? 1024 : tier === "mobile" ? 256 : 512;
  const target = new T.WebGLRenderTarget(w, w * 0.625);
  const mirror = new T.PerspectiveCamera(),
    view = new T.Matrix4();
  const lake = water(scene, true, target, view);
  const valley = new T.Mesh(surface(reservoir), lake.material);
  valley.position.y = lakeLevel + 0.018;
  scene.add(valley);
  water(scene, false, target, view);
  const frustum = new T.Frustum(),
    clip = new T.Matrix4();
  const lakeBounds = new T.Box3().setFromObject(lake);
  const valleyBounds = new T.Box3().setFromObject(valley);
  const lens = new T.Matrix4(),
    eye = new T.Vector3(),
    facing = new T.Quaternion();
  const hidden: T.Object3D[] = [];
  let last = -1,
    lastLake: T.Mesh | undefined;
  return (t: number, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer) => {
    const { x, y, z } = camera.position;
    // Match the shader's inclusive radius. A camera jump to the other
    // lake must refresh the shared mirror even inside the frame interval.
    const upper = Math.hypot(x + 32, z + 410) <= 260;
    const current = upper ? valley : lake;
    if (y > 100 || (!upper && Math.hypot(x + 628, z + 254) > 260)) return;
    if (lastLake === current && t >= last && sameCoverage(lens, camera.projectionMatrix)) {
      const travel = camera.position.distanceToSquared(eye);
      const turn = 1 - Math.abs(camera.quaternion.dot(facing));
      // Wind ripples animate in the main pass. Reuse the shore for a few
      // frames while hovering. Never sample stale edges after a fast turn.
      const still = travel < 0.0001 && turn < 0.0000001 && lens.equals(camera.projectionMatrix);
      const reduced = tier === "high" && renderer.domElement.dataset.effects === "reduced";
      const interval = Math.max(cadence, still ? 0.1 : reduced ? 0.09 : 0);
      if (travel < 4 && turn < 0.00014 && t - last < interval) return;
    }
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    if (!frustum.intersectsBox(upper ? valleyBounds : lakeBounds)) return;
    // Rotate the same pixel budget with the display. A landscape target
    // would stretch a narrow screen's reflected façade over too few rows.
    const portrait = camera.aspect < 1;
    target.setSize(portrait ? w * 0.625 : w, portrait ? w : w * 0.625);
    mirror.position.set(x, 2 * current.position.y - y, z);
    // Reflect the camera frame across the horizontal plane, including
    // roll. Using lookAt loses the heading when looking straight down.
    const q = camera.quaternion;
    mirror.quaternion.set(-q.x, q.y, -q.z, q.w);
    mirror.projectionMatrix.copy(camera.projectionMatrix);
    // The extra margin covers displaced samples and motion between passes.
    const elements = mirror.projectionMatrix.elements;
    elements[0] *= 0.91;
    elements[5] *= 0.89;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    mirror.updateMatrixWorld();
    view.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const autoUpdate = renderer.shadowMap.autoUpdate;
    const previousTarget = renderer.getRenderTarget();
    for (const mesh of scene.children) {
      if (mesh.visible && (mesh === valley || mesh === lake || mesh.userData.ground)) {
        mesh.visible = false;
        hidden.push(mesh);
      }
    }
    try {
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      last = t;
      lastLake = current;
      lens.copy(camera.projectionMatrix);
      eye.copy(camera.position);
      facing.copy(camera.quaternion);
    } finally {
      for (const mesh of hidden) mesh.visible = true;
      hidden.length = 0;
      renderer.shadowMap.autoUpdate = autoUpdate;
      renderer.setRenderTarget(previousTarget);
    }
  };
}
export function atmosphere(scene: T.Scene, tier: string) {
  const mat = new T.ShaderMaterial({
    // Place only the sky at the far plane. The high oblique view can
    // see ground beyond the sphere used to interpolate its directions.
    vertexShader: vertexShader.replace(
      "gl_Position=projectionMatrix*viewMatrix*w;",
      "gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z=gl_Position.w;",
    ),
    fragmentShader: clouds,
    uniforms: { ...uniforms, ...daylight },
    depthWrite: false,
    side: T.BackSide,
  });
  const sky = new T.Mesh(new T.SphereGeometry(2240, 32, 20), mat);
  sky.renderOrder = 2;
  scene.add(sky);
  const draw = reflection(scene, tier),
    birds = lakeBirds(scene);
  // Soften the distant edge of the four entrance tiles. Clear the haze
  // over the first second with the full campus, including after a fast lift.
  let clearAt: number | undefined;
  return (t: number, camera: T.PerspectiveCamera, renderer: T.WebGLRenderer) => {
    if (tier === "high") streamSky(studyLight.amberWeight.value > 0.5);
    sky.position.copy(camera.position);
    if (scene.userData.streamingGate) clearAt = t + 1;
    const haze = clearAt === undefined ? 0 : T.MathUtils.smoothstep(clearAt - t, 0, 1);
    if (scene.fog instanceof T.FogExp2)
      scene.fog.density =
        haze * 0.006 + 0.00073 - 0.00061 * T.MathUtils.smoothstep(camera.position.y, 45, 340);
    uniforms.time.value = t;
    birds(t);
    draw(t, camera, renderer);
  };
}

// Grain is sampled in world space, keeping its scale consistent on instanced meshes.
export function masonry() {
  const mat = new T.MeshLambertMaterial({ flatShading: true });
  mat.userData.surface = "masonry";
  const plasterShading = `
    #include <color_fragment>
    vec3 p=vStone;
    float pores=texture2D(grain,p.xy*.172).r;
    float runoff=texture2D(grain,vec2(p.x*.036,p.y*.004)).r;
    diffuseColor.rgb*=.945+.028*pores+.042*runoff;
    if (diffuseColor.r>.26) diffuseColor.rgb*=.73+.27*smoothstep(.08,2.1,p.y);
  `;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grain = uniforms.grain;
    shader.uniforms.nightWeight = studyLight.nightWeight;
    shader.vertexShader =
      "varying vec3 vStone;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
 vStone=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
 #include <project_vertex>
 `,
      );
    shader.fragmentShader =
      "varying vec3 vStone; uniform sampler2D grain; uniform float nightWeight;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          mat.userData.surface === "plaster" ? plasterShading : stoneShading,
        )
        .replace(
          "#include <emissivemap_fragment>",
          `
       #include <emissivemap_fragment>
       if(nightWeight>.01){
        float roomHash=texture2D(grain,(floor(vec2((vStone.x+vStone.z)/3.28,vStone.y/3.48))+.5)/256.).r;
        bool windowLit=vStone.y>1. && vColor.b>vColor.r*1.45 && vColor.g<vColor.b*1.24;
        if(windowLit && roomHash>.41)totalEmissiveRadiance+=mix(vec3(.24,.345,.41),vec3(.87,.534,.205),smoothstep(.44,.72,roomHash))*.87;
        if(vStone.y>3. && vColor.r>.63 && vColor.g>.55 && vColor.b>.4){
           totalEmissiveRadiance+=vec3(.61,.335,.132)*(.14+.11*sin(vStone.y*.67));
        }
       }`,
        );
  };
  return mat;
}

const stoneShading = `
 #include <color_fragment>
 vec3 p=vStone;
 vec2 uv=vec2(p.x+.71*p.z,p.y+p.z*.42);
 float speck=texture2D(grain,uv*.26).r;
 float cloud=texture2D(grain,uv*.007).r;
 diffuseColor.rgb*=.81+.23*speck+.15*cloud;
 if(p.y>.125 && diffuseColor.r>.26 && diffuseColor.b>.09){
 float course=fract(p.y*1.68);
 float block=fract((p.x+p.z)*.894 + .5*floor(p.y*1.68));
 float edge=max(fwidth(p.y),fwidth(p.x+p.z));
 float line=1.-smoothstep(.01,.05,min(course,block));
 diffuseColor.rgb*=1.-.13*line*(1.-smoothstep(.06,.32,edge));
 diffuseColor.rgb*=.68+.32*smoothstep(.1,2.6,p.y);
 }
 if(p.y<.02 && diffuseColor.r<.255 && diffuseColor.b>.083){
 float stain=texture2D(grain,p.xz*.00134).r;
 float pits=texture2D(grain,p.xz*.236).r;
 diffuseColor.rgb*=vec3(.91,.94,.98)*(.56+.48*stain+.41*pits);
 }
 if(p.y<.035){
 diffuseColor.rgb*=.91+.37*(speck-.5);
 if(diffuseColor.g>diffuseColor.r*1.27) diffuseColor.rgb*=.68+cloud*.59+speck*.19;
 }
 `;
