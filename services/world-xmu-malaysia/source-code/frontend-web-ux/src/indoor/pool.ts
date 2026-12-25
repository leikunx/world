import { prayerLanding, startingDeck } from "./pool-landing";
import { Layout, range, quarterTurn as Q, rad } from "./layout";
import { poolWindows } from "./pool-gallery";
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
    r.barrier(0, 0, 1.08, 1.602, 0, false, 2.25);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1])
        r.box("ivory", s * 0.47, 0.98, t * 0.473, 0.072, 2.064, 0.077, 0, -0.286 * t);
      // VT142 looks across the side braces. Their span tapers with
      // the legs, distinct from the steps on the water-facing side.
      for (const y of [0.245, 0.615, 0.985, 1.355]) {
        const span = 2 * (0.473 + (0.98 - y) * Math.tan(0.286));
        r.box("ivory", s * 0.471, y, 0, 0.086, 0.077, span);
      }
      for (const t of [-1, 1]) r.box("ivory", s * 0.47, 0.036, t * 0.746, 0.132, 0.072, 0.131);
      r.box("ivory", s * 0.47, 1.99, 0, 0.065, 0.076, 1.05);
      r.box("ivory", s * 0.47, 1.862, 0.425, 0.062, 0.354, 0.062);
    }
    for (let i = 0; i < 6; i++)
      r.box("ivory", 0, 0.197 + 0.279 * i, 0.707 - 0.082 * i, 1.025, 0.064, 0.146);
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
      r.round(Math.abs(z) > 20 ? "putty" : f, x, 0.012, z + 0.103, 0.114, 0.035, Q);
    });
  });
  range(8, 2.5, (x, i) => {
    r.barrier(x, 25.375, 0.653, 0.694, 0, false, 0.751);
    r.box("ivory", x, 0.051, 25.375, 0.669, 0.098, 0.677);
    r.box("ivory", x, 0.355, 25.393, 0.454, 0.607, 0.445);
    r.box("steel", x, 0.653, 25.335, 0.676, 0.075, 0.659, 0, -0.065);
    r.box("slate", x, 0.698, 25.335, 0.667, 0.018, 0.657, 0, -0.065);
    // VT142: towards the Prayer Room the first legible side number
    // is 6. On the other side of the same viewpoint it is 3, then 2.
    const number = String(8 - i);
    r.sign(number, x, 0.379, 25.621, 0.399, 0.502, 0, "laneNumber");
    for (const side of [-1, 1]) {
      r.round("chrome", x + side * 0.205, 0.337, 25.052, 0.029, 0.385);
      r.round("chrome", x + side * 0.205, 0.482, 25.171, 0.029, 0.249, Q);
    }
    r.round("chrome", x, 0.162, 25.052, 0.032, 0.51, 0, Q);
    for (const s of [-1, 1])
      r.sign(number, x + s * 0.228, 0.364, 25.391, 0.407, 0.529, s * Q, "laneNumber");
  });
}
function poolTable(r: Layout, centre: number) {
  r.at(centre, -4.556, 0, () => {
    // A timber A-frame carries the planks on both sides, leaving
    // the slots and the space below the seating open to view.
    r.barrier(0, 0, 1.432, 0.791, 0, false, 0.777);
    range(5, 0.161, (z) => r.box("walnut", 0, 0.751, z, 1.432, 0.052, 0.147));
    for (const s of [-1, 1]) {
      r.barrier(0, s * 0.818, 1.585, 0.323, 0, false, 0.414);
      for (const t of [-1, 1]) {
        r.box("oak", 0, 0.389, s * 0.818 + t * 0.083, 1.585, 0.05, 0.155);
        r.box("oak", s * 0.523, 0.367, t * 0.371, 0.082, 0.804, 0.08, 0, -0.493 * t);
        r.round("steel", s * 0.568, 0.307, t * 0.405, 0.037, 0.022, 0, Q);
      }
      r.box("walnut", s * 0.523, 0.663, 0, 0.089, 0.124, 0.746);
      r.box("oak", s * 0.523, 0.313, 0, 0.091, 0.103, 1.844);
    }
    r.box("walnut", 0, 0.605, 0, 1.074, 0.101, 0.089);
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
        poolTable(r, x - 1.276);
      });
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
    r.box("putty", 0, 0.002, s * 25.12, 20, 0.005, 0.24);
    r.box("ochre", 0, 0.002, s * 25.72, 21.5, 0.005, 0.283);
    sideGallery(r, s);
    // Looking down the lanes from VT142, the chairs are at about
    // +3 and -49 degrees. Each sits between, not behind, the piers.
    if (s === 1) highSeat(r, 13.24, -4.22, -Q);
    else highSeat(r, -13.203, 1.246, Q);
  }
  poolWindows(r);
  ropes(r);
  vaultedRoof(r, 22.1, 50.21, 5.53, 1.823, 8, "merbau", false);
  poolEntrance(r);
  prayerLanding(r);
  startingDeck(r);
  r.station("VT141", -0.521, -25.871, rad(-85));
  r.station("VT142", -0.039, 25.549, rad(-21));
  return r;
}

