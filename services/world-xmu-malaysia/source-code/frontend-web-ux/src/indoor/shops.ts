// VT214 and VT215. Small original graphic patterns on the packaging use
// the same instance data as the shelves. No product photos or logos are loaded.
import { type Layout, range, quarterTurn as Q } from "./layout";
import { chamber, stoneShader } from "./exchange";
import { edge, glass, pull } from "./room";
import { monitor } from "./furniture";
const flavours = ["snackBlue", "snackRed", "snackGreen", "snackOrange", "snackCream", "snackNavy"];
function shopPaint() {
  return (
    stoneShader() +
    `
   if(f==39 || f==40){
     vec2 st=vLocal.xy/vSize.xy;
     if(f==39)st.x=atan(vLocal.x,vLocal.z+.00001)*.5;
     float crisp=1.-smoothstep(.073,.209,length(fwidth(st)));
     vec2 uv=st*vec2(1.,2.);
     float seam=1.-smoothstep(.015,.037,abs(abs(st.y)-.442));
     float badge=1.-smoothstep(.318,.392,length((uv-vec2(.0,.378))*vec2(.748,1.349)));
     vec3 gold=vec3(.998,.588,.064);
     vec3 cream=vec3(.98,.949,.682);
     vec2 q=uv-vec2(.0,-.399);
     float snack=1.-smoothstep(.219,.289,length(q*vec2(.757,.971)));
     vec2 line=uv-vec2(0.,.377);
     float band=(1.-smoothstep(.025,.064,abs(line.y+.112*line.x)))*(1.-smoothstep(.21,.353,abs(line.x)));
     base=mix(base,gold,.88*seam);
     base=mix(base,vec3(.667,.042,.028),.79*badge);
     base=mix(base,cream,.991*band*crisp);
     base=mix(base,gold,snack*.958);
     base+=cream*(.132+.105*sin(uv.x*48.+uv.y*24.))*snack*crisp;
     if(f==40)base*=.899+.119*sin(st.x*29.+st.y*2.6)+grain(uv*.058)*.21;
   }
   if(f==41 && n.y>.94){
     vec2 uv=vP.xz/.659;
     vec2 tile=floor(uv);
     float k=mod(11.*tile.x+7.*tile.y,13.);
     base=k<1.?vec3(.787,.349,.121):k<3.?vec3(.116,.133,.158):vec3(.631,.613,.593);
     base*=1.+.086*grain(uv*.664)-.36*seam(uv,.002);
   }
  `
  );
}
function rack(
  r: Layout,
  x: number,
  z: number,
  w: number,
  angle: number,
  number: number,
  red: boolean,
  high = false,
) {
  r.at(x, z, angle, () => {
    const height = high ? 1.986 : 1.692,
      n = high ? 6 : 5;
    const post = red ? "ivory" : "iron",
      shelf = red ? "putty" : "maple";
    const bays = Math.ceil(w / 1.206);
    r.barrier(0, 0, w, 0.769, 0, false, height);
    r.box(post, 0, 0.064, 0, w, 0.103, 0.703);
    r.box(post, 0, height * 0.49, 0, w, height * 0.92, 0.031);
    range(bays + 1, w / bays, (u) => {
      for (const s of [-1, 1])
        r.box(post, u, height * 0.493, s * 0.35, 0.038, height * 0.986, 0.043);
    });
    range(n, (height - 0.149) / n, (v, j) => {
      const y = v + height * 0.5 - 0.044;
      r.box(shelf, 0, y, 0, w, 0.026, 0.768);
      for (const s of [-1, 1]) {
        r.box(red ? "scarlet" : "walnut", 0, y, s * 0.385, w, 0.045, 0.019);
        const count = Math.floor(w / (red ? 0.184 : 0.141));
        range(count, w / count, (u, k) => {
          const h = (red ? 0.179 : 0.211) + 0.017 * ((k + number + j) % 3);
          const f = flavours[(j + number + Math.floor(k / 3)) % flavours.length]!;
          if (j % 2 === 1 && k % 7 === 2)
            r.box("cream", u, y - 0.019, s * 0.403, 0.096, 0.054, 0.007);
          if ((k + number * 13 + j * 3) % 27 === 0) return;
          const width = w / count - 0.016;
          if (red && (j + number) % 3 === 0) {
            r.box(f, u, y + 0.017 + h * 0.5, s * 0.239, width, h, 0.214);
            r.box("linen", u, y + 0.05, s * 0.348, width * 0.73, 0.023, 0.012);
          } else {
            r.box(
              f,
              u,
              y + 0.027 + h * 0.5,
              s * 0.253,
              width,
              h,
              0.124,
              0,
              s * 0.153,
              0.059 * Math.sin(k * 2.78),
            );
            r.box(f, u, y + h + 0.024, s * 0.274, width * 0.91, 0.022, 0.027);
          }
        });
      }
    });
  });
}
// A narrower end bay with upright cans, clear shelf lips and a hanging return.
function cans(r: Layout) {
  r.at(0.248, 0, 0, () => {
    r.barrier(0, 0, 2.587, 0.785, 0, false, 1.789);
    range(3, 1.273, (x) => {
      for (const s of [-1, 1]) r.box("iron", x, 0.883, s * 0.369, 0.036, 1.766, 0.036);
    });
    range(5, 0.339, (v, j) => {
      const y = 0.807 + v;
      r.box("birch", 0, y, 0, 2.569, 0.026, 0.774);
      r.box("silver", 0, y, 0.394, 2.562, 0.032, 0.009);
      for (const side of [-1, 1]) {
        range(14, 0.0867, (u, i) => {
          const x = side * 0.637 + u;
          const finish = flavours[[4, 0, 1, 0, 1, 2][Math.min(5, Math.floor((i + 1) / 3))]!]!;
          for (const z of j >= 3 ? [0.293, 0.183, -0.287] : [0.293, 0.183, 0.074, -0.287]) {
            if (j === 1 && i >= 5 && i <= 7 && z > 0) continue;
            r.round(finish, x, y + 0.141, z, 0.079, 0.255);
            r.round("sun", x, y + 0.275, z, 0.081, 0.016);
          }
          if (i % 3 === 2) r.box("linen", x, y - 0.002, 0.403, 0.102, 0.019, 0.009);
        });
      }
    });
    // Packets hanging off the exposed end of the shelf.
    r.barrier(1.421, 0, 0.271, 0.744, 0, false, 1.491);
    for (const y of [0.517, 1.047, 1.557]) {
      r.box("iron", 1.407, y, 0, 0.269, 0.027, 0.031);
      range(4, 0.174, (u) =>
        r.box("snackRed", 1.412, y - 0.148, u, 0.166, 0.302, 0.102, Q, 0.084, 0.076),
      );
    }
  });
}

