import * as T from "three";
import { edition } from "./edition";
import { daylight } from "./shuren-finish";
import {
  arcadeX,
  arcadePosts,
  alcove,
  ceiling,
  hallLevel,
  relief,
  memorial,
  caseFront,
  blueStand,
} from "./shuren-plan";

import { flatTablet } from "./shuren-tablet-plan";
const tabletLeft = flatTablet.x - flatTablet.width / 2;
const tabletRight = flatTablet.x + flatTablet.width / 2;
const wallLeft = relief.x - (relief.width + 0.254) / 2;
const wallRight = relief.x + (relief.width + 0.254) / 2;
const wallFace = relief.z - 0.02;
const softBand = `
  float band(float p,float lo,float hi,float blur) {
    return smoothstep(lo-blur,lo+blur,p)*(1.-smoothstep(hi-blur,hi+blur,p));
  }
`;

export function arcadePlaster() {
  const bounce = new T.MeshLambertMaterial({ emissive: 0xffeedb, emissiveIntensity: 0.94 });
  bounce.name = "plaster";
  // The reveal catches warm daylight while the return of each pier
  // falls into shade. Keep this local to the arcade, including at dusk.
  daylight(bounce, 0.16);
  bounce.customProgramCacheKey = () => "shuren-arcade";
  bounce.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 arcadePoint; varying vec3 arcadeNormal;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        mat4 frame=modelMatrix*instanceMatrix;
        arcadePoint=(frame*vec4(position,1.)).xyz;
        arcadeNormal=normalize(mat3(frame)*normal);
      `,
      );
    shader.fragmentShader =
      "varying vec3 arcadePoint; varying vec3 arcadeNormal;\n" +
      shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        `
        #include <emissivemap_fragment>
        float side=abs(arcadeNormal.x);
        float direct=smoothstep(14.66,14.94,arcadePoint.z+2.12*(arcadePoint.y-2.43));
        float pier=1.-smoothstep(.16,.28,abs(arcadePoint.x-${arcadeX}));
        float face=pier*(1.-side);
        float shade=mix(1.,mix(.03,.24,smoothstep(9.,17.,arcadePoint.z)),face);
        float returnShade=mix(1.14,.88,side);
        // The dark side of a column is shielded from the sky by the roof.
        float jamb=face*(1.-smoothstep(18.,18.24,arcadePoint.z));
        float lightPatch=smoothstep(3.06,3.18,arcadePoint.y+1.22*(arcadePoint.x-${arcadeX}));
        lightPatch*=1.-smoothstep(4.9,5.19,arcadePoint.y);
        float corner=1.-smoothstep(.09,.27,abs(arcadePoint.z-${(arcadePosts[1] - 0.195).toFixed(3)}));
        shade=mix(shade,.84,lightPatch*jamb*corner);
        diffuseColor.rgb*=mix(1.,mix(.224,.48,smoothstep(12.8,18.,arcadePoint.z)),jamb);
        float base=smoothstep(1.41,2.22,arcadePoint.y);
        float floorGlow=smoothstep(14.93,16.8,arcadePoint.z);
        base=mix(base,.82,floorGlow*(1.-base));
        float visibleEdge=smoothstep(17.7,18.,arcadePoint.z);
        shade+=visibleEdge*.102;
        // Deep soffit above the bay. Retain a soft corner shadow.
        float height=smoothstep(4.57,5.24,arcadePoint.y);
        float topShade=1.-height*smoothstep(11.85,13.1,arcadePoint.z);
        shade*=mix(.22,1.,topShade);
        // Warm bounce from the opening below the notice board, ending
        // in the shadow of the inner jamb and the skirting.
        if(arcadePoint.z<4.2) {
          float foot=(1.-smoothstep(1.68,1.91,arcadePoint.y));
          float light=smoothstep(2.26,2.42,arcadePoint.z)*(1.-smoothstep(3.02,3.27,arcadePoint.z));
          totalEmissiveRadiance*=vec3(.526,.247,.098)*foot*light;
        } else {
          totalEmissiveRadiance*=mix(.37,1.06,base)*mix(.39,1.,direct)*returnShade*shade;
        }
      `,
      );
  };
  return bounce;
}

export function clerestory() {
  // At the south light well, sky scattered through the tall panes is
  // strongest near the top. The trees outside remain visible behind it.
  const daylightPane = new T.MeshLambertMaterial({
    transparent: true,
    depthWrite: false,
    emissive: 0xfff9f2,
    emissiveIntensity: 1.25,
  });
  daylightPane.name = "glass";
  daylight(daylightPane, 0.15);
  daylightPane.customProgramCacheKey = () => "shuren-skylight";
  daylightPane.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying float paneHeight;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\n paneHeight=position.y+.5;",
      );
    shader.fragmentShader =
      "varying float paneHeight;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      float fromInside=1.-smoothstep(18.55,19.18,cameraPosition.z);
      float sky=smoothstep(.023,.499,paneHeight);
      outgoingLight=mix(vec3(.068,.11,.16),outgoingLight,fromInside);
      diffuseColor.a*=mix(.64,mix(.444,.987,sky),fromInside);
      #include <opaque_fragment>`,
      );
  };
  return daylightPane;
}

