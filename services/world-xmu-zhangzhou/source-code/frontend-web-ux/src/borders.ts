import { pitches, diamond } from "./sports-sites";
import * as T from "three";
import { width, height, resolution, xMin, zMin, Surface, type Land } from "./land";
import { wings } from "./survey";
import type { Plant } from "./plantings";

// Keep the survey's integer cell labels for collision. An independent linear
// coverage mask rounds the edges of paths and retains the shoreline. The
// fourth channel is near-ground ambient occlusion, in metres, at tree bases
// and along foundations. Construct this from the same geometry on each tier.
export function borders(land: Land, trees: readonly Plant[]) {
  const w = width >> 1,
    h = height >> 1,
    pixel = resolution * 2;
  const samples = new Uint8Array(w * h * 4);
  // Mark 24 m water patches during the existing terrain pass. The large
  // plane underneath dry land should not itself trigger a reflection.
  const wet = new Uint8Array((w >> 4) * (h >> 4));
  const mask = new Uint32Array(16);
  mask[Surface.Plaza] = mask[Surface.Path] = mask[Surface.Kerb] = 1;
  mask[Surface.Asphalt] = 257;
  mask[Surface.Water] = 65536;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const k = (j * width + i) * 2;
      const count =
        mask[land.data[k]!]! +
        mask[land.data[k + 1]!]! +
        mask[land.data[k + width]!]! +
        mask[land.data[k + width + 1]!]!;
      const at = (j * w + i) * 4;
      samples[at] = (count & 7) * 63;
      samples[at + 1] = ((count >> 8) & 7) * 63;
      samples[at + 2] = (count >> 16) * 63;
      if (count >= 65536 || land.data[k] === Surface.Swimming)
        wet[(j >> 4) * (w >> 4) + (i >> 4)] = 1;
    }
  }
  function shade(i: number, j: number, strength: number) {
    if (i < 0 || i >= w || j < 0 || j >= h || strength <= 0) return;
    const p = (j * w + i) * 4 + 3;
    samples[p] = Math.max(samples[p]!, Math.min(240, Math.round(strength)));
  }
  for (const wing of wings) {
    const col = (wing.x - xMin) / pixel - 0.5,
      row = (wing.z - zMin) / pixel - 0.5;
    const radius = (Math.hypot(wing.w, wing.d) / 2 + 7) / pixel;
    const c = Math.cos(wing.yaw),
      s = Math.sin(wing.yaw);
    for (let i = Math.ceil(col - radius); i <= col + radius; i++)
      for (let j = Math.ceil(row - radius); j <= row + radius; j++) {
        const dx = (i - col) * pixel,
          dz = (j - row) * pixel;
        const x = Math.max(0, Math.abs(c * dx - s * dz) - wing.w / 2);
        const z = Math.max(0, Math.abs(s * dx + c * dz) - wing.d / 2);
        shade(i, j, 172 / (1 + 0.45 * (x * x + z * z)));
      }
  }
  for (const tree of trees) {
    const col = (tree.x - xMin) / pixel - 0.5,
      row = (tree.z - zMin) / pixel - 0.5;
    const r = Math.min(4.8, tree.radius * 0.68) / pixel + 0.48;
    for (let i = Math.ceil(col - r); i <= col + r; i++)
      for (let j = Math.ceil(row - r); j <= row + r; j++) {
        const rr = ((i - col) ** 2 + (j - row) ** 2) / (r * r);
        shade(i, j, (129 * (1 - rr)) / (1 + rr * 2.7));
      }
  }
  const map = new T.DataTexture(samples, w, h);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  const patches: T.Box3[] = [];
  const length = 16 * pixel;
  for (let j = 0; j < h >> 4; j++)
    for (let i = 0; i < w >> 4; i++) {
      if (!wet[j * (w >> 4) + i]) continue;
      const x = xMin + i * length,
        z = zMin + j * length;
      patches.push(
        new T.Box3(
          new T.Vector3(x - 1, -0.32, z - 1),
          new T.Vector3(x + length + 1, 0.1, z + length + 1),
        ),
      );
    }
  return { map, patches };
}

