// Adapted from SJTU-Minhang web/app.js, revision 9ae9991.
// Copyright (c) 2026 xiaoxiaowilliamwang and SJTU-Minhang contributors.
// MIT license, see not-code/resources/LICENSE and the in-app credits.
// ENU metres. Source landmark coordinates are intentionally unchanged.
// Partition data per district, omit network/room state and optional light posts.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  { sin, cos, atan2, hypot } = Math,
  dist = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
const inside = ([x, y], poly) => {
  let ok = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    let [X, Y] = poly[i],
      [u, w] = poly[j];
    if (Y > y != w > y && x < ((u - X) * (y - Y)) / (w - Y) + X) ok = !ok;
  }
  return ok;
};
function project(p, a, b) {
  let dx = b[0] - a[0],
    dy = b[1] - a[1],
    t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return [a[0] + t * dx, a[1] + t * dy];
}

const extent = (q) =>
  [0, 1].flatMap((k) => [Math.min(...q.map((p) => p[k])), Math.max(...q.map((p) => p[k]))]);
// The local frame is shared with third.py and waterfront.py.
const tc = 0.93295848427,
  ts = 0.35998398107;
// dorm_east.py site() and _car(). The cars, notice case and lamps were
// baked into third-east, not exported with the instanced street furniture.
// Keep separate boxes so pedestrians can pass between adjacent vehicles.
const kerb = (v) => 52.015 + 0.0076 * v;
const frontage = [
  ...[31.8, 37.48, 42.6, 69.92, 75.4].map((v) => [kerb(v) - 1.149, v, 1.025, 2.264]),
  [kerb(40) + 0.52, 40, 0.271, 3.68],
  ...[-13, 7.42, 20.1, 33.7, 46.02, 53.98, 73.6].map((v) => [kerb(v) + 0.438, v, 0.062, 0.062]),
];
// The whitewashed lower trunks are part of the curb. The corresponding
// canopies are instances. Pair longitudinal offset with scaled crown radius,
// checked against planting.bin in geography.test.ts. Ground already tests
// trunk collisions through d.posts. Leave the square tree pits visible.
const sleeves = [
  [-17, 4.465],
  [-9.8, 4.423],
  [-2.7, 4.759],
  [4.6, 4.749],
  [11.2, 4.85],
  [18.8, 4.481],
  [28.6, 4.374],
  [35.4, 4.146],
  [44.9, 4.77],
  [52.1, 4.507],
  [60.5, 4.385],
  [70.1, 4.072],
  [78, 4.86],
  [85.7, 4.599],
].map(([v, r]) => [kerb(v) + 1.52, v, 0.4, 0.4, r]);