export function shadeTabletWall(mat: T.MeshLambertMaterial) {
  mat.customProgramCacheKey = () => "shuren-tablet-wall";
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 tabletWallPoint;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        vec4 localPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          localPoint=instanceMatrix*localPoint;
        #endif
        tabletWallPoint=(modelMatrix*localPoint).xyz;
        `,
      );
    shader.fragmentShader =
      "varying vec3 tabletWallPoint;\n" +
      softBand +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        float belowBoard=band(tabletWallPoint.x,${tabletLeft},${tabletRight},.08)
          *band(tabletWallPoint.y,${flatTablet.base - 0.09},${flatTablet.base},.045);
        float skirting=1.-smoothstep(${hallLevel + 0.18},${hallLevel + 0.65},tabletWallPoint.y);
        outgoingLight*=1.-.16*belowBoard-.1*skirting;
        #include <opaque_fragment>
        `,
      );
  };
}

const historicRearReflection = `
  if (ray.z>.04 && floorPoint.z<15.1) {
    vec3 rear=floorPoint+ray*((15.1-floorPoint.z)/ray.z);
    float x=rear.x+grain*.024;
    float y=rear.y;
    float glow=band(x,114.05,116.42,rough)*band(y,1.38,5.48,rough);
    glow*=mix(.26+.74*grazing,1.,smoothstep(1.52,2.76,y));
    float casework=band(x,101.3,113.83,rough)*band(y,1.38,3.46,rough);
    float toe=band(abs(mod(x-${relief.x},${relief.width / 4})-${relief.width / 8}),-.9,1.096,.17);
    reflected+=vec3(.201,.057,.028)*casework*toe;
    reflected+=vec3(.21,.195,.175)*casework*band(y,2.6,3.24,.21);
    reflected+=vec3(3.25,2.73,2.28)*glow;
    if(floorPoint.z<${memorial.z}) {
      vec3 seat=floorPoint+ray*((${memorial.z}-floorPoint.z)/ray.z);
      float bronze=band(seat.x,110.16,112.,.21)*band(seat.y,1.37,3.92,.22);
      reflected=mix(reflected,vec3(.055,.035,.017),bronze);
    }
  }
`;

const tabletRearReflection = `
  if (ray.z>.04 && floorPoint.z<18.3) {
    float wall=0.;
    if (floorPoint.z<${flatTablet.face}) {
      vec3 rear=floorPoint+ray*((${flatTablet.face}-floorPoint.z)/ray.z);
      wall=band(rear.x,${wallLeft},${wallRight},rough)*band(rear.y,${hallLevel},${ceiling},rough);
      float panel=band(rear.x,${tabletLeft},${tabletRight},rough)
        *band(rear.y,${flatTablet.base},${flatTablet.base + flatTablet.height},rough);
      float light=smoothstep(${hallLevel},${ceiling},rear.y);
      vec3 plaster=mix(.55,1.,light)*vec3(.39,.37,.33);
      reflected+=mix(plaster,vec3(.16,.066,.047),panel)*wall;
    }
    // The solid back wall blocks rays to the opening beyond it.
    vec3 south=floorPoint+ray*((18.3-floorPoint.z)/ray.z);
    float glow=band(south.x,113.81,116.91,rough)*band(south.y,2.35,5.01,rough);
    reflected+=vec3(3.25,2.73,2.28)*glow*(1.-wall);
  }
`;

const historicFloorOcclusion = `
  vec2 local=floorPoint.xz-vec2(${memorial.x},${memorial.z});
  float below=1.-smoothstep(.63,1.2,length(local*vec2(.91,1.04)));
  vec2 delta=abs(floorPoint.xz-vec2(${blueStand.x},${blueStand.z}));
  below=max(below,1.-smoothstep(.0,.28,length(max(delta-vec2(.31,.17),vec2(0.)))));
  float plinth=band(abs(mod(floorPoint.x-${relief.x},${relief.width / 4})-${relief.width / 8}),-.9,1.12,.19);
  float cases=band(floorPoint.x,101.3,113.8,.2)*band(floorPoint.z,${caseFront - 0.13},15.18,.52);
  below=max(below,cases*(.64+plinth*.36));
  outgoingLight*=1.-.58*below;
`;

const tabletFloorOcclusion = `
  float wallContact=band(floorPoint.x,${wallLeft},${wallRight},.3)
    *band(floorPoint.z,${wallFace - 0.28},${wallFace},.23);
  outgoingLight*=1.-.32*wallContact;
`;

