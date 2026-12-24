import { Layout, range, quarterTurn as Q, rad } from "./layout";
import { glass } from "./room";
import { leafDoor } from "./elements";
import { vaultedRoof } from "./sports-roof";

// Still-water study at the registered time. Normal-only, band-limited
// ripples. The depth and dimensions are local modelling estimates. All
// viewpoints stay in air, with rays ending on the bed or a side wall.
function waterShader() {
  return `
vec2 rippleSlope(vec2 p,vec2 k,float strength,float phase){
  float q=dot(p,k)+phase;
  return normalize(k)*cos(q)*strength*(1.-smoothstep(.82,3.,fwidth(q)));
}
vec3 waterColour(vec3 eye){
  vec2 p=vLocal.xz, size=vSize.xz*.5;
  vec2 slope=rippleSlope(p,vec2(11.2,6.),.0019,1.2)
    +rippleSlope(p,vec2(-27.5,31.4),.0039,3.1)
    +rippleSlope(p,vec2(84.,-33.),.0042,0.)
    +rippleSlope(p,vec2(65.,141.),.0031,1.);
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  float cosine=clamp(dot(eye,normal),0.,1.);
  float f=.0204+.9796*pow(1.-cosine,5.);
  vec3 ray=refract(-eye,normal,1./1.333);
  vec2 t=(size-sign(ray.xz)*p)/max(abs(ray.xz),vec2(.0001));
  float bottom=1.45/max(-ray.y,.01), dist=min(bottom,min(t.x,t.y));
  vec2 hit=p+dist*ray.xz;
  float lane=size.x/4.;
  float stripe=abs(fract(hit.x/lane)-.5)*lane;
  float end=size.y-abs(hit.y);
  float line=min(max(stripe-.123,1.87-end),max(abs(end-1.94)-.117,stripe-.515));
  float aa=max(.002,fwidth(line)*.52);
  vec3 tile=mix(vec3(.003,.012,.128),vec3(.019,.303,.692),smoothstep(-aa,aa,line));
  if(dist<bottom)tile=vec3(.052,.288,.38);
  tile*=1.-.29*seam(hit/.108,.014);
  vec3 trans=exp(-dist*vec3(.86,.31,.132));
  vec3 bed=mix(vec3(.002,.076,.194),tile,trans);
  vec2 uv=gl_FragCoord.xy/uImage;
  uv.y=1.-uv.y;
  float safe=smoothstep(.001,.044,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
  vec3 reflected=texture2D(uMirror,uv+slope*safe*.92).rgb;
  return mix(bed,reflected,f);
}`;
}
function highSeat(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 1.08, 1.4, 0, false, 2.25);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1])
        r.box("ivory", s * 0.47, 0.98, t * 0.473, 0.072, 2.064, 0.077, 0, -0.286 * t);
      r.box("ivory", s * 0.47, 1.99, 0, 0.065, 0.076, 1.05);
      r.box("ivory", s * 0.47, 1.862, 0.425, 0.062, 0.354, 0.062);
    }
    for (let i = 0; i < 6; i++)
      r.box("ivory", 0, 0.197 + 0.279 * i, 0.719 - 0.078 * i, 1.025, 0.064, 0.146);
    r.box("ivory", 0, 1.73, 0, 1.02, 0.101, 0.96);
    r.box("ivory", 0, 2.003, -0.429, 1.013, 0.556, 0.091, 0, -0.16);
  });
}
function ropes(r: Layout) {
  range(7, 2.5, (x, i) => {
    const colour = ["blueTape", "teal", "#55b9aa", "#ebe091", "#55b9aa", "teal", "blueTape"][i]!;
    r.round("putty", x, 0.018, 0, 0.026, 50, Q);
    range(200, 0.25, (z) => {
      const f = Math.abs(z) > 20 ? "redCloth" : colour;
      r.round(f, x, 0.012, z, 0.102, 0.201, Q);
      r.round(f, x, 0.012, z + 0.103, 0.114, 0.021, Q);
    });
  });
  range(8, 2.5, (x, i) => {
    r.barrier(x, 25.375, 0.653, 0.694, 0, false, 0.751);
    r.box("ivory", x, 0.051, 25.375, 0.669, 0.098, 0.677);
    r.box("ivory", x, 0.355, 25.393, 0.454, 0.607, 0.445);
    r.box("steel", x, 0.653, 25.335, 0.676, 0.075, 0.659, 0, -0.065);
    r.box("slate", x, 0.698, 25.335, 0.667, 0.018, 0.657, 0, -0.065);
    r.sign(String(i + 1), x, 0.384, 25.621, 0.391, 0.442, 0, "ivory");
    for (const s of [-1, 1])
      r.sign(String(i + 1), x + s * 0.228, 0.364, 25.391, 0.399, 0.439, s * Q, "ivory");
  });
}
function sideGallery(r: Layout, side: number) {
  r.at(10 * side, 0, -side * Q, () => {
    r.box("chalk", 0, 3.824, -4.62, 50.35, 0.226, 7.83);
    r.box("base", 0, 4.194, -1.155, 50, 0.692, 0.291);
    r.box("leaf", 0, 4.597, -1.226, 50, 0.17, 0.386);
    range(9, 6.25, (x) => {
      r.pillar("chalk", x, -2.55, 0.509, 3.958);
      r.box("merbau", x, 5.023, -1.048, 0.183, 1.39, 0.215);
      r.box("base", x, 3.602, -4.37, 0.284, 0.335, 7.19);
    });
    range(4, 6.25, (x) => {
      const u = x - side * 12.5;
      glass(r, u, -6.899, 6.25, 3.69);
      r.box("day", u, 1.83, -10.817, 8.15, 5.168, 0.077);
      r.box("denim", u, 1.643, -9.337, 6.25, 3.298, 0.03);
      range(5, 1.09, (v) => {
        r.box("far", u + v, 1.833, -9.29, 0.996, 2.914, 0.043);
        r.box("sprout", u + v, 0.672, -9.24, 1.043, 0.632, 0.047);
      });
      range(4, 1.339, (v) => {
        r.box("iron", u + v, 0.531, -8.25, 0.527, 1.062, 0.121, 0, 0.24);
        r.box("graphite", u + v, 0.166, -7.92, 0.66, 0.265, 1.318);
        r.box("moss", u + v, 1.756, -7.104, 0.312, 3.51, 0.134);
      });
    });
    const outer = side * 12.5;
    if (side > 0) {
      r.box("day", outer, 2.27, -8.44, 26.775, 7.41, 0.167);
      r.solid("chalk", outer, 0.205, -6.905, 25, 0.408, 0.244);
      r.box("sprout", outer, 0.55, -7.221, 25, 0.538, 0.572);
      range(74, 0.332, (u, i) => {
        const height = 0.93 + 0.514 * Math.sin(0.74 * i);
        r.oval(i % 2 ? "sprout" : "leaf", outer + u, height, -7.493, 0.92, 0.822, 0.919);
      });
      range(4, 5.34, (u, i) => {
        const x = outer + u;
        r.pillar("ivory", x, -6.85, 0.547, 3.81);
        if (i === 0) return;
        r.solid("walnut", x - 1.276, 0.389, -4.556, 1.432, 0.777, 0.791);
        for (const s of [-1, 1])
          r.solid("oak", x - 1.276, 0.208, -4.556 + s * 0.818, 1.585, 0.414, 0.323);
      });
    } else {
      r.solid("chalk", outer, 1.859, -6.967, 25, 3.718, 0.156);
      range(22, 1.027, (u) => r.solid("steel", outer + u, 0.494, -6.554, 0.976, 0.984, 0.47));
    }
    r.barrier(0, -7.025, 50, 0.096);
  });
}
export function swimmingPool(id: string) {
  const r = new Layout(id, 34, 62, 7.36, 1.548);
  r.waterShader = waterShader;
  // No invisible support beneath the pool. The gutter, platform and starting
  // end are one continuous walking surface around a non-traversable basin.
  r.box("laneWater", 0, -0.102, 0, 20, 0.204, 50);
  r.barrier(0, 0, 20, 50, 0, false, 0.198, -1.45);
  for (const s of [-1, 1]) {
    r.floor("deck", s * 13.5, 0, 7, 50);
    r.floor("deck", 0, s * 28, 34, 6);
    r.box("putty", s * 10.098, 0.002, 0, 0.196, 0.005, 50);
    r.box("ochre", s * 10.639, 0.002, 0, 0.294, 0.005, 50);
    r.box("base", 0, 0.002, s * 25.114, 20, 0.005, 0.228);
    r.box("ochre", 0, 0.002, s * 25.72, 21.5, 0.005, 0.283);
    sideGallery(r, s);
    highSeat(r, s * 13.491, s * 6.84, -s * Q);
  }
  ropes(r);
  vaultedRoof(r, 22.1, 50.21, 5.53, 1.823, 8, "merbau", false);
  r.solid("clayBrick", 0, 1.84, -31.073, 34, 3.68, 0.146);
  r.box("ivory", 0, 3.695, -27.53, 34, 0.24, 7.11);
  r.box("chalk", 0, 4.151, -24.779, 34, 0.958, 0.241);
  range(5, 6.62, (x) => r.solid("chalk", x, 1.832, -30.8, 0.617, 3.664, 0.446));
  for (const x of [-9.137, -1.451, 4.557, 13.841]) leafDoor(r, x, -30.91, 0, "putty");
  for (const x of [-5.383, 8.521]) {
    r.solid("charcoal", x, 1.429, -30.704, 2.753, 2.857, 0.151);
    glass(r, x, -30.609, 2.754, 2.862);
  }
  r.box("blueCloth", 3.472, 0.007, -28.119, 1.436, 0.011, 4.536);
  for (const x of [-11.85, 2.146, 6.156]) {
    r.box("walnut", x, 0.42, -30.24, 1.795, 0.091, 0.426);
    r.barrier(x, -30.24, 1.795, 0.426, 0, false, 0.468);
    for (const s of [-1, 1]) r.box("iron", x + s * 0.757, 0.195, -30.24, 0.068, 0.39, 0.351);
  }
  r.solid("earth", 0, 0.34, 30.896, 34, 0.68, 0.224);
  r.box("leaf", 0, 0.922, 30.968, 34, 0.583, 0.631);
  r.box("day", 0, 2.51, 36, 53, 13, 0.04);
  range(6, 6.9, (x, i) => {
    const y = 2.26 + 0.24 * (i % 3);
    r.box("ivory", x, y * 0.5, 34, 6.7, y, 0.179);
    for (const s of [-1, 1])
      r.box("terracotta", x + s * 1.69, y + 0.657, 34, 3.759, 0.163, 1.42, 0, 0, -s * 0.39);
    range(5, 1.23, (u) => r.box("far", x + u, y - 0.491, 33.87, 0.632, 0.842, 0.044));
  });
  r.station("VT141", -0.521, -25.871, rad(-85));
  r.station("VT142", -0.039, 25.549, rad(-21));
  return r;
}
