import { studyLight } from "./light-study";
import { pathFinish } from "./path-finish";
import { BoxGeometry } from "three";
import { Campus, disk, post, round } from "./campus";
import { gateFinish } from "./gate-stone";
import { GradedPaving } from "./graded-paving";
import type { Pair } from "./geography";
import { qunxianPassage } from "./qunxian-passage";
import { terrainHeight } from "./relief";

// Both gates have lit passageways. Keep ground illumination local to
// these paving patches so the rest of the campus uses the shared shader.
const gateApron = pathFinish.clone();
gateApron.onBeforeCompile = (shader, renderer) => {
  pathFinish.onBeforeCompile(shader, renderer);
  shader.uniforms.nightWeight = studyLight.nightWeight;
  shader.fragmentShader =
    "uniform float nightWeight;\n" +
    shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      `
    #include <emissivemap_fragment>
    float beam=0.;
    if(plan.x < -900.){
      vec2 d=plan-vec2(-1160.8,-308.2);
      beam=.58*exp(-dot(d,d)/110.);
      totalEmissiveRadiance+=nightWeight * diffuseColor.rgb * vec3(.78,.84,.91)*beam;
    } else {
      vec2 d=plan-vec2(-283.3,155.);
      vec2 local=vec2(dot(d,vec2(.9936,-.1128)),dot(d,vec2(.1128,.9936)));
      float u=(abs(local.x)-8.85)/2.3;
      beam=.29*exp(-dot(d,d)/90.)+.63*exp(-u*u-.04*local.y*local.y);
      totalEmissiveRadiance+=nightWeight * diffuseColor.rgb * vec3(.99,.67,.41)*beam;
    }
  `,
    );
};

const pearl = "#e3dbcc",
  white = "#faf3dd",
  lead = "#5e574c",
  light = "#fff2c9";
// BufferGeometry.clone() shares userData in Three r187. A finish on a
// cloned campus cube would repaint every runtime wall and window.
const canopyStone = new BoxGeometry();
canopyStone.userData.finish = gateFinish(1);
const cutStone = new BoxGeometry();
cutStone.userData.finish = gateFinish(2);

// The 136 night photograph shows light through both low side passages,
// before the paired tall, square corner pavilions. The older flat model
// filled each wing with a continuous ten-metre wall. The central arch is
// still the measured Blender mesh, see the matching cut in align.mjs.
export function baichengWings(c: Campus) {
  const { lot, base, block, rooftop } = c;
  if (!c.scene.userData.recordLot) {
    c.lot = "";
    c.block = cutStone;
    c.base = terrainHeight(c.ox, c.oz);
  }
  const walk = new GradedPaving(c);
  for (const s of [-1, 1]) {
    walk.box(s * 8.75, 0.018, 2.32, 5.14, 0.054, 18.58, "#b9b1a3", true);
    c.rooftop = true;
    c.box(s * 8.96, 3.63, 0, 5.72, 0.33, 4.38, pearl);
    c.box(s * 8.96, 4.07, 0, 5.68, 0.59, 4.17, "#d7cec1");
    c.box(s * 8.96, 4.41, 0, 5.78, 0.14, 4.31, white);
    c.box(s * 13.74, 9.55, 0, 5.57, 0.22, 5.02, white);
    c.rooftop = false;
    for (let k = -2; k <= 2; k++) {
      const x = s * 8.96 + k * 0.86;
      c.box(x, 4.69, 0.34, 0.94, 0.53, 1.91, k % 2 ? "#626843" : "#566449");
      c.add(round, x, 5.04, 0.76, 0.65, 0.42 + Math.cos(k * 4) * 0.12, 0.64, "#697751");
    }
    for (const d of [-1, 1]) {
      c.box(s * 8.96, 3.45, d * 1.43, 4.91, 0.05, 0.16, light);
      c.box(s * 13.74, 9.36, d * 2.17, 5.4, 0.19, 0.44, pearl);
      c.box(s * 13.74, 8.04, d * 1.97, 4.55, 0.18, 0.42, white);
    }
    // Leave a full-height slot beside the jamb on the pedestrian side.
    c.support(s * 13.74, 4, 0, 4.71, 8, 3.72, "#dbd4c7");
    c.solid(s * 13.74, 0, 4.71, 3.72, 8, true);
    for (const x of [11.88, 15.6])
      for (const d of [-1, 1]) {
        c.support(s * x, 4.66, d * 1.88, 1.13, 9.32, 0.8, pearl);
        c.solid(s * x, 1.88 * d, 1.13, 0.8, 9.3, true);
        c.box(s * x, 4.16, d * 2.31, 1.16, 7.39, 0.12, "#a89f90");
        c.box(s * x, 7.93, d * 2.32, 1.28, 0.19, 0.29, lead);
        c.box(s * x, 8.66, d * 2.305, 1.02, 1.17, 0.125, light);
        c.box(s * x, 9.2, d * 2.34, 1.19, 0.115, 0.29, white);
      }
    for (let k = 0; k < 4; k++)
      c.box(s * (12.7 + k * 0.665), 3.77, 1.92, 0.58, 6.99, 0.15, "#4d5151");
    for (const x of [6.78, 10.85]) {
      c.support(s * x, 1.71, -1.32, 0.44, 3.42, 0.46, pearl);
      c.solid(s * x, -1.32, 0.44, 0.46, 3.4, true);
    }
    // Retracted gate and the bronze shoes visible at the foot of the arch.
    for (let k = 0; k < 6; k++) {
      const u = s * (3.36 + 0.053 * k);
      c.box(u, 1.34, 1.42, 0.03, 2.67, 0.047, "#514536");
      c.add(round, u, 2.74, 1.42, 0.046, 0.101, 0.046, "#ad9059");
    }
    c.solid(s * 3.51, 1.42, 0.32, 0.12, 2.74, true);
    for (const y of [0.27, 1.81, 2.44]) c.box(s * 3.51, y, 1.42, 0.39, 0.06, 0.065, lead);
  }
  walk.finish(gateApron);
  c.block = block;
  c.base = base;
  c.lot = lot;
  c.rooftop = rooftop;
}

