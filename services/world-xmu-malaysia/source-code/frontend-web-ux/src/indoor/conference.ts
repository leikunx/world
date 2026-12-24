// VT202–205. The two meeting views are on opposite sides of a partition
// track, with two projection bays. Distances and furniture counts are estimates.
import { type Layout, halfTurn as H, quarterTurn as Q, range, rad } from "./layout";
import { chamber, curtainWindow, downlights, gather, stoneShader } from "./exchange";
import { edge, wall } from "./room";
import { microphone, projector, swivel, sidelight, vipSeat, sideTable } from "./meeting-fixtures";

function flowers() {
  return (
    stoneShader() +
    `
  if(f==38){
    // Shallow illuminated recess with curved transitions to the darker edges.
    float height=vP.y/uCeiling;
    float edge=abs(vLocal.z)/max(.004,vSize.z);
    base*=.99+.33*smoothstep(.93,1.,height)+.05*smoothstep(.31,.45,edge);
    base+=vec3(.076,.057,.005);
  }
  if(f==37) {
    vec2 pos=vP.xz*mat2(.78,-.63,.63,.78);
    float tint=grain(pos*.046)+grain(pos*.17)*.49+grain(pos*.61)*.34;
    vec2 q=pos/vec2(1.29,1.47);
    q.x+=floor(q.y)*.5;
    vec2 local=fract(q)-.5;
    float angle=atan(local.y,local.x+.00001);
    float l=length(local);
    float rim=.194+.061*cos(angle*9.+tint*1.7);
    float aa=min(.09,max(.006,length(fwidth(pos))*.7));
    float mask=(1.-smoothstep(rim-aa,rim+aa,l+.044*tint))*
               smoothstep(.018,.041,l);
    float leaves=.5+.5*cos(l*49.+cos(6.*angle)+tint*4.);
    base=base*(1.23+1.02*tint+.32*leaves+.67*grain(pos*.82));
    base+=vec3(.33,.297,.269)*smoothstep(.09,.36,tint);
    base=mix(base,vec3(.83,.31,.104)*(.86+.48*leaves),mask*.89);
    base*=1.+.09*sin(pos.x*331.)*(1.-smoothstep(.003,.02,aa));
  }
`
  );
}
function ceiling(r: Layout, width: number, cx: number, count: number) {
  const pitch = r.depth / count;
  // Narrow returns between the shallow curved plaster blades expose a light trough.
  range(count, pitch, (z, slot) => {
    range(7, pitch / 7, (dz) => {
      const rise = 0.42 * (dz / pitch) ** 2;
      r.box(
        "coveWhite",
        cx,
        r.height - 0.146 + rise,
        z + dz,
        width - 0.063,
        0.183,
        pitch / 7 + 0.004,
        0,
        (-0.84 * dz) / (pitch * pitch),
      );
    });
    r.box("warm", cx, r.height - 0.158, z - pitch / 2, width - 0.063, 0.059, 0.054);
    if (slot % 2 === 0)
      range(4, width / 5, (x) => {
        r.round("vent", cx + x, r.height - 0.242, z, 0.269, 0.029);
        r.round("putty", cx + x, r.height - 0.263, z, 0.201, 0.019);
      });
  });
  downlights(r, cx, 0, 4, count, width * 0.197, pitch, 0.249);
}
function doors(r: Layout, x: number) {
  for (const s of [-1, 1]) {
    r.solid("oak", x + s * 0.476, 1.205, 0.042, 0.943, 2.41, 0.084);
    r.box("slat", x + s * 0.109, 1.15, 0.136, 0.027, 0.689, 0.035);
    r.box("bronzeOak", x + s * 0.937, 1.219, 0.095, 0.035, 2.438, 0.091);
  }
  r.box("slat", x, 2.434, 0.037, 1.936, 0.064, 0.087);
  range(17, 0.106, (u) => r.box("veneer", x + u, 2.772, 0.027, 0.066, 0.617, 0.097));
}

function screen(r: Layout, x: number, z: number, w: number) {
  const y = 1.738;
  r.box("iron", x, y, z, w + 0.074, w * 0.565 + 0.091, 0.072);
  // An original miniature is used for the projected skyline.
  r.box("day", x, y, z + 0.046, w, w * 0.565, 0.028);
  r.at(x, z + 0.063, 0, () => {
    // The central portico and flanking gables are drawn from shapes,
    // with a sky above and lawn below the front of the campus.
    r.box("#94baa1", 0, y - w * 0.186, 0, w, w * 0.189, 0.009);
    range(5, w * 0.189, (u, i) => {
      const h = w * (i === 2 ? 0.243 : 0.165);
      r.box("ivory", u, y - w * 0.132 + h / 2, 0.011, w * 0.165, h, 0.024);
      r.box("#c27952", u, y - w * 0.132 + h, 0.019, w * 0.173, 0.057, 0.041);
      range(5, w * 0.026, (v) =>
        r.box("#79949d", u + v, y - w * 0.132 + h * 0.463, 0.029, w * 0.016, h * 0.729, 0.018),
      );
    });
    r.box("#79b0be", 0, y - w * 0.231, 0.014, w, w * 0.061, 0.011);
  });
  for (const s of [-1, 1]) {
    gather(r, x + s * (w * 0.5 + 0.312), z, 0.578);
    sidelight(r, x + s * (w * 0.5 + 1.133), z, 0);
  }
}

