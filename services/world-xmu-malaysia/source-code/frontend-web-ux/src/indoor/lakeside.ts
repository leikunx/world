import { Layout, range, quarterTurn as Q, halfTurn as H, rad } from "./layout";
import { glass, pull, edge, wall, ceiling } from "./room";
import { bands, leafDoor } from "./elements";
import { chair, table } from "./furniture";

// The panorama establishes local adjacency only. The land beyond the water
// is a low-detail backdrop and has no bearing on the outdoor route graph.
function lakeMaterial() {
  return `
vec2 slope(vec2 p, vec2 k, float phase){
  float q=dot(p,k)+phase;
  return normalize(k)*cos(q)*(1.-smoothstep(.56,2.53,fwidth(q)));
}
vec3 waterColour(vec3 eye){
  vec2 p=vP.xz;
  // Air-side view of optically deep water. Use the normal of a single
  // filtered wave field for Fresnel, distortion and sunlight at this time.
  vec2 ripple=slope(p,vec2(5.12,2.4),1.7)*.013
                +slope(p,vec2(31.,16.3),.4)*.008
                +slope(p,vec2(4.7,-11.5),.7)*.011
                +slope(p,vec2(23.4,-46.6),1.)*.008;
  vec3 n=normalize(vec3(ripple.x,1.,ripple.y));
  float f=.0204+.9796*pow(1.-max(0.,dot(n,eye)),5.);
  vec2 uv=gl_FragCoord.xy/uImage;uv.y=1.-uv.y;
  vec2 edge=min(uv,1.-uv);
  uv+=ripple*vec2(1.,2.2)*smoothstep(.0,.16,min(edge.x,edge.y));
  vec3 reflected=texture2D(uMirror,uv).rgb;
  float glint=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(.137,.352,.926)))),1320.);
  vec3 deep=mix(vec3(.077,.114,.044),vec3(.16,.174,.082),.48+grain(p*.034));
  return mix(deep,reflected,f)+vec3(.88,.89,.85)*glint;
}`;
}
function lakeSky() {
  return `
  varying vec3 sight;
  void main(){
    vec3 d=normalize(sight);
    vec3 sun=normalize(vec3(.137,.352,.926));
    float t=max(0.,d.y);
    vec3 colour=mix(vec3(.754,.82,.864),vec3(.068,.265,.624),1.-exp(-t*3.88));
    float l=max(dot(d,sun),0.);
    colour+=vec3(.817,.796,.719)*(.573*pow(l,23.)+.699*pow(l,560.)+2.7*pow(l,12000.));
    gl_FragColor=vec4(colour,1.);
    #include <colorspace_fragment>
  }`;
}
function lake(r: Layout) {
  r.waterShader = lakeMaterial;
  r.skyShader = lakeSky;
  r.box("laneWater", 0, -0.056, 0, 130, 0.112, 143);
  range(23, 2.25, (x, i) => {
    const z = -23.1 + 0.019 * x * x;
    const h = 4.7 + 1.125 * Math.sin(i * 1.28) + 0.459 * Math.cos(i * 3.177);
    r.oval("sprout", x, 0.268, z, 8.8, h + 1, 9.917);
    for (const side of [-1, 1]) {
      r.oval(
        i % 3 === 1 ? "#486340" : "#657e45",
        x + side,
        h * 0.443,
        z + side,
        4.411,
        h + side * 0.981,
        5.723,
      );
      r.oval("#345234", x + side * 0.48, h * 0.882, z, 2.848, h * 0.529, 3.993);
    }
  });
  for (const side of [-1, 1]) {
    r.at(side * 37, 4, -side * Q, () => {
      r.box("earth", 0, -0.417, 0, 98, 2.477, 14.6);
      r.box("sprout", 0, 0.902, 0, 98, 0.371, 13.62);
      range(36, 2.456, (x, i) => {
        const h = 1.537 + Math.sin(i * 7.228) * 0.549;
        r.oval(i % 3 === 1 ? "sprout" : "leaf", x, h, 6.41 + Math.sin(i), 3.83, 2.151 + h, 3.072);
      });
      for (const [u, w, h] of [
        [-15, 14, 14.5],
        [3.6, 11.12, 17.42],
        [16.3, 11.288, 16.88],
      ] as const) {
        const base = side === 1 ? h : h * 0.47;
        r.box("base", u, base / 2, -8.83, w, base, 6.153);
        r.box("terracotta", u, base + 0.119, -8.832, w + 0.474, 0.374, 6.483);
        range(7, w / 7, (x) => {
          r.box("putty", x + u, base * 0.5, -5.657, 0.274, base, 0.416);
          range(side === 1 ? 6 : 3, 2.259, (y) =>
            r.box("iron", x + u + 0.472, base * 0.56 + y, -5.667, 0.538, 1.183, 0.2),
          );
        });
      }
    });
  }
  range(39, 1.782, (x, i) => {
    const z = 49 + 1.192 * Math.sin(i * 0.493);
    r.oval(i % 4 === 0 ? "sprout" : "leaf", x, 1.61, z, 4.192, 5.664 + Math.sin(i * 7) * 2, 3.552);
  });
}
function deck(r: Layout, w: number, d: number, y: number) {
  r.floor("walnut", 0, 0, w, d, y);
  const n = Math.ceil(d / 0.198);
  const step = d / n;
  range(n, step, (v, i) => {
    r.box(i % 5 === 3 ? "merbau" : "walnut", 0, y - 0.007, v, w, 0.015, step - 0.007);
    r.box("slat", 0, y - 0.003, v + step / 2, w, 0.007, 0.006);
  });
  for (const sign of [-1, 1]) {
    r.box("walnut", sign * (w / 2 - 0.051), y - 0.21, 0, 0.105, 0.393, d);
    range(5, d / 5, (z) =>
      r.round("slate", sign * (w / 2 - 0.254), y / 2 - 0.214, z, 0.168, y + 0.5),
    );
  }
}
function jetty() {
  const r = new Layout("165", 3.28, 11.2, 8.331, 1.421);
  lake(r);
  deck(r, r.width, r.depth, 0.657);
  r.at(
    0,
    0,
    0,
    () => {
      for (const s of [-1, 1]) {
        r.solid("glass", s * 1.523, 0.546, 0, 0.024, 1.102, r.depth);
        r.box("steel", s * 1.523, 0.048, 0, 0.077, 0.093, r.depth);
        r.box("silver", s * 1.523, 1.106, 0, 0.034, 0.024, r.depth);
        range(5, 2.699, (z) => {
          r.box("ivory", s * 1.545, 0.586, z, 0.124, 1.174, 0.267);
          for (const t of [-1, 1])
            r.box("cream", s * 1.545, 0.692, z + t * 0.138, 0.098, 0.887, 0.021);
          r.box("warm", s * 1.477, 0.702, z, 0.013, 0.824, 0.163);
        });
      }
      r.solid("glass", 0, 1.62, -5.582, 2.332, 3.24, 0.056);
      for (const s of [-1, 1]) {
        r.box("screen", s * 0.571, 1.349, -5.989, 1.141, 2.691, 0.026);
        pull(r, s * 0.097, -5.509);
      }
      for (const x of [-1.18, 0, 1.18]) r.box("silver", x, 1.619, -5.54, 0.065, 3.24, 0.072);
      for (const y of [0.031, 2.67, 3.175]) r.box("silver", 0, y, -5.547, 2.411, 0.072, 0.128);
      r.round("ivory", 0, 3.599, -11.03, 11.57, 0.931);
      r.round("merbau", 0, -0.338, -11.03, 11.155, 0.756);
      r.round("screen", 0, 5.299, -11.03, 9.97, 3.361);
      for (const s of [-1, 1]) {
        for (let j = 0; j < 15; j++) {
          const angle = s * (0.272 + j * 0.106);
          r.at(0, -11.03, angle, () => {
            r.solid("screen", 0, 1.55, 5.418, 0.601, 3.164, 0.051);
            r.box("glass", 0, 1.55, 5.472, 0.593, 3.168, 0.019);
            r.box("silver", 0.294, 1.547, 5.485, 0.022, 3.154, 0.033);
          });
        }
      }
      range(53, 0.058, (a) =>
        r.round("ivory", 5.68 * Math.sin(a), 4.548, -11.03 + 5.68 * Math.cos(a), 0.051, 1.013),
      );
      for (const y of [4.251, 4.549, 4.797, 5.04])
        bands(r, "ivory", 0, y, -11.03, 5.68, 0.043, 0.049, 0, H * 2, 84);
      r.round("terracotta", 0, 7.128, -11.03, 12.912, 0.38);
      r.round("putty", 0, 6.895, -11.03, 12.826, 0.127);
      r.oval("terracotta", 0, 7.187, -11.03, 12.93, 2.386, 12.93);
      for (const s of [-1, 1])
        r.box("terracotta", s * 5.872, 3.44, -9.742, 0.321, 7.486, 0.281, 0, 0, -s * 0.226);
      r.station("VT169", 0.089, -0.365, rad(-1.4));
    },
    0.657,
  );
  return r;
}
function fans(r: Layout, x: number, z: number) {
  r.round("steel", x, 3.228, z, 0.026, 0.634);
  r.round("black", x, 2.899, z, 0.243, 0.143);
  range(5, (2 * H) / 5, (a) =>
    r.at(x, z, a, () => {
      r.box("walnut", 0.478, 2.952, 0, 0.772, 0.031, 0.163, 0, 0.126);
      r.oval("brass", 0.16, 2.938, 0, 0.2, 0.067, 0.171);
    }),
  );
  r.oval("warm", x, 2.785, z, 0.22, 0.146, 0.22);
}
function cafe() {
  const r = new Layout("166", 17.842, 8.645, 3.574, 1.427);
  lake(r);
  r.floor("porcelain", 0, 0, r.width, r.depth, 0.621);
  r.at(
    0,
    0,
    0,
    () => {
      ceiling(r, r.width, r.depth, r.height, "plain");
      edge(r, "back", (w) => {
        glass(r, 0, 0, w, r.height);
        pull(r, 0.152, 0.049);
        pull(r, -0.152, 0.049);
        for (const s of [-1, 1]) {
          const x = s * 4.963;
          range(46, 0.16, (u) => r.box("oak", u + x, 3.162, 0.152, 0.116, 0.694, 0.097, 0, 0.02));
          range(5, 1.461, (u) => {
            range(15, 0.105, (v, i) =>
              r.box(
                "walnut",
                x + u + v,
                2.94 - 0.271 * Math.sin((i * H) / 14),
                0.177,
                0.112,
                0.126,
                0.136,
                0,
                0,
                -0.57 * Math.cos((i * H) / 14),
              ),
            );
          });
          r.box("printSepia", s * 5.141, 2.968, 0.182, 7.12, 0.124, 0.11);
        }
      });
      edge(r, "left", (w) => wall(r, w, "putty"));
      edge(r, "right", (w) => wall(r, w, "putty"));
      edge(r, "front", (w) => wall(r, w, "oak"));
      leafDoor(r, 8.81, -0.073, -Q, "walnut");
      // A chilled cabinet beside the order counter, with three glazed display tiers.
      r.solid("beech", -1.756, 0.511, -2.011, 4.347, 1.022, 0.875);
      r.box("walnut", -1.756, 1.021, -2.011, 4.393, 0.078, 0.9);
      r.box("screen", -1.478, 1.272, -2.044, 0.772, 0.395, 0.068, 0, -0.2);
      r.box("steel", -1.478, 1.149, -1.953, 0.113, 0.218, 0.21);
      r.solid("oak", 2.117, 0.255, -2.021, 3.37, 0.51, 0.851);
      r.box("black", 2.117, 0.551, -2.017, 3.371, 0.109, 0.875);
      r.box("glass", 2.117, 1.122, -1.598, 3.337, 1.057, 0.019);
      for (const s of [-1, 1]) {
        r.box("glass", 2.117 + s * 1.678, 1.122, -2.022, 0.021, 1.072, 0.826);
        r.box("steel", 2.117 + s * 1.678, 1.122, -1.593, 0.027, 1.064, 0.033);
      }
      for (let i = 0; i < 3; i++) {
        const y = 0.618 + 0.351 * i;
        r.box("steel", 2.117, y, -2.021, 3.364, 0.033, 0.824);
        r.box("warm", 2.117, y + 0.297, -1.74, 3.324, 0.036, 0.036);
        range(10, 0.316, (u, n) => {
          r.round("ivory", 2.115 + u, y + 0.037, -1.911, 0.298, 0.026);
          r.round(
            ["cream", "leather", "peach", "lime"][(n + i) % 4]!,
            2.115 + u,
            y + 0.125,
            -1.911,
            0.26,
            0.141,
          );
          r.oval("redCloth", 2.114 + u, y + 0.21, -1.884, 0.071, 0.067, 0.054);
        });
      }
      r.box("iron", 2.117, 1.641, -2.021, 3.362, 0.046, 0.841);
      r.solid("maple", 4.865, 1.404, -1.959, 2.094, 2.808, 0.623);
      for (const [x, z, w, y] of [
        [4.873, -1.59, 1.933, 0.379],
        [-0.081, -3.754, 7.52, 1.192],
      ] as const) {
        for (let i = 0; i < 4; i++) {
          const h = y + i * 0.421;
          r.box("oak", x, h, z, w, 0.041, 0.257);
          range(Math.floor(w / 0.217), 0.212, (p, j) =>
            r.box(
              ["teal", "blueDisplay", "cream", "merbau"][(j + i) % 4]!,
              x + p,
              h + 0.131,
              z,
              0.195,
              0.222,
              0.197,
            ),
          );
        }
      }
      for (const s of [-1, 1]) {
        fans(r, 4.056 * s, 1.029);
        r.pillar("leaf", 4.791 * s, 2.919, 0.464);
        for (const x of [1.738, 4.345, 6.936]) {
          r.solid("walnut", x * s, 0.743, 1.749, 2.173, 0.071, 0.787);
          for (const t of [-1, 1]) {
            r.box("iron", x * s + t * 0.869, 0.361, 1.749, 0.103, 0.718, 0.744);
            range(3, 0.674, (u) =>
              chair(r, x * s + u, 1.749 + 0.637 * t, t > 0 ? 0 : H, "oak", "black"),
            );
          }
        }
        r.solid("merbau", 4.943 * s, 0.901, 3.914, 7.201, 0.07, 0.684);
      }
      r.station("VT170", 0.207, -0.213, rad(-12));
    },
    0.621,
  );
  return r;
}
function pavilion() {
  const r = new Layout("167", 19.2, 13.06, 6.917, 1.493);
  lake(r);
  deck(r, r.width, r.depth, 0.895);
  r.at(
    0,
    0,
    0,
    () => {
      const arch = 7.376;
      range(29, 0.084, (a, i) => {
        const x = Math.sin(a) * arch,
          y = Math.cos(a) * arch - 0.557;
        r.box("ivory", x, y, -1.347, 0.641, 0.092, 10.291, 0, 0, -a);
        if (i % 4 === 2) r.box("steel", x, y - 0.107, -1.346, 0.052, 0.09, 10.298, 0, 0, -a);
        range(5, 2.553, (z) =>
          r.box("silver", x, y - 0.103, z - 1.346, 0.641, 0.184, 0.124, 0, 0, -a),
        );
      });
      r.solid("putty", 0, 0.768, -6.509, 19.2, 1.536, 0.083);
      for (const s of [-1, 1]) {
        r.at(7.081 * s, -1.378, -s * Q, () => {
          glass(r, 0, 0, 10.352, 2.218);
          range(5, 2.558, (u) => r.solid("iron", u, 1.248, 0.027, 0.123, 2.495, 0.145));
        });
        r.solid("glass", s * 8.321, 1.114, -1.33, 2.395, 2.335, 10.352);
        for (const z of [-4.187, -0.966]) {
          for (const x of [2.224, 5.314]) {
            table(r, s * x, z, 1.181, "walnut");
            range(4, Q, (a) =>
              chair(r, s * x + 0.923 * Math.sin(a), z + 0.923 * Math.cos(a), a, "graphite", "iron"),
            );
          }
        }
      }
      for (const [x, z, w, angle] of [
        [0, 6.442, 19.2, 0],
        [-9.472, 0, 13.06, Q],
        [9.472, 0, 13.06, Q],
      ] as const) {
        r.at(x, z, angle, () => {
          r.barrier(0, 0, w, 0.118, 0, false, 1.208);
          const n = Math.ceil(w / 1.244);
          range(n + 1, w / n, (u) => r.round("chalk", u, 0.581, 0, 0.083, 1.162));
          for (const h of [0.211, 0.443, 0.681, 0.918]) r.round("silver", 0, h, 0, 0.021, w, 0, Q);
          r.round("ivory", 0, 1.12, 0, 0.118, w, 0, Q);
        });
      }
      r.solid("black", 0.206, 0.662, -6.032, 1.73, 1.324, 0.617);
      r.box("graphite", 0.206, 1.328, -6.019, 1.801, 0.144, 0.774);
      range(30, 0.048, (u) => r.box("ivory", u + 0.203, 1.09, -5.659, 0.045, 0.023, 0.199));
      r.station("VT173", 1.298, 2.811, rad(12.65));
    },
    0.895,
  );
  return r;
}
export function lakeside(id: string) {
  return id === "165" ? jetty() : id === "166" ? cafe() : pavilion();
}