function queue(c: Campus, s: number) {
  const steel = "#b6c1c3";
  for (const u of [2.51, 4.12, 5.82, 7.44]) {
    for (let i = 0; i < 3; i++) {
      const z = 3.73 + i * 2.25;
      c.add(disk, s * u, 0.045, z, 0.235, 0.087, 0.235, steel);
      c.add(post, s * u, 0.58, z, 0.045, 1.1, 0.045, steel);
      c.add(post, s * u, 1.103, z, 0.074, 0.17, 0.074, "#546060");
      c.add(round, s * u, 1.21, z, 0.073, 0.057, 0.073, white);
      if (i < 2) c.box(s * u, 1.09, z + 1.125, 0.035, 0.125, 2.26, "#343870");
    }
    c.solid(s * u, 5.98, 0.115, 4.62, 1.22, true);
    for (const z of [3.73, 8.23]) c.box(s * (u + 0.8), 1.025, z, 1.59, 0.082, 0.051, "#995045");
  }
  for (const z of [3.73, 8.23]) c.solid(s * 5.75, z, 6.48, 0.12, 1.08, true);
}

// The two mapped carriageways run diagonally across the local gate axes.
// Anchor the green median to their midline, not parallel to the lintel.
function median(c: Campus) {
  const green = "#257962",
    a = Math.atan(0.209);
  for (let k = -5; k <= 5; k++) {
    const x = k * 3.54;
    const z = 31.89 - 0.209 * x;
    for (const y of [0.21, 1.01]) c.box(x, y, z, 3.65, 0.059, 0.065, green, a);
    // A yawed rail cannot use the unrotated gate collision rectangle.
    const { ox, oz, axis } = c,
      centre = c.project(x, z);
    c.place(centre.x, centre.z, axis + a);
    c.solid(0, 0, 3.63, 0.09, 1.22, true);
    c.place(ox, oz, axis);
    for (let i = 0; i < 12; i++) {
      const u = x + (i - 5.5) * 0.295,
        v = 31.89 - 0.209 * u;
      c.box(u, 0.615, v, 0.039, 0.81, 0.046, green, a);
      if (i % 2 === 0) {
        c.box(u, 1.093, v, 0.049, 0.24, 0.052, green, a);
        c.box(u + 0.1475, 1.198, v - 0.031, 0.298, 0.042, 0.054, green, a);
        c.box(u + 0.295, 1.093, v - 0.062, 0.049, 0.24, 0.052, green, a);
      }
    }
    if (k % 2 === 0) c.add(round, x, 1.195, z, 0.122, 0.122, 0.073, "#ecb239", a);
  }
}

