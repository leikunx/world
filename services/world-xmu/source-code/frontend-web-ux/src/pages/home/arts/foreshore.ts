import * as T from "three";
import { type Campus, cube, post, ridge, round } from "../campus";
import { coastalDeck, distanceToSegment, inside, map } from "../geography";
import { studyLight } from "../light-study";
import { paving } from "../paving";
import { canopy } from "../plants";
import { branch } from "../postcard-garden";
import { huandaoEast, road, terrainHeight } from "../relief";

// Rooftop evidence shows a planted shore and a line of amber roadway lights.
// The individual plants, verge intervals and fixtures are estimates, seated on
// the game survey's existing road, slopes and dry side of the waterline.
const eastbound = road(huandaoEast);
const roads = paving.flatMap(([id, width, elevated, path]) => {
  const points = elevated ? coastalDeck(id, path) : path;
  return points.slice(1).flatMap((b, i) => {
    const a = points[i]!;
    if (Math.max(a[0], b[0]) < 92 || Math.min(a[0], b[0]) > 1010 || Math.max(a[1], b[1]) < 355)
      return [];
    return [{ a, b, half: width / 2 }];
  });
});

function openForeshore(c: Campus, x: number, z: number, radius: number) {
  if (c.clearPlanting?.(x, z) || c.game.solid(x, z, radius)) return false;
  if (map.sand.some((beach) => inside(beach, x, z))) return false;
  return roads.every(({ a, b, half }) => distanceToSegment(x, z, a, b) >= half + radius);
}

function verge(x: number, setback: number) {
  const i = eastbound.findIndex(
    ([easting], i) => i > 0 && easting >= x && eastbound[i - 1]![0] < x,
  );
  if (i < 1) return undefined;
  const [ax, az] = eastbound[i - 1]!;
  const [bx, bz] = eastbound[i]!;
  const angle = Math.atan2(az - bz, bx - ax);
  const z = az + ((bz - az) * (x - ax)) / (bx - ax);
  return { x: x + Math.sin(angle) * setback, z: z + Math.cos(angle) * setback, angle };
}

const foliage = ["#81986a", "#758f69", "#708461", "#8b9d71", "#91a37c"];
const bark = "#655448";
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

function broadleaf(c: Campus, x: number, z: number, height: number, spread: number) {
  if (!openForeshore(c, x, z, spread * 0.62 + 0.85)) return;
  const y = terrainHeight(x, z);
  if (y < 0.65 || Math.abs(y - terrainHeight(x + 2, z + 1)) > 1.13) return;
  c.base = y;
  const phase = c.rnd() * 2 * Math.PI;
  const lean = height * (0.043 + c.rnd() * 0.026);
  const fork = height * (0.39 + c.rnd() * 0.12);
  const radius = height * 0.028;
  c.add(post, x, 0.07, z, radius * 1.34, 0.36, radius * 1.34, bark);
  branch(c, x, -0.095, z, lean * 0.56, fork + 0.095, -lean * 0.47, radius, bark);
  for (let i = 0; i < 4; i++) {
    const heading = phase + i * goldenAngle;
    const lead = i === 3;
    const reach = spread * (lead ? 0.11 : 0.22 + c.rnd() * 0.12);
    const dx = lean * 0.56 + Math.cos(heading) * reach;
    const dz = -lean * 0.47 + Math.sin(heading) * reach;
    const top = height * (lead ? 0.82 : 0.63 + 0.13 * c.rnd());
    const width = spread * (lead ? 0.62 : 0.51 + c.rnd() * 0.12);
    const depth = height * (lead ? 0.35 : 0.39);
    const tint = foliage[Math.floor(c.rnd() * foliage.length)]!;
    branch(
      c,
      x + lean * 0.52,
      fork - 0.16,
      z - lean * 0.43,
      dx - lean * 0.52,
      top - fork,
      dz + lean * 0.43,
      radius * 0.55,
      bark,
    );
    for (let j = 0; j < 2; j++) {
      c.add(
        canopy,
        x + dx,
        top,
        z + dz,
        width,
        depth,
        1,
        tint,
        heading + j * 1.61,
        0.19 * Math.sin(heading),
        j === 0 ? -0.23 : 0.52,
      );
    }
    // Upper cards cap the oblique roofline without forming a canopy slab.
    if (lead) c.add(canopy, x + dx, top + 0.12, z + dz, width, depth, 1, tint, heading, 0.17, 1.22);
  }
}