// Label entire objects for the follow camera, without modifying the source
// geometry, face colours or index order. In each LOD third-east is the first
// span of location 373. Work in metres; Int16 stores 32 units per metre.
export function wenjunOccluders({ key, spans, position, index }) {
  if (key !== 327) return;
  const span = spans.find((s) => s.site === 373);
  if (!span) return;
  let mask;
  for (const [u, v, w, h, crown] of [...frontage, ...sleeves]) {
    const lamp = h < 0.1;
    const cx = Math.round((-139.911 + tc * u - ts * v) * 32);
    const cz = Math.round(-(365.971 + ts * u + tc * v) * 32);
    const r = Math.round((crown ?? 1.9 + h) * 32);
    const bottom = crown ? 0.142 : lamp ? 0.1255 : w > 1 ? 0.024 : 0.12;
    // Include the light housing west of each post and the overhang
    // of the case, excluding pavement, the kerb and road markings.
    const inside = (i) => {
      const x = position[i] + 139.911,
        y = -position[i + 2] - 365.971;
      const a = x * tc + y * ts - u,
        b = y * tc - x * ts - v;
      return (
        position[i + 1] >= bottom &&
        Math.abs(b) < h + 0.023 &&
        (lamp ? a > -0.44 && a < 0.08 : Math.abs(a) < w + 0.012)
      );
    };
    for (let i = span.start; i < span.end; i += 3) {
      const a = index[i] * 3,
        b = index[i + 1] * 3,
        c = index[i + 2] * 3;
      if (!inside(a) || !inside(b) || !inside(c)) continue;
      mask ??= new Int16Array(position.length);
      for (const k of [a, b, c]) {
        mask[k] = cx;
        mask[k + 1] = cz;
        mask[k + 2] = r;
      }
    }
  }
  return mask;
}
// Local axes of the Main Library's south facade and stone entrance landing.
const libraryXY = (u, v) => [
  257.863 + 0.932894 * u - 0.360151 * v,
  307.323 + 0.360151 * u + 0.932894 * v,
];
// Four raised beds in cyclecourts12.py (BEDS, garden). The path layer
// stores solid rings without heights. Match their original first vertices
// so only the camera may pass over the planting, which tops out at 0.574 m.
const jingjingBeds = new Map([
  [-417.67242, -505.84578],
  [-412.87284, -518.96555],
  [-407.84741, -532.40688],
  [-414.06445, -555.62563],
]);
function obstacleHeight(points) {
  const [x, y] = points[0];
  if (jingjingBeds.get(x) === y) return 0.58;
  // The 58 silhouettes on the Third Dining Hall apron are the bikes and
  // scooters of cyclecourts12.obstacles(). The highest reaches 1.420 m.
  // Keep them solid underfoot but allow the camera to pass above them.
  if (points.length === 8 || points.length === 9) {
    const u = (x + 139.911) * tc + (y - 365.971) * ts;
    const v = (y - 365.971) * tc - (x + 139.911) * ts;
    if (u > 31 && u < 46 && v > 0 && v < 83) return 1.43;
  }
}
export class Ground {
  constructor(d) {
    this.grid = new Map();
    this.north = d.north;
    const add = (q, o, pad) => {
      let [x, X, y, Y] = extent(q);
      for (let i = Math.floor((x - pad) / 32); i <= Math.floor((X + pad) / 32); i++)
        for (let j = Math.floor((y - pad) / 32); j <= Math.floor((Y + pad) / 32); j++) {
          let key = i * 10000 + j;
          if (!this.grid.has(key)) this.grid.set(key, []);
          this.grid.get(key).push(o);
        }
    };
    for (const [z, points, holes] of d.site10Floors)
      add(points, { points, holes, tread: z }, 0.002);
    for (const [points, start, end] of d.underpassFloors)
      add(points, { points, start, end, grade: true }, 0.002);

    for (const [x, y, r] of d.posts) add([[x, y]], { post: [x, y, r] }, r);
    for (const points of [...d.site9Solids, ...d.site10Solids])
      add(points, { points, kind: "landmark", top: obstacleHeight(points) }, 0.29);
    for (let b of [...d.buildings, ...d.areas.filter((f) => f.kind == "water")]) {
      if (b.id === "w279309242" || b.id === "w292024319" || b.collision === "none") continue;
      if (b.courtFootprints) {
        // The ground-floor pieces already exclude courtyards and underpasses.
        // The original roof hole would put two invisible kerbs across Wenjun Rd.
        for (const points of b.courtFootprints)
          add(points, { ...b, points, holes: [], entry: null }, 3);
        continue;
      }
      if (b.id === "w279301643") {
        const points = b.points.slice();
        points.splice(
          20,
          0,
          libraryXY(22.8, 0),
          libraryXY(22.8, 1.55),
          libraryXY(41.2, 1.55),
          libraryXY(41.2, 0),
        );
        add(points, { ...b, points }, 3);
        continue;
      }
      if (b.id === "w279302450") {
        const points = b.points.slice(),
          [x, y] = points[7],
          [u, v] = points[8],
          l = hypot(u - x, v - y);
        points.splice(
          8,
          0,
          ...[
            [-9, 0],
            [-9, 2.78],
            [9, 2.78],
            [9, 0],
          ].map(([a, z]) => [
            (x + u) / 2 + ((u - x) * a - (v - y) * z) / l,
            (y + v) / 2 + ((v - y) * a + (u - x) * z) / l,
          ]),
        );
        add(points, { ...b, points }, 3);
        continue;
      }
      if (b.exteriorV5) {
        add(b.exteriorV5, { ...b, points: b.exteriorV5 }, 3);
        continue;
      }
      if (b.exteriorV4) {
        add(b.exteriorV4, { ...b, points: b.exteriorV4 }, 3);
        continue;
      }
      add(b.points, b, 3);
    }
    for (let r of d.roads.filter((r) => r.walk || r.bike))
      for (let i = 1; i < r.points.length; i++) {
        let a = r.points[i - 1],
          b = r.points[i];
        add(
          [a, b],
          {
            a,
            b,
            width: r.id === "w279307546" ? 0.76 : r.width / 2,
            z: r.tags.bridge === "yes" ? 0.09 : 0.02,
            id: r.id,
          },
          r.width / 2,
        );
      }
  }
  floor(x, y, forCamera = false) {
    let water = false,
      z = 0,
      road = false,
      p = [x, y],
      pier = false,
      spur = false;
    for (let f of this.grid.get(Math.floor(x / 32) * 10000 + Math.floor(y / 32)) || []) {
      if (f.post) {
        if (hypot(x - f.post[0], y - f.post[1]) < f.post[2]) return -1;
        continue;
      }
      if (f.a) {
        if (dist(p, project(p, f.a, f.b)) < f.width) {
          road = true;
          z = Math.max(z, f.z);
          if (f.id === "w279307546") pier = true;
          if (f.id === "w1014047963") spur = true;
        }
        continue;
      }

      let q = f.points;
      if (forCamera && f.top) {
        if (inside(p, q)) z = Math.max(z, f.top);
        continue;
      }
      if (f.grade) {
        if (inside(p, q)) {
          const dx = q[1][0] - q[0][0],
            dy = q[1][1] - q[0][1];
          const t = ((x - q[0][0]) * dx + (y - q[0][1]) * dy) / (dx * dx + dy * dy);
          z = Math.max(z, f.start + (f.end - f.start) * t);
        }
        continue;
      }
      if (f.tread) {
        if (inside(p, q) && !f.holes.some((h) => inside(p, h))) z = Math.max(z, f.tread);
        continue;
      }
      if (inside(p, q) && !(f.holes || []).some((h) => inside(p, h))) {
        if (f.kind === "water") water = true;
        else return -1;
      }
      if (f.kind === "water") continue;
      for (let ring of [q, ...(f.holes || [])])
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          let a = ring[i],
            b = ring[j],
            foot = project(p, a, b),
            r = dist(p, foot);
          // The eaves of Siyuandi project beyond its collision footprint,
          // directly behind the approach to Baihefang on a portrait screen.
          if (r < (forCamera && f.id === "w539852456" ? 1.65 : 0.25)) return -1;
          if (
            !f.module10 &&
            !f.exteriorV5 &&
            r < 1.4 &&
            f.entry &&
            dist(a, b) >= 5 &&
            dist(foot, f.entry) < 1.9 &&
            dist(f.entry, project(f.entry, a, b)) < 0.05
          )
            z = Math.max(z, 0.12 * (4 - Math.floor(r / 0.35)));
        }
    }
    // Coordinates and steps shared with the individually modelled approaches.
    const local8 = (X, Y, a) => [
      (x - X) * cos(a) + (y - Y) * sin(a),
      (y - Y) * cos(a) - (x - X) * sin(a),
    ];
    if (x > 665 && x < 1110 && y > 155 && y < 539) {
      const [u, v] = local8(897.388, 320.452, 0.3569685084);
      // The OSM water passes below two broad stone decks. The footway
      // graph holds just their centrelines, so check the real deck edges here.
      if (v > -1.43 && v < 80.9 && Math.abs(Math.abs(u - 0.498) - 11.078) < 6.183) {
        road = true;
        z = Math.max(z, 0.178);
      }
      if (v >= 80.9 && v < 93.19 && Math.abs(u - 0.574) < 19.21) z = Math.max(z, 0.147);
    }
    if (x > 1200 && x < 1400 && y > 532 && y < 726) {
      const [u, v] = local8(1301.51, 636.25, 1.93);
      if (
        (Math.abs(u) < 49.95 && v >= -35.89 && v < -5.77) ||
        (Math.abs(u) < 29.47 && v >= -0.35 && v < 42.78)
      )
        z = Math.max(z, 0.07);
      if (Math.abs(u) < 20 && v >= -8 && v <= 12) z = Math.max(z, 0.066);
      if (Math.abs(Math.abs(u) - 5.24) < 0.59 && v < -14.82 && v > -25.95)
        z = 0.148 + 0.18 * sin((Math.PI * (v + 25.95)) / 11.13);
    }
    if (x > 920 && x < 1140 && y > -152 && y < 51) {
      const [u, v] = local8(1031.991, -46.524, 0.346),
        r = hypot(Math.abs(u) - 17, v + 42);
      if (Math.abs(u) > 17 && r < 50.8 && r > 23.3 && v > -44) z = Math.max(z, 0.077);
      if (hypot(u, Math.max(0, Math.abs(v) - 8.83)) < 9.13) z = 0.137;
      if (Math.abs(u) < 6.15 && Math.abs(v) < 2.63)
        z = 0.14 + 0.117 * clamp(1 + Math.floor((2.63 - Math.abs(v)) / 0.335), 1, 4);
      if (hypot(u, v + 40.3) < 10.17) z = Math.max(z, 0.135);
    }
    if (x > 493 && x < 710 && y > 338 && y < 549) {
      const [u, v] = local8(621.456, 499.877, 0.36);
      if (Math.abs(u) < 6.89 && v < -11.3 && v > -21.29)
        z = 0.04 + 0.13 * clamp(1 + Math.floor((v + 21.29) / 0.302), 1, 4);
      else if (Math.abs(u + 94.29) < 5.3 && v < -60.99 && v > -66.93)
        z = 0.04 + 0.13 * clamp(1 + Math.floor((v + 66.93) / 0.302), 1, 4);
      else if (-40 < u && u < 39 && v < -10 && v > -76) z = Math.max(z, 0.075);
    }
    if (x > 924 && x < 965 && y > 672 && y < 715) {
      const [u, v] = local8(944.655904, 688.820303, -1.94579633);
      if (Math.abs(u) < 5.19 && v > -2.03 && v < 2.69)
        z = 0.119 * clamp(1 + Math.floor((v + 2.03) / 1.18), 1, 4);
    }
    if (x > -642 && x < -550 && y > 95 && y < 174) {
      const [u, v] = local8(-670.532, 144.42, 0.356);
      if (Math.abs(v + 50.8) < 11.5 && u >= 82.95 && u < 84.8)
        z = 0.065 + 0.137 * clamp(1 + Math.floor((u - 82.95) / 0.36), 1, 4);
      else if (Math.abs(v + 50.8) < 13 && u > 51 && u < 83) z = Math.max(z, 0.065);
    }
    if (x > -530 && x < -394 && y > -630 && y < -480) {
      const [u, v] = local8(-477.727, -554.423, 1.147);
      if (hypot(u - 25.42, v - 7.46) < 5.49) return -1;
      if (u > 25.4 && u < 29.49 && v > -20.51 && v < -4.53)
        z = 0.048 + 0.143 * clamp(1 + Math.floor((29.49 - u) / 0.37), 1, 10);
      if (u > 19.5 && u < 25.7 && v > -22.8 && v < -18.95)
        z = 0.048 + 0.143 * clamp(1 + Math.floor((22.8 + v) / 0.37), 1, 10);
      if (u > 26 && u < 55 && v > -36 && v < 19) z = Math.max(z, 0.055);
      if (hypot(x + 475.923, y + 488.711) < 13.25) z = Math.max(z, 0.086);
    }
    if (x < -850 && y > 271 && y < 553) {
      const [u, v] = local8(-971.563, 408.844, -0.45);
      if (u > 75.6 && u < 82.66 && Math.abs(v) > 5.99 && Math.abs(v) < 25.49) return -1;
      for (let k of [-1, 1]) {
        const [a, r] = local8(-971.563, 408.844, -0.45 + 0.78 * k);
        if (a > 72.5 && a < 80.9 && r * k >= 4 && r * k < 20.45) return -1;
        if (
          Math.abs(Math.abs(r) - 3) < 0.717 &&
          [62.12, 66.34, 76].some((t) => hypot(a - t, Math.abs(r) - 3) < 0.71)
        )
          return -1;
        if (k === 1 && a > 61.75 && a < 67.9 && Math.abs(r) < 2.55) {
          if (a < 62.42 || Math.abs(r + 2.17) < 0.23 || Math.abs(r + 0.534) < 0.23) return -1;
          z = Math.max(z, 0.156);
        }
      }
      if (hypot(u, v) < 116 && Math.abs(atan2(v, u)) < 0.88) z = Math.max(z, 0.05);
    }
    if (x > -789 && x < -748 && y > 240 && y < 295) {
      const [u, v] = local8(-790.664, 254.706, 0.350275);
      if (v > -3.5 && v < 15.49 && u > 17 && u < 33.24)
        z = 0.02 + 0.15 * clamp(1 + Math.floor((33.24 - u) / 0.44), 1, 4);
    }
    if (x > -733 && x < -714 && y > 217 && y < 248) {
      const [u, v] = local8(-723.05555, 232.8206, -1.200368);
      if (Math.abs(u) < 8.8 && v >= -1.367 && v <= 0.031)
        z = 0.127 * clamp(1 + Math.floor((v + 1.367) / 0.36), 1, 3);
    }
    if (x > 124 && x < 165 && y > -54 && y < -24) {
      const [u, v] = local8(147.2395, -34.0745, -0.3807);
      if (
        v < 0 &&
        ((Math.abs(u) < 7.38 && v > -4) || (Math.abs(Math.abs(u) - 6.03) < 0.43 && v > -5.67))
      )
        return -1;
      if (Math.abs(Math.abs(u) - 11.32) < 2.8 && v < 0 && v > -2.61)
        z = 0.12 * clamp(1 + Math.floor((v + 2.61) / 0.36), 1, 3);
    }
    if (x > -300 && x < -255 && y > -143 && y < -107) {
      const [u, v] = local8(-277.6905, -121.6705, -0.5356);
      if (Math.abs(u) < 3.86 && v > -2.49 && v < 0) return -1;
      if (Math.abs(Math.abs(u) - 5.25) < 1.82 && v > -3.08 && v < 0) z = 0.138;
    }
    if (x > 269 && x < 302 && y > 142 && y < 173) {
      const [u, v] = local8(236.258, 139.973, 0.35);
      if (Math.abs(v + 0.39) < 6.9 && u > 45.27 && u < 46.38)
        z = 0.13 * clamp(1 + Math.floor((46.38 - u) / 0.37), 1, 3);
    }
    if (x > 248 && x < 280 && y > -17 && y < 10) {
      const [u, v] = local8(258.85, -4.17, 0.255);
      if (Math.abs(v) < 2.34 && u > -1.48 && u < 12.92) z = 0.39 * clamp((u + 1.48) / 1.48, 0, 1);
      if (Math.abs(v) < 2.34 && u >= 12.92 && u < 14.4) z = (0.39 * (14.4 - u)) / 1.48;
    }
    if (x > -173 && x < -65 && y > 300 && y < 467) {
      const u = (x + 139.911) * tc + (y - 365.971) * ts,
        v = (y - 365.971) * tc - (x + 139.911) * ts;
      if (!forCamera && u > 49.7 && u < 53.5 && v > -14 && v < 79) {
        for (const [a, b, w, h] of frontage)
          if (Math.abs(u - a) < w + 0.22 && Math.abs(v - b) < h + 0.22) return -1;
      }
      const steps = (r) => 0.045 + 0.128 * clamp(1 + Math.floor(r / 0.34), 0, 3);
      if (u >= 31 && u <= 46.1 && v > 0 && v < 82) z = Math.max(z, 0.045);
      if (u > 25.69 && u < 32.02 && v > 31 && v < 46.65) {
        if (
          Math.abs(u - 30.7) < 0.49 &&
          [31.18, 38.9, 44.2, 46.49].some((a) => Math.abs(v - a) < 0.49)
        )
          return -1;
        if (u > 26.28 && u < 29.62 && v > 37.78 && v < 43.22) return -1;
        z = steps(32.02 - u);
      }
      if (u > 30.76 && u < 31.78 && v > 71.7 && v < 80.3) z = steps(31.78 - u);
      if (u > 31 && u < 32.665 && v > 0.07 && v < 16.34) z = steps(32.665 - u);
      if (u > 31 && u < 32.57 && ((v > 16.5 && v < 30.8) || (v > 52 && v < 71))) return -1;
      if (v >= -11.17 && v <= -10.78 && u > 15 && u < 30 && (u < 21.1 || u > 23.28)) return -1;
      if (
        (u > 31.91 && u < 41.05 && Math.abs(v + 0.133) < 0.215) ||
        (u > 15 && u < 30 && Math.abs(v + 5) < 0.09 && (u < 22 || u > 25.7))
      )
        return -1;
      if (pier) z = 0.41 - 0.36 * clamp((u - 33) / 4.704, 0, 1);
      if (spur && !pier) z = 0.41 - 0.32 * clamp((hypot(u - 23.69, v + 48.15) - 1) / 2, 0, 1);
      if (u > 15.25 && u <= 30 && v >= -10.75 && v < -5) {
        if (
          [
            [16.7, -6.59],
            [20.49, -6.55],
            [27.41, -6.5],
            [16.8, -9.56],
            [25.26, -9.78],
            [28.48, -10.05],
          ].some(([a, b]) => hypot(u - a, v - b) < 0.94)
        )
          return -1;
        road = true;
        z = 0.41;
      }
      if (u >= 30 && u <= 37 && Math.abs(Math.abs(v + 9) - 1) < 0.24) return -1;
      if (u > 30 && u < 40 && Math.abs(v + 9) < 0.76) {
        road = true;
        z = 0.41 - 0.35 * clamp((u - 37) / 3, 0, 1);
      }
      if (u >= 40 && u < 46 && v > -50 && v <= 0) z = 0.06;
      if (u > 22 && u < 25.7 && v >= -5 && v < -2)
        z = 0.41 + (0.95 / 7) * clamp(Math.floor(((v + 5) * 7) / 3) + 1, 1, 7);
      if (u >= 14 && u < 30 && v >= -5 && v < -2 && (u <= 22 || u >= 25.7)) return -1;
      if (u >= 15 && u <= 31 && v >= -2 && v < 0)
        z = 1.36 - (0.93 / 7) * clamp(1 + Math.floor(((u - 27) * 7) / 3), 0, 7);
      if (u >= 31 && u < 32.71 && v >= -1.36 && v < 0.07)
        z = 0.429 - 0.128 * clamp(1 + Math.floor((u - 31.84) / 0.29), 0, 3);
      if (u > 30.9 && u < 35.4 && Math.abs(v + 1.6) < 0.24) return -1;
      if (u > 29.66 && u < 30.29 && v > 39.25 && v < 43.75) return -1;
      if (u > 25.7 && u < 31 && [31.98, 46.01].some((a) => Math.abs(v - a) < 0.325)) return -1;
    }
    if (x > 130 && x < 385 && y > 195 && y < 365) {
      let u = (x - 257.863) * 0.932894 + (y - 307.323) * 0.360151,
        v = (y - 307.323) * 0.932894 - (x - 257.863) * 0.360151;
      if (v < 1.54 && v > -53) {
        if (v > 0.42 && [23, 29, 35, 41].some((a) => Math.abs(u - a) < 0.57)) return -1;
        // The two semicircular library beds are 0.73 m tall with shrubs.
        // Keep their footprint solid for actors. A raised camera can see over them.
        if (Math.abs(u - 34) > 1.38 && hypot(u - 34, v + 34.5) < 8.15) {
          if (!forCamera) return -1;
          z = Math.max(z, 1.45);
        }
        if (Math.abs(u - 23.98) < 0.79 && Math.abs(v + 5.86) < 0.7) return -1;
        if (Math.abs(Math.abs(u - 32) - 10.65) < 0.58 && v > -7.15) return -1;
        if (
          (u > -13.02 && u < 21.13 && v > -12.29 && v < -3) ||
          (u > -89 && u < -70 && v > -17 && v < -9)
        )
          return -1;
        if (Math.abs(u - 32) < 10.23 && v > -9.54)
          z = 0.049 + 0.16 * clamp(1 + Math.floor((v + 9.54) / 0.39), 1, 3);
        else if (u > 22 && u < 56 && v < -9.54) z = Math.max(z, 0.047);
        if (Math.abs(u + 50.452) < 7 && v > -22.557)
          z = 0.05 + 0.152 * clamp(1 + Math.floor((v + 22.557) / 0.4), 1, 3);
        if (u < -57.59 && u > -64.1 && v > -21.6 && v < -16.01) return -1;
      }
    }
    if (x > -570 && x < -355 && y > -444 && y < -130) {
      if (!water && x > -493 && x < -384 && y < -184 && y > -225) {
        const r = Math.min(
          ...this.north.slice(1).map((b, i) => dist(p, project(p, this.north[i], b))),
        );
        if (r < 11.8)
          z = Math.max(
            z,
            r < 3.3
              ? 0.12 + 0.118 * Math.floor(r / 0.55)
              : 0.71 - 0.665 * clamp((r - 6.1) / 5.7, 0, 1),
          );
      }
      if (
        Math.abs((x + 418.3) * 0.99433 + (y + 178.9) * 0.10633) < 3.77 &&
        Math.abs((y + 178.9) * 0.99433 - (x + 418.3) * 0.10633) < 4.67
      )
        return -1;
      if (hypot(x + 424.2, y + 174.5) < 1.58) return -1;
      if (hypot(x + 507.0091, y + 308.3838) < 1.38 || hypot(x + 504.4961, y + 310.383) < 0.96)
        return -1;
      if (!water && x > -535 && x < -498 && y > -320 && y < -290) {
        const u = 0.37166 * (x + 513.6) - 0.92837 * (y + 300.1),
          v = 0.92837 * (x + 513.6) + 0.37166 * (y + 300.1);
        if (hypot(u, v) < 4.27 || hypot(u - 5.02, v + 0.09) < 3.52) z = 0.09;
        else if (u > -7 && u < 15 && v > -2 && v < 7.5) z = 0.065;
        else if (u > -6 && u < 0 && v > -18 && v < -2) z = 0.06;
      }
      const [eagleX, eagleY] = local8(-421.09, -411.341, 0.107);
      if (
        (Math.abs(eagleX) < 2.02 && Math.abs(eagleY) < 1.73) ||
        hypot(x + 513.6, y + 300.1) < 2.12
      )
        return -1;
      let X = x + 439.8645,
        Y = y + 142.248,
        u = Math.abs(X * 0.99433 + Y * 0.10633),
        r = X * 0.10633 - Y * 0.99433;
      if (r > -2.8 && r < 14.13) {
        if (Math.abs(u - 5.97) < 0.73 && Math.abs(r - 1.12) < 0.73) return -1;
        if (u > 11.5 && u < 22.7 && r > 3.38 && r < 5.42 && X * 0.99433 + Y * 0.10633 < 0)
          return -1;
        if (u < 9.24) {
          if (Math.abs(u - 4) < 0.68 && Math.abs(r - 2.43) < 0.68) return -1;
          let i = Math.floor((10.98 - r - (r < 7.13 ? 1.04 : 0)) / 0.563);
          if (r < 10.98) z = Math.max(z, 0.463 + 0.1 * clamp(i + 1, 1, 10));
          else if (r < 12.2) z = Math.max(z, 0.485);
        }
        if (r >= 12.2 && u < 13.2)
          z = Math.max(z, 0.135 + clamp(Math.floor((14.11 - r) / 0.53), 0, 3) * 0.127);
        if (u >= 9.24 && u < 11.65 && r < 8.16) return -1;
        if (u >= 9.24 && u < 22.71 && r < 2.84) return -1;
      }
      if (dist(p, project(p, [-383.54, -308.93], [-372.93, -305.41])) < 0.96) return 0.145;
      const dx = x + 404.58,
        dy = y + 310.5;
      if (hypot(dx, dy) < 3.66) {
        for (let i = 0; i < 5; i++) {
          const a = 1.55 + i * Math.PI * 0.4;
          if (hypot(dx - 2.81 * cos(a), dy - 2.81 * sin(a)) < 0.38) return -1;
        }
        z = Math.max(z, 0.273);
      }
    }
    if (x > -475 && x < -260 && y < -450) {
      let X = x + 360.988,
        Y = y + 571.699,
        u = Math.abs(X * cos(0.355) + Y * sin(0.355)),
        r = Y * cos(0.355) - X * sin(0.355);
      if (r >= -50.4 && r <= 15 && u < 9.06) z = Math.max(z, u > 6.04 ? 0.21 : 0.1);
      if (hypot(u, r - clamp(r, -2.45, 12.99)) < 1.37) return -1;
      if (r > -12.63 && r < -9.74 && (Math.abs(u - 3.65) < 0.42 || Math.abs(u - 5.79) < 0.42))
        return -1;
      if (u > 8.78 && u < 9.29 && r > -4.1 && r < 15.24) return -1;
      if (u > 9.04 && u < 30 && r > 0 && r < 12) return -1;
      if (r > 15 && r < 82.08 && u < 27) z = Math.max(z, 0.14);
      if (r >= 82.08 && r < 90.14 && u < 27) z = Math.max(z, 0.063);
      if (r > 89 && r < 133) {
        let a = X * cos(0.355) + Y * sin(0.355),
          b = Math.abs(a + 1.7);
        if (b < 6.98 && r > 101.61 && r < 107.39) return -1;
        if (r > 90.02 && r < 106.89 && Math.abs(b - 7.49 - 0.39 * sin((r - 90.3) * 0.283)) < 0.74)
          return -1;
        if (hypot(a - 7.56, r - 93.11) < 0.41) return -1;
        if (r >= 90.12 && r < 127.13 && b < 7.8) z = Math.max(z, 0.13);
        if (r > 124 && r < 128 && Math.abs(a + 2.147) < 3.29)
          z = 0.27 + 0.14 * clamp(Math.floor((r - 124.08) / 0.27), 0, 2);
        if (
          r > 126.78 &&
          r < 127.31 &&
          [0, 2.13, -2.13].some((dx) => Math.abs(a + 2.147 - dx) < 0.24)
        )
          return -1;
      }
    }
    return water && !road && !forCamera ? -1 : z;
  }
}
