// International Academic Exchange Centre. Finishes for these rooms are only
// compiled when one of their layouts is loaded. No photograph is a texture.
import { Layout, range, halfTurn as H } from "./layout";
import { edge, wall, type Side, windowWall } from "./room";
export function stoneShader() {
  return `
  if(f==32 || f==33){
    // Fold the front slab about its bookmatch. Floor bands run across
    // tile boundaries. Integrate fine veins across the pixel footprint.
    vec2 t=f==33?vP.xz:vec2(abs(uv.x),uv.y);
    vec2 b=vec2(t.x-.59*t.y,t.y+.65*t.x);
    float coarse=grain(t*.011);
    float waist=grain(b*vec2(.052,.023)+coarse*.009);
    float fine=grain(b*vec2(.203,.063));
    float pattern=t.x*.92+t.y*(f==32?-.88:.73)+coarse*.56+waist*.13+fine*.057;
    float width=clamp(fwidth(pattern),.001,.34);
    float vein=abs(fract(pattern*1.47)-.5);
    float seam1=1.-smoothstep(.007,.024+width,vein);
    float vein2=abs(fract((pattern*.53+t.x*.27+waist*.061)*7.)-.5);
    float seam2=1.-smoothstep(.005,.019+width*3.,vein2);
    float lines=(seam1*.65+seam2*.21)*(.61+.76*waist)*min(1.,.057/width);
    if(f==33){
      base*=.87+.49*coarse+.44*waist+.22*fine;
      base+=vec3(.63,.67,.65)*lines;
      base*=1.-.32*seam(t/.9,.0017);
    }else{
      base*=1.-lines+.17*waist+.22*coarse+.081*fine;
      base*=1.-.43*(1.-smoothstep(.011,.147+width,vein))*(.54+.63*coarse);
    }
  }else if(f==34){
    vec2 t=uv+offset;
    float ripple=grain(t*.016)*.116+grain(t*.062)*.05;
    float longGrain=grain(vec2(t.x*.009,(t.y+ripple)*.173));
    float fine=grain(t*vec2(.087,.59));
    base*=1.+longGrain*.274+fine*.19+.124*grain(t*1.13);
    base*=1.-.26*seam(t/vec2(1.86,.86),.0019);
  }else if(f==35){
    vec2 t=vP.xz;
    float pools=grain(t*.012)+.29*grain(t*.034)+.08*grain(t*.178);
    vec2 p=t*vec2(39.,69.);
    float edge=1.-smoothstep(.005,.021+fwidth(pools),abs(pools-.097));
    base*=.89+.41*grain(t*1.512)+.32*grain(t*vec2(.045,.533))+.24*pools;
    base=mix(base,vec3(.72,.49,.23),edge*.55);
    base+=vec3(.21,.19,.17)*smoothstep(.185,.31,pools);
    base*=1.+.141*sin(p.y*6.28)*(1.-smoothstep(.16,.6,fwidth(p.y)));
  }else if(f==36){
    float t=uv.x/.113;
    base*=.83+.149*sin(t*6.283)+.035*cos(t*12.57)+.073*grain(uv*2.);
    base=mix(base,vec3(.797,.94,1.),.37);
  }
`;
}