function training(id: string) {
  const r = chamber(id, 7.86, 15.44, 3.371, "conferenceRug", ["left"], "birch", 1.34);
  r.stoneShader = flowers;
  edge(r, "left", (w) => {
    wall(r, w, "birch");
    range(2, 7.644, (v) => r.at(v, 0, 0, () => curtainWindow(r, 4.39, true)));
    sidelight(r, 0, 0, 0);
  });
  edge(r, "right", () => {
    doors(r, 5.644);
    doors(r, -1.733);
    range(2, 6.32, (z) => {
      r.solid("oak", z - 1.624, 0.44, 0.184, 3.422, 0.878, 0.368);
      r.box("travertine", z - 1.624, 0.891, 0.186, 3.459, 0.034, 0.394);
      r.box("birch", z - 1.624, 2.438, 0.133, 3.422, 1.712, 0.266);
      r.box("warm", z - 1.624, 1.566, 0.211, 3.288, 0.032, 0.052);
    });
  });
  r.box("linen", 0, 1.598, -7.683, 5.622, 3.144, 0.085);
  ceiling(r, 7.86, 0, 11);
  projector(r, 0, 2.506, 0.497);
  r.at(0, 7.531, H, () => screen(r, 0, 0, 3.754));
  r.at(-2.47, 6.604, 0, () => {
    r.solid("maple", 0, 0.561, 0, 0.624, 1.122, 0.482);
    r.box("silver", 0, 0.045, 0, 0.712, 0.09, 0.569);
    r.box("ivory", 0, 1.154, 0, 0.797, 0.074, 0.581, 0, -0.097);
    microphone(r, 0.251, -0.161, 0, 1.21);
  });
  range(6, 1.612, (z) => {
    for (const s of [-1, 1]) {
      const x = s * 1.096;
      r.barrier(x, z, 2.149, 0.577, 0, false, 0.772);
      r.box("travertine", x, 0.754, z, 2.149, 0.052, 0.577);
      r.box("putty", x, 0.483, z + 0.231, 2.122, 0.451, 0.044);
      range(2, 1.744, (u) => {
        r.box("silver", x + u, 0.362, z, 0.049, 0.689, 0.085);
        r.box("ivory", x + u, 0.06, z, 0.074, 0.073, 0.654);
      });
      range(3, 0.698, (u) => swivel(r, x + u, z - 0.514, 0, "linenGrey", false));
    }
  });
  r.station("VT202", 0.029, 5.53, rad(-2.6));
  return r;
}

function meeting(id: string) {
  const r = chamber(id, 16.64, 13.94, 3.68, "conferenceRug", [], "birch", 1.213);
  r.stoneShader = flowers;
  for (const s of [-1, 1]) {
    const x = s * 4.16;
    screen(r, x, -6.729, 4.572);
    r.at(x, 0, 0, () => {
      ceiling(r, 8.32, 0, 8);
      projector(r, 0, 2.951, 0.386);
      r.solid("walnut", 0, 0.377, 0, 2.357, 0.754, 8.172);
      r.box("bronzeOak", 0, 0.748, 0, 2.389, 0.053, 8.213);
      r.box("saddle", 0, 0.777, 0, 0.536, 0.009, 8.223);
      for (const side of [-1, 1]) {
        const u = side * 1.621;
        range(9, 0.874, (z) => {
          swivel(r, u, z, side > 0 ? -Q : Q, "saddle");
          microphone(r, side * 0.716, z, side > 0 ? Q : -Q);
        });
        range(7, 1.096, (z) => swivel(r, side * 3.518, z, side > 0 ? -Q : Q, "saddle"));
      }
    });
    r.at(s * 8.312, 0, -s * Q, () =>
      range(10, 1.366, (z) => r.solid("linen", z, 1.758, 0.059, 1.349, 3.516, 0.118)),
    );
    r.at(x, 6.917, H, () => doors(r, 1.082 * s));
  }
  for (const s of [-1, 1]) {
    r.solid("birch", 0, 1.787, s * 4.62, 0.801, 3.574, 0.989);
    sidelight(r, 0, s * 4.117, s < 0 ? 0 : H);
  }
  r.solid("birch", 0, 1.75, -0.625, 0.564, 3.5, 0.712);
  sidelight(r, 0, -0.267, 0);
  r.box("bronzeOak", 0, 3.446, 0, 0.167, 0.181, 13.92);
  r.box("iron", 0, 3.344, 0, 0.051, 0.026, 13.919);
  r.station("VT203", 4.16, 4.51);
  r.station("VT204", -4.039, 4.49, rad(4.25));
  return r;
}
function lounge(id: string) {
  const r = chamber(id, 8.774, 7.582, 3.275, "conferenceRug", ["left"], "birch", 1.321);
  r.stoneShader = flowers;
  edge(r, "left", (w) => curtainWindow(r, w, true));
  edge(r, "right", () => doors(r, -1.951));
  ceiling(r, r.width, 0, 4);
  for (const s of [-1, 1]) {
    const z = s * 3.196;
    r.at(0, z, s < 0 ? 0 : H, () => {
      range(6, 0.908, (x) => r.box("eggshell", x, 1.583, -0.529, 0.899, 3.148, 0.131));
      for (const u of [-1, 1]) r.box("warm", u * 2.755, 1.579, -0.461, 0.049, 3.112, 0.044);
      range(4, 1.703, (x) => vipSeat(r, x, 0, 0, "eggshell"));
      range(5, 1.703, (x) => sideTable(r, x, 0, 0, 0.62));
    });
    r.at(s * 3.709, 0, s > 0 ? -Q : Q, () => {
      range(2, 1.659, (x) => vipSeat(r, x, 0, 0, "eggshell"));
      sideTable(r, 0, 0, 0);
    });
  }
  r.station("VT205", -0.467, 0.381, rad(-4));
  return r;
}
export function conference(id: string) {
  if (id === "186") return training(id);
  return id === "187" ? meeting(id) : lounge(id);
}
