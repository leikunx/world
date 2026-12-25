// VT207 and VT208: upholstered seats and timber arms recur, but the
// projection room has an open table well instead of a pale inlay.
import { type Layout, range, halfTurn as H, quarterTurn as Q } from "./layout";
import { chamber, cove, curtainWindow, downlights, stoneShader } from "./exchange";

import { edge } from "./room";
import { leafDoor } from "./elements";

function meetingFinish() {
  return (
    stoneShader() +
    `
    // Bounced ceiling light and the reflection of the shade along the desk.
    if(f==1||f==12){
      if(n.y>.96 && abs(vP.y-.7765)<.003){
        vec3 ray=reflect(normalize(vP-cameraPosition),n);
        vec2 hit=vP.xz+ray.xz*(uCeiling-vP.y)/max(.046,ray.y);
        vec2 r=abs(hit)/vec2(2.4,4.36);
        float cove=1.-smoothstep(.74,1.42,max(r.x,r.y));
        vec2 q=abs(fract(hit/vec2(2.7,2.33))-.5);
        float lamp=1.-smoothstep(.037,.17,length(q));
        base=base*1.32+vec3(.13,.089,.068)*(cove*.72+lamp);
        base*=.98+.034*grain(vP.xz*vec2(.011,.646));
      }
    }
    if(f==20 && n.y>.98){
      vec2 xy=vP.xz;
      base*=1.56+grain(xy*vec2(.64,.013))*.82;
      float runner=1.-smoothstep(.296,.323,abs(xy.x));
      base+=vec3(.324,.288,.229)*runner*(1.+.79*grain(xy*vec2(.564,.038)));
    }
    if(f==0||f==3){
      if(vP.y<1.28 && max(max(base.x,base.y),base.z)<.043){
        float a=dot(n,normalize(cameraPosition-vP));
        float trim=pow(1.-clamp(a,.0,1.),3.);
        base+=vec3(.067,.058,.052)*(.179+trim+max(n.y,.0)*.53);
      }
    }
  `
  );
}