export function chamber(
  id: string,
  w: number,
  d: number,
  h: number,
  floor: string,
  skip: Side[] = [],
  walls = "travertine",
  eye = 1.51,
) {
  const r = new Layout(id, w, d, h, eye);
  r.stoneShader = stoneShader;
  r.floor(floor, 0, 0, w, d);
  for (const side of ["front", "back", "left", "right"] as const)
    if (!skip.includes(side)) edge(r, side, (width) => wall(r, width, walls));
  r.box("chalk", 0, h + 0.053, 0, w + 0.2, 0.106, d + 0.2);
  return r;
}
export function cove(
  r: Layout,
  x: number,
  z: number,
  w: number,
  d: number,
  lit = true,
  drop = 0.133,
) {
  const y = r.height - drop / 2;
  r.at(x, z, 0, () => {
    for (const s of [-1, 1]) {
      r.box("chalk", s * (w / 2 - 0.13), y, 0, 0.26, drop, d);
      r.box("chalk", 0, y, s * (d / 2 - 0.13), w - 0.52, drop, 0.26);
      const f = lit ? "warm" : "slat";
      r.box(f, s * (w / 2 - 0.262), r.height - 0.056, 0, 0.031, 0.068, d - 0.51);
      r.box(f, 0, r.height - 0.056, s * (d / 2 - 0.262), w - 0.51, 0.068, 0.031);
    }
  });
}
export function fins(r: Layout, x: number, z: number, w: number, d: number, rot = 0) {
  const n = Math.max(2, Math.round(w / 0.129));
  r.at(x, z, rot, () => {
    r.box("slat", 0, r.height - 0.011, 0, w, 0.022, d);
    range(n, w / n, (u) => r.box("bronzeOak", u, r.height - 0.058, 0, (w / n) * 0.55, 0.097, d));
  });
}
export function downlights(
  r: Layout,
  x: number,
  z: number,
  nx: number,
  nz: number,
  dx: number,
  dz: number,
  drop = 0.032,
) {
  range(nx, dx, (u) =>
    range(nz, dz, (v) => {
      r.round("iron", x + u, r.height - drop, z + v, 0.125, 0.018);
      r.round("warm", x + u, r.height - drop - 0.012, z + v, 0.103, 0.011);
    }),
  );
}
export function curtainWindow(r: Layout, w: number, sides = true) {
  windowWall(r, w, r.height, 0.127, false);
  const h = r.height;
  r.solid("curtainNet", 0, h * 0.493, 0.081, w - 0.04, h * 0.964, 0.028);
  if (sides) for (const s of [-1, 1]) gather(r, s * (w * 0.5 - 0.267), 0.201, 0.534);
}
export function gather(r: Layout, x: number, z: number, w: number, rot = 0, cloth = "tanCurtain") {
  const h = r.height - 0.083,
    n = Math.ceil(w / 0.112);
  r.at(x, z, rot, () => {
    r.barrier(0, 0, w, 0.138);
    range(n, w / n, (u) => {
      r.box(cloth, u, h / 2 + 0.041, 0, w / n + 0.011, h, 0.065);
      r.oval(cloth, u, h / 2 + 0.041, 0.038, (w / n) * 1.04, h * 1.02, 0.104);
    });
  });
}
// A tub armchair with a bent back supported on two raked end frames.
export function armchair(
  r: Layout,
  x: number,
  z: number,
  yaw: number,
  finish = "firVelvet",
  w = 0.766,
  trim = "bronzeOak",
  height = 0.921,
) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, w, 0.683, 0, false, height);
    for (const s of [-1, 1]) {
      r.box(trim, s * (w * 0.5 - 0.032), 0.366, -0.217, 0.049, 0.759, 0.053, 0, 0.25);
      r.box(trim, s * (w * 0.5 - 0.032), 0.291, 0.229, 0.059, 0.592, 0.049, 0, -0.17);
      r.box(trim, s * (w * 0.5 - 0.032), 0.589, 0.024, 0.063, 0.054, 0.68, 0, 0.025);
      r.oval(trim, s * (w * 0.5 - 0.032), 0.613, 0.02, 0.065, 0.029, 0.68);
    }
    r.box(trim, 0, 0.332, 0, w - 0.066, 0.092, 0.632);
    r.box(finish, 0, 0.414, 0.022, w - 0.095, 0.118, 0.618);
    r.oval(finish, 0, 0.466, 0.017, w - 0.096, 0.052, 0.602);
    r.box(finish, 0, (height + 0.394) / 2, -0.263, w - 0.091, height - 0.394, 0.133, 0, -0.131);
    r.oval(finish, 0, height - 0.015, -0.286, w - 0.093, 0.061, 0.142);
    for (const s of [-1, 1]) r.box(finish, s * (w * 0.5 - 0.096), 0.511, 0.01, 0.087, 0.176, 0.541);
  });
}
export function cafeChair(r: Layout, x: number, z: number, yaw: number, finish = "eggshell") {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.59, 0.543, 0, false, 0.853);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        r.box("slat", s * 0.205, 0.221, t * 0.188, 0.034, 0.453, 0.041, 0, -0.057 * t, 0.103 * s);
    r.round("slat", 0, 0.394, 0, 0.538, 0.058);
    r.round(finish, 0, 0.449, 0, 0.499, 0.099);
    range(13, H / 14, (angle) => {
      r.box(
        finish,
        0.267 * Math.sin(angle),
        0.622,
        -0.267 * Math.cos(angle),
        0.068,
        0.414,
        0.061,
        -angle,
      );
      r.box(
        "bronzeOak",
        0.267 * Math.sin(angle),
        0.824,
        -0.267 * Math.cos(angle),
        0.077,
        0.031,
        0.075,
        -angle,
      );
    });
  });
}
export function lampPair(r: Layout, x: number, z: number, span: number, y: number) {
  range(2, span, (u) => {
    r.box("iron", x + u, y + 0.331, z, 0.044, 0.655, 0.043);
    r.oval("brass", x + u, y + 0.152, z, 0.153, 0.305, 0.154);
    r.round("brass", x + u, y + 0.043, z, 0.229, 0.064);
    r.round("black", x + u, y + 0.508, z, 0.384, 0.223);
    r.round("warm", x + u, y + 0.397, z, 0.369, 0.023);
  });
}
export function screenTable(r: Layout, x: number, z: number, width: number, yaw = 0) {
  r.at(x, z, yaw, () => {
    r.solid("bronzeOak", 0, 0.306, 0, width, 0.585, 0.433);
    range(Math.round(width / 0.51), width / Math.round(width / 0.51), (u) =>
      r.box("putty", u, 0.323, 0.227, width / Math.round(width / 0.51) - 0.012, 0.513, 0.02),
    );
    r.box("carrara", 0, 0.614, 0, width + 0.026, 0.046, 0.49);
    r.box("black", 0, 1.427, -0.164, width * 0.731, width * 0.424, 0.075);
    r.box("cloudMural", 0, 1.427, -0.12, width * 0.711, width * 0.403, 0.014);
  });
}
export function coffers(r: Layout, w: number, d: number, h = r.height) {
  cove(r, 0, 0, w, d);
  range(2, w - 0.65, (x) => r.box("bronzeOak", x, h - 0.149, 0, 0.021, 0.026, d - 0.6));
  range(2, d - 0.65, (z) => r.box("bronzeOak", 0, h - 0.149, z, w - 0.6, 0.026, 0.021));
}