function archLine(c: Campus, x: number, r: number, tall: number) {
  const paint = "#82654b";
  const u = (t: number) => x + r * Math.cos(t),
    y = (t: number) => 5.13 + tall * Math.sin(t);
  for (let j = 0; j < 30; j++) {
    const t = (j * Math.PI) / 30,
      end = ((j + 1) * Math.PI) / 30;
    const a = (u(t) + u(end)) / 2,
      b = (y(t) + y(end)) / 2;
    const rise = y(end) - y(t),
      run = u(end) - u(t);
    const v = Math.max(1.787 + (a - 7.11) * 0.151, a > 12.47 && b < 7.42 ? 2.757 : 0);
    const tilt = Math.atan2(rise, run * 1.011);
    c.box(a, b, v, Math.hypot(rise, run * 1.011) + 0.015, 0.083, 0.09, paint, -0.15, tilt);
    c.box(
      a,
      b + 0.071,
      v - 0.014,
      Math.hypot(rise, run * 1.011) + 0.017,
      0.051,
      0.1,
      "#e4c79c",
      -0.15,
      tilt,
    );
  }
}
function qunxianPassageMarks(c: Campus) {
  const paving = new GradedPaving(c);
  const side = qunxianPassage.slice(1).map((next, i) => {
    const start = qunxianPassage[i]!;
    const dx = next.x - start.x;
    const dz = next.z - start.z;
    const length = Math.hypot(dx, dz);
    return { x: -dz / length, z: dx / length };
  });
  const edges = qunxianPassage.map((point, i) => {
    const a = side[i - 1] ?? side[0]!;
    const b = side[i] ?? a;
    const scale = 0.8 / (1 + a.x * b.x + a.z * b.z);
    const x = (a.x + b.x) * scale;
    const z = (a.z + b.z) * scale;
    const left: Pair = [point.x - x, point.z - z];
    const right: Pair = [point.x + x, point.z + z];
    return { left, right };
  });
  for (let i = 1; i < edges.length; i++) {
    const a = edges[i - 1]!;
    const b = edges[i]!;
    paving.quad([a.left, a.right, b.right, b.left], 0.052, 0, "#b5a993");
  }

  function arrow(i: number, j: number, offset: number) {
    const start = qunxianPassage[i]!;
    const end = qunxianPassage[j]!;
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    const x = (end.x - start.x) / length;
    const z = (end.z - start.z) / length;
    const at = (along: number, across: number): Pair => [
      start.x + x * (offset + along) - z * across,
      start.z + z * (offset + along) + x * across,
    ];
    paving.quad(
      [at(-0.55, -0.09), at(-0.55, 0.09), at(0.06, 0.09), at(0.06, -0.09)],
      0.057,
      0,
      white,
    );
    paving.polygon([at(0.04, -0.34), at(0.67, 0), at(0.04, 0.34)], 0.063, white);
  }
  arrow(0, 1, 0.91);
  arrow(1, 2, 3.25);
  arrow(4, 3, 2.15);
  arrow(4, 5, 2.8);
  arrow(5, 4, 6.7);
  arrow(qunxianPassage.length - 1, qunxianPassage.length - 2, 2.4);
  paving.finish();
}

export function qunxianCourt(c: Campus) {
  const { lot, base } = c;
  if (!c.scene.userData.recordLot) c.lot = "";
  const pavement = new GradedPaving(c);
  pavement.box(0, 0.016, 10.66, 27.7, 0.037, 22.35, "#bcb7ae", true);
  pavement.finish(gateApron);
  if (!c.scene.userData.recordLot) qunxianPassageMarks(c);
  const block = c.block;
  if (!c.scene.userData.recordLot) c.block = canopyStone;
  for (const s of [-1, 1]) queue(c, s);
  c.block = block;
  median(c);
  if (!c.scene.userData.recordLot) c.block = canopyStone;
  c.base = terrainHeight(c.ox, c.oz);
  c.box(10.66, 5.51, 2.127, 5.51, 2.11, 0.26, "#dbc6ab", -0.15);
  archLine(c, 10.67, 2.37, 3.78);
  archLine(c, 10.67, 0.76, 1.51);
  c.box(0, 5.16, 1.1, 11.44, 0.09, 1.08, "#cbcbc4");
  for (let j = -3; j <= 3; j++) {
    c.add(disk, j * 1.54, 5.096, 1.39, 0.14, 0.042, 0.14, light);
  }
  c.block = block;
  c.lot = lot;
  c.base = base;
}