function planting(c: Campus) {
  // Wind-sheltered groups follow the hollows. The crest and larger gaps
  // preserve long views over the existing Hu Li Shan headland and bay.
  for (const [x, z, rx, rz, count, height] of [
    [159, 541, 31, 36, 13, 6.3],
    [177, 642, 31, 48, 14, 5.5],
    [267, 536, 39, 35, 15, 7.7],
    [324, 604, 51, 34, 20, 7],
    [409, 557, 45, 31, 15, 8.3],
    [473, 643, 51, 31, 18, 6.3],
    [557, 594, 46, 38, 17, 8.1],
    [647, 662, 54, 27, 15, 6.6],
    [730, 610, 48, 32, 15, 7.2],
    [836, 652, 54, 28, 15, 6.6],
    [932, 676, 42, 21, 12, 5.4],
    [207, 493, 30, 39, 31, 7.7],
    [231, 599, 45, 70, 43, 9.8],
    [265, 490, 42, 29, 34, 8.5],
    [315, 550, 52, 39, 44, 10.1],
    [341, 657, 53, 21, 36, 7.7],
    [386, 600, 38, 50, 46, 9.6],
    [455, 554, 50, 23, 29, 7.8],
    [508, 617, 52, 56, 48, 9.3],
    [607, 600, 41, 25, 25, 8.1],
    [706, 668, 46, 24, 26, 9.4],
    [803, 598, 57, 23, 37, 7.1],
    [914, 626, 50, 30, 26, 7.9],
  ] as const) {
    const phase = c.rnd() * 2 * Math.PI;
    for (let i = 0; i < count; i++) {
      const angle = phase + i * goldenAngle;
      const r = Math.sqrt((i + 0.45) / count) * (0.89 + 0.19 * c.rnd());
      const px = x + Math.cos(angle) * r * rx;
      const pz = z + Math.sin(angle) * r * rz + (px - x) * 0.19;
      const h = height * (0.63 + 0.57 * c.rnd());
      broadleaf(c, px, pz, h, h * (0.79 + 0.34 * c.rnd()));
    }
  }
  // Interrupted shade along the south verge. Keep junctions and the lamp
  // shoulder open, and leave the hollows visible between mature crowns.
  for (const [from, to] of [
    [289, 349],
    [426, 533],
    [612, 698],
    [795, 854],
    [925, 968],
  ] as const) {
    for (let x: number = from; x < to; x += 10.1 + c.rnd() * 4.3) {
      const p = verge(x, 16 + c.rnd() * 6);
      if (!p) continue;
      const height = 6.4 + c.rnd() * 2.65;
      broadleaf(c, p.x, p.z, height, height * 1.06);
    }
  }
}

function shoreRocks(c: Campus) {
  const granite = ["#887e6d", "#a1957f", "#9a8b75", "#b5a68d"];
  for (const [x, z] of [
    [112, 655],
    [121, 672],
    [128, 681],
    [137, 694],
    [151, 702],
  ] as const) {
    for (let i = 0; i < 7; i++) {
      const px = x + (c.rnd() - 0.5) * 7.4;
      const pz = z + (c.rnd() - 0.5) * 4.6;
      const r = 0.19 + c.rnd() ** 2 * 1.02;
      if (!openForeshore(c, px, pz, r + 0.24)) continue;
      c.add(
        c.high ? ridge : round,
        px,
        0.08,
        pz,
        r,
        r * 0.53,
        r * 0.79,
        granite[i % 4]!,
        i * goldenAngle,
      );
    }
  }
}