// Track tangents and straight sprint aprons share the rasterizer's centre
// and rotation. Apply the same transform to the lanes on the campus chart.
const number = (n: number) => n.toFixed(8);
function pair(n: number, s: number) {
  return "(north?" + number(n) + ":" + number(s) + ")";
}
function site(k: keyof (typeof pitches)[number]) {
  return pair(pitches[0]![k], pitches[1]![k]);
}
export const stadiumFrame = `
  vec2 trackCoords(vec2 p, bool north){
    vec2 q=p-vec2(${site("x")},${site("z")});
    float c=${pair(Math.cos(pitches[0]!.yaw), Math.cos(pitches[1]!.yaw))};
    float s=${pair(Math.sin(pitches[0]!.yaw), Math.sin(pitches[1]!.yaw))};
    return vec2(c*q.x-s*q.y,s*q.x+c*q.y);
  }
  float trackRadius(vec2 q,bool north){
    return length(vec2(max(0.,abs(q.x)-${site("cap")}),q.y));
  }
  float laneOffset(vec2 q,bool north,float r){
    float side=${site("radius")};
    vec2 run=q*${site("sprint")};
    if(run.x < -${site("cap")} && run.x > -${site("cap")}-27. && run.y >= side)
      return run.y-side;
    return r-side;
  }
  // The chute and turns share the painted surface. At their crossing,
  // draw both sets of lane markings. Stop the circular lines at lane six.
  float bendOffset(float r,bool north){return r-${site("radius")};}
  float lanes(bool north){return ${site("lanes")}*1.22;}
`;