function store(id: string) {
  const r = chamber(id, 14.244, 13.77, 3.823, "polishedTile", ["right"], "chalk", 1.462);
  r.stoneShader = shopPaint;
  edge(r, "right", (w) => {
    glass(r, 0, 0, w, r.height, 0, false, "black");
    pull(r, 3.472, 0.063);
    r.box("walnut", 0, 1.836, -1.834, w, 3.671, 0.093);
    range(6, 2.139, (u) => r.box("lamp", u, 2.708, -1.75, 1.412, 0.048, 0.038));
  });
  range(4, 2.718, (z, i) => rack(r, -2.281, z + 0.281, 6.164, 0, i, true, true));
  r.pillar("linen", 5.41, 1.127, 0.787);
  r.pillar("linen", -5.776, -4.962, 0.693);
  range(3, 1.295, (z, i) => rack(r, 3.848, z - 0.196, 1.177, Q, i + 1, true));
  r.solid("ivory", 5.039, 0.524, 3.367, 0.837, 1.048, 3.713);
  r.box("scarlet", 5.039, 1.041, 3.367, 0.921, 0.104, 3.747);
  r.at(5.078, 3.311, Q, () => monitor(r, 0, 0), 0.349);
  r.solid("sun", 3.857, 0.501, -2.986, 0.874, 1.002, 0.89);
  r.box("glass", 3.857, 1.051, -2.986, 0.844, 0.095, 0.87);
  r.sign("ICE", 3.416, 0.648, -2.984, 0.512, 0.19, -Q, "navy");
  range(4, 0.495, (x) => r.box("sun", 2.586, 0.004, 3.46 + x * 2, 0.046, 0.007, 0.654));
  for (const x of [-4.019, 1.297, 5.28]) {
    r.box("steel", x, 3.498, 0, 0.791, 0.419, 13.661);
    range(7, 1.824, (z) => r.box("silver", x, 3.491, z, 0.819, 0.473, 0.061));
    r.round("scarlet", x + 0.821, 3.169, 0, 0.084, 13.68, Q);
  }
  range(6, 2.205, (z) => {
    range(4, 3.415, (x) => {
      r.box("silver", x, 3.106, z, 3.377, 0.085, 0.131);
      r.box("lamp", x, 3.042, z, 3.341, 0.063, 0.096);
      for (const s of [-1, 1]) r.round("iron", x + s * 1.363, 3.442, z, 0.009, 0.692);
    });
  });
  for (const z of [1.319, -3.336]) {
    r.box("putty", 3.111, 3.204, z, 1.144, 0.31, 1.144);
    r.box("vent", 3.111, 3.021, z, 0.848, 0.064, 0.871);
  }
  // Coolers close the far end. The aisle in front of the checkout
  // stays clear even with a full rack and the line of packaged drinks.
  range(4, 0.901, (u) => {
    const x = u + 1.311;
    r.solid("base", x, 1.047, -6.376, 0.891, 2.094, 0.813);
    r.box("navy", x, 1.944, -5.941, 0.871, 0.277, 0.067);
    r.box("day", x, 1.071, -5.933, 0.792, 1.459, 0.029);
    range(4, 0.331, (y, j) => {
      r.box("steel", x, 1.028 + y, -5.823, 0.853, 0.031, 0.224);
      range(6, 0.127, (v, i) => {
        r.round(flavours[(i + j * 2) % flavours.length]!, v + x, 1.154 + y, -5.813, 0.096, 0.216);
        r.round("silver", v + x, 1.267 + y, -5.813, 0.049, 0.016);
      });
    });
    r.box("glass", x, 1.062, -5.722, 0.841, 1.502, 0.013);
  });
  rack(r, -1.637, 6.377, 4.813, 0, 4, true);
  r.solid("ivory", 3.864, 0.519, 4.65, 0.723, 1.039, 0.757);
  r.box("scarlet", 3.864, 1.044, 4.65, 0.778, 0.046, 0.806);
  range(4, 0.153, (t) => r.round("marineEnamel", 3.864, 1.217, 4.65 + t, 0.12, 0.284));
  r.station("VT214", 1.794, 3.686, -0.408);
  return r;
}
function unmanned(id: string) {
  const r = chamber(id, 10.882, 9.984, 3.094, "shopTiles", ["right"], "linen", 1.128);
  r.stoneShader = shopPaint;
  edge(r, "right", (w) => {
    glass(r, 0, 0, w, r.height, 0, false, "black");
    pull(r, 1.219, 0.041);
    r.box("day", 0, 1.58, -1.072, w, 3.16, 0.083);
    r.box("iron", 1.223, 1.302, 0, 0.039, 2.604, 0.113);
  });
  cans(r);
  rack(r, -2.456, 0, 2.751, 0, 1, false);
  rack(r, -1.088, -2.314, 5.458, 0, 2, false);
  rack(r, -1.088, 2.537, 5.458, 0, 3, false);
  rack(r, 0.617, -4.536, 7.208, 0, 4, false);
  rack(r, 3.455, -1.862, 3.602, Q, 5, false, true);
  r.solid("cabinetBlue", -4.934, 1.127, 0, 0.864, 2.254, 6.187);
  r.box("frost", -4.486, 1.307, 0, 0.034, 1.54, 5.99);
  range(5, 1.202, (z) => r.box("iron", -4.452, 1.314, z, 0.071, 1.711, 0.037));
  for (const x of [3.174, 3.632]) {
    r.solid("graphite", x, 0.513, 2.328, 0.185, 1.026, 0.376);
    r.box("jadeResin", x, 1.031, 2.328, 0.189, 0.031, 0.329);
  }
  r.box("grille", 0, 3.071, 0, 10.861, 0.044, 9.981);
  range(4, 2.353, (x) =>
    range(4, 2.292, (z) => {
      r.box("silver", x, 3.032, z, 0.756, 0.05, 1.379);
      range(4, 0.161, (t) => r.box("lamp", x + t, 2.992, z, 0.116, 0.04, 1.298));
    }),
  );
  range(3, 0.461, (v, j) => {
    const x = 4.429 + v;
    for (let k = 0; k < 4 - j; k++) {
      const y = 0.179 + 0.349 * k;
      r.solid("walnut", x, y, -3.061, 0.446, 0.339, 0.513);
      r.box("birch", x, y, -2.8, 0.066, 0.335, 0.012);
    }
  });
  for (const u of [4.491, 3.918]) {
    r.solid("iron", u, 0.298, -0.459, 0.42, 0.596, 0.505);
    range(5, 0.093, (y) => r.box("steel", u, 0.344 + y, -0.202, 0.417, 0.029, 0.017));
  }
  r.station("VT215", 1.112, 1.153);
  return r;
}
export function shops(id: string) {
  return id === "197" ? store(id) : unmanned(id);
}