function microphone(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.oval("graphite", 0, 0.802, 0, 0.118, 0.049, 0.199);
    r.box("iron", 0, 0.817, 0.046, 0.081, 0.028, 0.051);
    r.round("silver", 0, 0.835, 0.052, 0.019, 0.008);
    r.round("black", 0, 0.914, 0.012, 0.012, 0.232, 0.464);
    r.round("iron", 0, 1.069, 0.142, 0.012, 0.221, 1.057);
    r.round("charcoal", 0, 1.144, 0.266, 0.027, 0.092, 1.057);
    r.round("scarlet", 0, 1.119, 0.228, 0.022, 0.008, 1.057);
  });
}
function chair(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.barrier(0, 0, 0.732, 0.687, 0, false, 1.268);
    r.box("graphite", 0, 0.317, 0, 0.599, 0.296, 0.579);
    r.oval("black", 0, 0.453, 0, 0.673, 0.186, 0.635);
    r.box("graphite", 0, 0.819, -0.243, 0.651, 0.757, 0.139, 0, -0.156);
    r.oval("black", 0, 1.151, -0.261, 0.678, 0.218, 0.211, 0, -0.15);
    for (const s of [-1, 1]) {
      r.box("merbau", s * 0.331, 0.326, 0, 0.056, 0.602, 0.619);
      r.box("walnut", s * 0.339, 0.618, 0.012, 0.054, 0.059, 0.657, 0, 0.151);
      r.box("merbau", s * 0.33, 0.874, -0.269, 0.041, 0.681, 0.083, 0, -0.199);
      r.oval("black", s * 0.285, 0.801, -0.177, 0.141, 0.609, 0.147, 0, -0.215);
      r.oval("black", s * 0.321, 0.646, 0.05, 0.111, 0.066, 0.552, 0, 0.161);
    }
    for (const y of [0.673, 0.827, 0.981])
      r.oval("charcoal", 0, y, -0.136 - (y - 0.726) * 0.227, 0.494, 0.198, 0.173, 0, -0.176);
    r.oval("black", 0, 1.124, -0.16, 0.43, 0.251, 0.246, 0, -0.125);
  });
}
function desk(r: Layout, x: number, z: number, w: number, d: number, wood: string) {
  r.solid("slat", x, 0.373, z, w - 0.114, 0.74, d - 0.127);
  r.box("slat", x, 0.701, z, w, 0.075, d);
  r.box(wood, x, 0.756, z, w, 0.041, d);
}
function longTable(r: Layout, open: boolean) {
  const dz = open ? 5.57 : 3.194;
  const timber = open ? "walnut" : "merbau";
  for (const s of [-1, 1]) {
    desk(r, s * 0.987, 0, 1.073, 2 * dz, timber);
    range(open ? 11 : 6, open ? 0.983 : 1.039, (z) => {
      chair(r, s * 1.938, z, -s * Q);
      if (open) {
        r.round("chrome", s * 0.709, 0.782, z, 0.147, 0.016);
        r.round("graphite", s * 0.709, 0.793, z, 0.107, 0.011);
      }
    });
    range(6, open ? 1.821 : 1.029, (z) => microphone(r, s * (open ? 0.816 : 0.514), z, s * Q));
    desk(r, 0, s * (dz + 0.438), 3.047, 0.869, timber);
    range(!open && s < 0 ? 6 : 3, !open && s < 0 ? 0.801 : 0.987, (x) =>
      chair(r, x, s * (dz + 1.296), s > 0 ? H : 0),
    );
    microphone(r, 0, s * (dz + 0.212), s > 0 ? 0 : H);
    if (!open) {
      r.box("brass", s * 0.441, 0.76, 0, 0.021, 0.034, 2 * dz);
      r.box("bronzeOak", s * 0.453, 0.624, 0, 0.024, 0.162, 2 * dz);
    }
  }
  if (!open) {
    r.box("merbau", 0, 0.742, 0, 0.908, 0.052, 2 * dz);
    r.barrier(0, 0, 0.906, dz * 2, 0, false, 0.752);
    r.box("sage", 0, 0.744, 0, 0.479, 0.053, 2 * dz);
    r.box("glass", 0, 0.769, 0, 0.901, 0.012, 2 * dz);
  }
}
function display(r: Layout, x: number, z: number, yaw: number) {
  r.at(x, z, yaw, () => {
    r.box("teal", 0, 1.724, 0, 4.48, 3.442, 0.086);
    for (const s of [-1, 1]) {
      r.box("merbau", s * 3.121, 1.684, 0.037, 1.764, 3.368, 0.112);
      r.box("warm", s * 2.211, 1.699, 0.094, 0.032, 3.331, 0.059);
    }
    r.box("iron", 0, 1.668, 0.112, 2.348, 1.419, 0.122);
    r.box("screen", 0, 1.668, 0.186, 2.285, 1.352, 0.029);
    r.box("silver", 0, 0.971, 0.211, 0.134, 0.019, 0.012);
  });
}
function room824(id: string) {
  const r = chamber(id, 9.494, 12.862, 3.514, "sandWeave", ["front"], "ivory", 1.37);
  r.stoneShader = meetingFinish;
  edge(r, "front", (w) => curtainWindow(r, w, true));
  for (const s of [-1, 1]) {
    display(r, s * 4.676, -0.164, -s * Q);
    range(8, 1.061, (z) => chair(r, s * 4.11, z, -s * Q));
  }
  leafDoor(r, 4.617, 5.186, -Q, "bronzeOak", 1.142);
  r.box("merbau", 0, 1.726, 6.356, 5.622, 3.41, 0.096);
  r.box("brass", 0, 1.98, 6.228, 1.007, 0.933, 0.048);
  r.round("warm", 0, 1.987, 6.179, 0.687, 0.068, Q);
  longTable(r, false);
  for (let j = 0; j < 3; j++) {
    const w = 9.441 - 0.773 * j,
      d = 12.801 - 0.773 * j;
    cove(r, 0, 0, w, d, true, 0.334 - j * 0.081);
  }
  r.box("bronzeOak", 0, 3.467, 0, 4.812, 0.064, 8.923);
  r.box("warm", 0, 3.412, 0, 4.726, 0.062, 8.828);
  downlights(r, 0, 0, 4, 6, 2.715, 2.279, 0.341);
  r.entry(0.188, 5.278);
  r.station("VT207", 0.111, -0.236, 0.068);
  return r;
}
function room827(id: string) {
  const r = chamber(id, 10.673, 18.688, 3.833, "broadloom", ["back"], "ivory", 1.225);
  r.stoneShader = meetingFinish;
  edge(r, "back", (w) => curtainWindow(r, w, true));
  for (const s of [-1, 1]) {
    range(14, 1.043, (z) => chair(r, s * 4.724, z, -s * Q));
    leafDoor(r, s * 3.326, -9.244, 0, "birch", 1.34, true);
    r.sign("KELUAR", s * 3.326, 2.418, -9.184, 0.616, 0.193, 0, "teal");
    r.box("putty", s * 5.186, 1.231, 2.844, 0.21, 1.773, 0.534);
  }
  longTable(r, true);
  r.box("black", 0, 2.344, -9.268, 4.017, 2.215, 0.088);
  r.box("linen", 0, 2.344, -9.213, 3.922, 2.145, 0.034);
  r.box("black", 0, 3.528, -9.175, 4.193, 0.094, 0.112);
  r.solid("black", -2.218, 0.588, -7.59, 0.674, 1.176, 0.487);
  r.box("graphite", -2.218, 1.189, -7.59, 0.721, 0.121, 0.566, 0, 0.139);
  r.round("chalk", -2.218, 0.928, -7.317, 0.278, 0.036, Q);
  range(14, 0.757, (x) =>
    range(23, 0.809, (z, j) => {
      r.box("linen", x, 3.726, z, 0.748, 0.111, 0.796);
      if (j % 4 === 0 && x > -0.9 && x < 0.9) r.box("lamp", x, 3.649, z, 0.599, 0.062, 0.316);
    }),
  );
  range(2, 5.659, (x) =>
    range(6, 2.919, (z, k) => {
      if (k % 2 === 0) r.box("vent", x, 3.655, z, 0.623, 0.047, 0.573);
      else r.box("warm", x, 3.655, z, 0.254, 0.044, 0.741);
      r.round("silver", x + 0.876, 3.639, z, 0.193, 0.043);
    }),
  );
  r.entry(0.026, 7.685);
  r.station("VT208", 0.037, -3.407, -0.007);
  return r;
}
export function baixinBoard(id: string) {
  const room = id === "190" ? room824(id) : room827(id);
  room.walkingEyeHeight = 1.63;
  return room;
}