// VT141 shows the poolside entrances. No part beyond either changing
// threshold or behind the numbered doors has been surveyed.
function poolEntrance(r: Layout) {
  const male = -5.02,
    female = 3.1;
  const gap = 1.46;
  const span = (left: number, right: number) =>
    r.solid("clayBrick", (left + right) / 2, 1.84, -31.073, right - left, 3.68, 0.146);
  span(-17, male - gap / 2);
  span(male + gap / 2, female - gap / 2);
  span(female + gap / 2, 17);
  r.box("ivory", 0, 3.695, -27.53, 34, 0.24, 7.11);
  r.box("chalk", 0, 4.151, -24.779, 34, 0.958, 0.241);
  r.box("tile", 0, 0.001, -29.906, 34, 0.003, 2.18);
  for (const x of [-13.24, -6.24, 4.29, 12.71])
    r.solid("chalk", x, 1.832, -30.85, 0.706, 3.664, 0.526);
  r.pillar("ivory", -1.42, -30.76, 0.538, 3.68);

  for (const [x, side, word] of [
    [male, 1, "MEN"],
    [female, -1, "WOMEN"],
  ] as const) {
    const a = x + side * (gap / 2 + 0.24);
    // A return and shaded jambs allow the reveal to read in profile.
    r.barrier(x, -31.035, gap, 0.07);
    r.box("charcoal", x, 1.405, -32.925, gap, 2.81, 0.08);
    r.box("ivory", x, 3.227, -31.068, gap, 0.894, 0.16);
    r.box("slate", x, 2.779, -31.947, gap, 0.09, 1.913);
    for (const s of [-1, 1]) {
      r.box("porcelain", x + s * (gap / 2 + 0.033), 1.379, -31.963, 0.066, 2.758, 1.978);
      r.box("steel", x + s * (gap / 2 - 0.075), 0.477, -30.955, 0.045, 0.954, 0.062);
    }
    for (let i = 0; i < 3; i++)
      r.box(
        i === 0 ? "slate" : "iron",
        x,
        0.08 + i * 0.081,
        -31.31 - i * 0.637,
        gap,
        0.161 + i * 0.162,
        0.638,
      );
    r.box("blueCloth", x, 0.007, -28.123, 1.085, 0.011, 5.743);
    r.box("ivory", a, 1.585, -30.984, 0.376, 0.522, 0.027);
    r.sign(word, a, 1.41, -30.968, 0.347, 0.108, 0, "ivory");
    const f = side === 1 ? "navy" : "scarlet";
    r.oval(f, a, 1.755, -30.958, 0.075, 0.075, 0.021);
    r.box(f, a, 1.652, -30.958, 0.09, 0.106, 0.017);
    if (side < 0) r.box(f, a, 1.597, -30.958, 0.15, 0.061, 0.017);
    for (const s of [-1, 1]) {
      r.box(f, a + s * 0.071, 1.652, -30.958, 0.028, 0.12, 0.017, 0, 0, s * 0.217);
      r.box(f, a + s * 0.027, 1.542, -30.958, 0.032, 0.118, 0.017);
    }
  }
  for (const [x, no, title] of [
    [-2.22, "307", "FIRST AID\nROOM"],
    [-0.56, "306", "SWIMMING\nTRAINING ROOM"],
  ] as const) {
    leafDoor(r, x, -30.91, 0, "silver", 1.064);
    r.box("iron", x, 1.102, -30.869, 0.016, 2.19, 0.008);
    r.sign(no + "\n" + title, x + 0.211, 1.571, -30.861, 0.513, 0.509, 0, "ivory");
  }
  r.box("cobalt", -2.22, 2.394, -30.957, 1.106, 0.181, 0.036);
  r.box("teal", -2.22, 2.266, -30.957, 1.106, 0.076, 0.036);
  for (const x of [-9.137, 5.166, 13.841]) leafDoor(r, x, -30.91, 0, "putty");
  r.sign("NOTICE\nSWIMMING POOL", 1.089, 2.24, -30.977, 1.217, 0.712, 0, "ivory");
  for (const [i, f] of ["ivory", "azure", "chalk", "peach"].entries()) {
    const x = -3.69 + i * 0.22;
    r.box(f, x, 1.715, -30.985, 0.207, 0.358, 0.018);
    range(4, 0.038, (y) => r.box("slate", x, 1.718 + y, -30.972, 0.143, 0.009, 0.005));
  }
  for (const [x, w] of [
    [-11.85, 1.795],
    [-7.745, 1.776],
    [-3.473, 1.136],
    [2.146, 0.48],
    [1.108, 0.46],
    [6.516, 1.786],
  ] as const) {
    const stand = x > 0 && x < 3;
    const y = stand ? 0.689 : 0.416;
    r.box(stand ? "slate" : "walnut", x, y, -30.24, w, 0.075, 0.426);
    r.barrier(x, -30.24, w, 0.426, 0, false, y + 0.04);
    for (const s of [-1, 1])
      r.box("iron", x + s * (w * 0.5 - 0.076), y / 2, -30.24, 0.046, y, 0.345);
  }
}