export const athleticGround = `
 ${stadiumFrame}
 vec3 stadium(vec2 loc,bool north,float r,float gravel,vec2 p){
   float side=${site("radius")};
   float cap=${site("cap")};
   float lane=laneOffset(loc,north,r);
   float tolerance=max(.035,fwidth(r));
   float track=interval(lane,1.22,.046);
   vec2 run=loc*${site("sprint")};
   float stagger=trace(run.x+4.87*floor(lane/1.22)-18.,.06)*step(0.,run.y);
   float sprint=trace(run.x+cap+19.,.094)*step(0.,run.y);
   float bend=bendOffset(r,north);
   track=max(track,interval(bend,1.22,.046)*step(bend,lanes(north)+.12));
   float halfField=${site("half")};
   float edge=${site("width")}*.5;
   vec2 a=abs(loc);
   float line=max(trace(a.x-halfField,.098)*step(a.y,edge),trace(a.y-edge,.092)*step(a.x,halfField));
   line=max(line,max(trace(loc.x,.06)*step(a.y,edge),trace(length(loc)-8.7,.087)));
   line=max(line,max(trace(a.x-(halfField-13.),.082)*step(a.y,14.),trace(a.y-14.,.08)*step(halfField-13.,a.x)*step(a.x,halfField)));
   line=max(line,trace(length(vec2(a.x-halfField+10.,loc.y))-.18,.11));
   float turf=texture2D(meadow,p*.19).g;
   vec3 grass=vec3(.105,.287,.074)*(.59+.124*step(0.,sin(.48*loc.x))+.7*turf+.32*gravel);
   vec3 rubber=vec3(.535,.079,.047)*(.51+.86*gravel+.13*texture2D(asphalt,p*.017).r);
   vec3 paper=vec3(.89,.895,.84)*(.76+.37*gravel);
   if(north){
     // Aerial comparison VA1-0412: much stronger artificial turf
     // contrast, two grass cut-outs, a full area and a goal box.
     float band=smoothstep(-.10,.10,sin(loc.x*.754));
     grass=mix(vec3(.013,.095,.022),vec3(.132,.385,.031),band)*(.57+.56*turf+.36*gravel);
     rubber=vec3(.87,.125,.075)*(.66+.58*gravel+.10*texture2D(asphalt,p*.017).r);
     float into=halfField-a.x;
     line=max(trace(into,.106)*step(a.y,edge),trace(a.y-edge,.11)*step(0.,into));
     line=max(line,max(trace(loc.x,.092)*step(a.y,edge),trace(length(loc)-9.15,.096)));
     float box=max(trace(into-16.5,.093)*step(a.y,20.16),trace(a.y-20.16,.092)*step(into,16.5));
     box=max(box,max(trace(into-5.5,.093)*step(a.y,9.16),trace(a.y-9.16,.092)*step(into,5.5)));
     line=max(line,box*step(0.,into));
     float point=length(vec2(into-11.,loc.y));
     line=max(line,max(1.-smoothstep(.11,.20,point),trace(point-9.15,.096)*step(16.5,into)));
     line=max(line,trace(length(vec2(into,a.y-edge))-1.,.08)*step(0.,into)*step(a.y,edge));
     float tip=-loc.x-halfField-6.5;
     float wedge=min(tip,min(a.y-4.-.13*tip,29.-1.41*tip-a.y));
     vec3 apron=mix(rubber,vec3(.351,.319,.115)*(.75+.48*turf),smoothstep(-.13,.13,wedge));
     grass=mix(grass,apron,smoothstep(halfField+2.67,halfField+2.93,a.x));
   }
   grass=mix(grass,paper,line);
   if(!north){
     // EW49-02. Short radial stagger marks on the first turn and a
     // separate 100 m start. Offset angles are estimated from the photo.
     float turn=atan(-run.x-cap,max(.001,run.y));
     float index=clamp(floor(bend/1.22),0.,5.);
     float stepMark=trace((turn-(.596-.042*index))*r,.062);
     float stroke=stepMark*step(.0,run.y)*step(.0,bend)*step(bend,lanes(north));
     sprint=trace(run.x-cap+100.,.087)*step(side,run.y)*step(lane,lanes(north));
     sprint=max(sprint,trace(run.x-cap,.085)*step(side,run.y)*step(lane,lanes(north)));
     rubber=mix(rubber,vec3(.93,.629,.23),stroke);
     float apron=smoothstep(halfField+2.4,halfField+2.61,-loc.x);
     float wedge=min(-loc.x-(halfField+7.1),13.-abs(loc.y)-.84*(-loc.x-halfField-7.1));
     vec3 mixField=mix(rubber,vec3(.42,.392,.115)*(.72+.41*turf),smoothstep(-.08,.12,wedge));
     grass=mix(grass,mixField,apron);
     stagger=0.;
   }
   rubber=mix(rubber,paper,max(track,max(stagger,sprint)));
   vec3 col=mix(grass,rubber,smoothstep(-tolerance,tolerance,lane));
   float lip=lanes(north)+.52;
   col=mix(col,vec3(.53,.49,.43)*(.72+.46*gravel),smoothstep(lip-tolerance,lip+tolerance,lane));
   return mix(col,paper,max(trace(lane,.066),trace(lane-lanes(north),.064)));
 }

 // Small slopes and soil-to-grass transitions, with foul lines terminating
 // on the outfield arc. Centre of the back of home plate at q=(0,0).
 vec3 ballpark(vec2 p,float f,float grit){
   vec2 q=vec2(${number(diamond.x)},${number(diamond.z)})-p;
   float around=length(max(q-vec2(${number(diamond.offset)}),vec2(0.)));
   float base=${number(diamond.base)};
   float line=trace(min(abs(q.x),abs(q.y)),.076)*step(-.15,min(q.x,q.y));
   float dirt=length(q-vec2(9.));
   float infield=min(abs(dirt-26.)-4.6,max(q.x,q.y)-base-1.25);
   infield=max(infield,-min(q.x,q.y)-1.25);
   infield=max(infield,min(min(q.x,q.y),base-max(q.x,q.y))-1.3);
   infield=min(infield,min(length(q)-4.55,length(q-vec2(13.))-2.67));
   infield=min(infield,${number(diamond.r)}-2.35-around);
   vec3 clay=vec3(.438,.211,.091)*(.44+f+.26*grit);
   vec3 turf=texture2D(meadow,p*.13).rgb*vec3(.93,1.17,.73)*(.9+.12*step(0.,sin(.41*q.x)));
   vec3 color=mix(turf,clay,1.-smoothstep(-.09,.08,infield+.18*(grit-.5)));
   return mix(color,vec3(.875,.868,.759),line);
 }
`;