// Project broad reflections at the polished stone without a second draw.
export function reflectedLight(mat: T.MeshPhongMaterial, historicExhibit = !!edition) {
  const exposure = daylight(mat, 0.28);
  mat.customProgramCacheKey = () =>
    historicExhibit ? "shuren-floor-historic" : "shuren-floor-tablet";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.courtLight = exposure;
    shader.vertexShader =
      "varying vec3 floorPoint;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      #include <project_vertex>
      floorPoint = (modelMatrix * instanceMatrix * vec4(transformed,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      `
      varying vec3 floorPoint;
      uniform float courtLight;
      ${softBand}
    ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 ray=reflect(normalize(floorPoint-cameraPosition),vec3(0,1,0));
      vec3 reflected=vec3(.012,.014,.017);
      float edgeLight=band(floorPoint.x,112.26,114.24,.33)*band(floorPoint.z,1.52,4.38,.51);
      reflected+=vec3(1.03,.53,.25)*edgeLight;
      // A floor seen from outside the hall is nearly grazing. At
      // standing height the foot of the rail masks more of the sky.
      float grazing=1.-smoothstep(.045,.288,ray.y);
      float rough=mix(.383,.16,grazing)+.039*length(cameraPosition-floorPoint);
      float grain=(fract(sin(dot(floor(floorPoint.xz*66.),vec2(12.9898,78.233)))*43758.5453)-.5);
      ${historicExhibit ? historicRearReflection : tabletRearReflection}
      if(ray.x>.03 && floorPoint.x<${arcadeX}) {
        vec3 east=floorPoint+ray*((${arcadeX}-floorPoint.x)/ray.x);
        float arcade=band(east.z,8.09,18.04,rough)*band(east.y,2.15,5.43,.72);
        arcade*=1.-.73*band(east.z,${(arcadePosts[1] - 0.2).toFixed(2)},${arcadePosts[1] + 0.2},rough);
        float sun=band(east.z,${arcadePosts[1] + 0.17},${arcadePosts[2] - 0.18},rough);
        // Rail, low wall and the upper opening break the broad streak of sky.
        float light=band(east.y,2.56,5.32,.61);
        float post=band(east.z,${arcadePosts[0] - 0.2},${arcadePosts[0] + 0.2},rough);
        arcade*=1.-.79*post;
        arcade*=mix(.25+.75*grazing,1.,light);
        reflected*=1.-.87*arcade;
        reflected+=mix(vec3(.781,1.239,2.13),vec3(3.31,2.84,2.24),sun)*arcade;
      }
      if(ray.x<-.03 && floorPoint.x>${alcove.x}){
        vec3 west=floorPoint+ray*((${alcove.x}-floorPoint.x)/ray.x);
        float windowLight=band(west.z,${alcove.front},${alcove.end},rough)*band(west.y,2.33,4.57,.36);
        float bar=abs(fract((west.z-${alcove.front})/${(alcove.end - alcove.front) / 4})-.5);
        float frame=(1.-.38*smoothstep(.34,.55,bar))*(1.-.35*band(west.y,3.39,3.54,.134));
        reflected+=vec3(.43,.54,.729)*windowLight*frame;
      }
      float fade=1.-smoothstep(17.,31.,length(cameraPosition-floorPoint));
      float jamb=band(floorPoint.x,113.56,114.14,.27)*band(floorPoint.z,1.51,4.24,.33);
      outgoingLight*=1.-.38*jamb;
      // Cool bounce coming through the west window spreads over the
      // actual tiles. The wall below the sill stays in shadow.
      float dist=floorPoint.x-${alcove.x};
      float westSpill=band(floorPoint.z-.12*dist,${alcove.front},${alcove.end},.56);
      westSpill*=smoothstep(.2,.79,dist)*(1.-smoothstep(.72,3.5,dist));
      float eastSpill=band(floorPoint.x,${arcadeX - 4.48},${arcadeX + 0.31},2.48);
      eastSpill*=band(floorPoint.z,${arcadePosts[0]},${arcadePosts[2]},2.65);
      outgoingLight+=(vec3(.089,.106,.134)*westSpill+vec3(.244,.196,.159)*eastSpill)
        *courtLight*(.3+diffuseColor.g*10.);
      float contact=band(floorPoint.z,${alcove.front - 0.8},${alcove.end + 0.15},.3)
        *band(dist,.01,.26,.29);
      outgoingLight*=1.-.49*contact;
      float strength=.066+.308*pow(1.-clamp(ray.y,0.,1.),4.);
      outgoingLight=mix(outgoingLight,reflected*courtLight,strength*fade*(.97+grain*.08));
      ${historicExhibit ? historicFloorOcclusion : tabletFloorOcclusion}
      #include <opaque_fragment>
    `,
      );
  };
}