function roadLights(c: Campus) {
  const fixtures: T.Matrix4[] = [];
  const steel = "#a5aba8";
  c.base = undefined;
  for (let x = 151; x < 1000; x += 27) {
    const mast = verge(x, 8.1);
    if (!mast || !openForeshore(c, mast.x, mast.z, 0.53)) continue;
    const ground = terrainHeight(mast.x, mast.z);
    const lens = verge(x, 6.22);
    if (!lens) continue;
    c.place(mast.x, mast.z, mast.angle);
    c.base = ground;
    c.add(post, 0, 4.24, 0, 0.107, 8.48, 0.107, steel);
    c.add(post, 0, 0.35, 0, 0.164, 0.75, 0.164, "#909592");
    c.add(cube, 0, 8.63, -0.39, 0.134, 0.139, 1.01, steel, 0, 0, 0.38);
    c.add(cube, 0, 8.84, -1.19, 0.126, 0.128, 0.85, steel, 0, 0, 0.16);
    c.add(cube, 0, 8.92, -1.88, 0.38, 0.17, 0.68, "#b4b6ae");
    const matrix = new T.Matrix4()
      .makeRotationY(mast.angle)
      .scale(new T.Vector3(0.245, 0.078, 0.56));
    matrix.setPosition(lens.x, ground + 8.82, lens.z);
    fixtures.push(matrix);
  }
  if (!fixtures.length) return;
  // The lenses are a single instanced draw. Their tint follows the same
  // day, amber and night weights as the neighbouring promenade lighting.
  const lens = new T.MeshBasicMaterial({ color: "#c4a37b", toneMapped: false });
  lens.onBeforeRender = () => {
    const amber = studyLight.amberWeight.value;
    const night = studyLight.nightWeight.value;
    lens.color.set("#c4a37b").lerp(warmLight, amber * 0.82 + night);
  };
  const bulbs = new T.InstancedMesh(cube, lens, fixtures.length);
  bulbs.name = "环岛南路 · 临海路灯";
  fixtures.forEach((matrix, i) => bulbs.setMatrixAt(i, matrix));
  c.scene.add(bulbs);
  // A 56 cm lens is subpixel from the terraces. Resolve its glow as
  // one depth-tested point per real luminaire, with no extra lights.
  const points = new T.BufferGeometry().setFromPoints(
    fixtures.map((m) => new T.Vector3().setFromMatrixPosition(m).add(new T.Vector3(0, -0.11, 0))),
  );
  const bloom = new T.ShaderMaterial({
    uniforms: { ...studyLight },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float amberWeight, nightWeight;
      varying float light;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        float d=length(eye.xyz);
        gl_PointSize=clamp(6.3+2070./max(1.,d),6.5,21.);
        light=(amberWeight*.81+nightWeight)*smoothstep(40.,125.,d)*(1.-smoothstep(710.,1250.,d));
      }`,
    fragmentShader: `
      varying float light;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=dot(uv,uv);
        float glow=1.28*exp(-r*19.)+.29*exp(-r*3.8);
        gl_FragColor=vec4(1.,.64,.23,light*glow);
      }`,
  });
  const row = new T.Points(points, bloom);
  row.name = "环岛南路 · 暮色灯晕";
  c.scene.add(row);
}

const warmLight = new T.Color("#ffb651").multiplyScalar(2.35);

export function foreshore(c: Campus) {
  if (c.scene.userData.recordLot) return;
  const { ox, oz, axis, base, lot, seed, rooftop } = c;
  c.place();
  c.lot = "";
  c.rooftop = false;
  c.seed = 284612;
  try {
    planting(c);
    c.base = undefined;
    shoreRocks(c);
    roadLights(c);
  } finally {
    c.place(ox, oz, axis);
    c.base = base;
    c.lot = lot;
    c.seed = seed;
    c.rooftop = rooftop;
  }
}
