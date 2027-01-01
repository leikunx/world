import * as T from "three";
import { masonry } from "./atmosphere";
import { type Campus, post, round } from "./campus";
import { canopy, flowers } from "./plants";
import { library, libraryProfile } from "./library-steps";
import { Paving } from "./postcard-paving";
import { libraryLocal, libraryRectangle } from "./library-frame";
import { map } from "./geography";
import { granite, windowBay } from "./living-kit";

const stone = "#c3b6a1",
  trim = "#dbcebb",
  edging = "#7a7467";

// Cut the film's 48 columns of granite pavers to the bend in the road.
// Each corner follows the terrain, even where the verge narrows to one flag.
function forecourtPaving(c: Campus) {
  const paving = new Paving();
  const [, roadWidth, , path] = map.roads.find(([id]) => id === 155906971)!;
  const a = libraryLocal(...path.at(-2)!);
  const b = libraryLocal(...path.at(-1)!);
  const slope = (b.v - a.v) / (b.u - a.u);
  function kerb(u: number) {
    return a.v + (u - a.u) * slope - 0.5 * roadWidth * Math.hypot(1, slope);
  }
  const width = library.halfWidth / 24;
  const start = 12.15;
  for (let i = 0; i < 48; i++) {
    const u = (i - 24) * width;
    const v = u + width;
    const a = kerb(u),
      b = kerb(v);
    const rows = Math.max(1, Math.round((Math.min(a, b) - start) / 0.65));
    for (let j = 0; j < rows; j++) {
      const z = start + j * 0.65;
      const end = j === rows - 1;
      const left = end ? a : z + 0.65,
        right = end ? b : z + 0.65;
      const border = i < 2 || i > 45 || i === 22 || i === 25;
      const tint = border ? "#938978" : (i * 5 + j * 3) % 7 < 2 ? "#b2a38d" : stone;
      paving.quad([u, 0.018, z], [u, 0.018, left], [v, 0.018, right], [v, 0.018, z], edging);
      paving.quad(
        [u + 0.006, 0.03, z + 0.006],
        [u + 0.006, 0.03, left - 0.006],
        [v - 0.006, 0.03, right - 0.006],
        [v - 0.006, 0.03, z + 0.006],
        tint,
      );
    }
  }
  paving.finish(c);
}

function lamp(c: Campus, x: number) {
  const metal = "#284544";
  const z = 11.08;
  c.add(post, x, 0.45, z, 0.18, 0.32, 0.18, metal);
  c.add(post, x, 1.63, z, 0.083, 2.33, 0.083, metal);
  c.add(post, x, 2.8, z, 0.17, 0.13, 0.17, metal, 0, Math.PI);
  c.add(round, x, 3.03, z, 0.235, 0.315, 0.235, "#f2e7c8");
  c.add(post, x, 3.25, z, 0.252, 0.13, 0.252, metal);
}

function boxwood(c: Campus, x: number, y: number, z: number, size: number, bloom: boolean) {
  c.add(round, x, y, z, size * 0.46, size * 0.4, size * 0.46, "#456331");
  for (let i = 0; i < 3; i++) {
    const a = ((i + c.rnd() * 0.3) * Math.PI) / 3;
    c.add(canopy, x, y, z, size, size * 0.94, 1, i ? "#6c903c" : "#4d713b", a);
    if (bloom) c.add(flowers, x, y + 0.1, z, size, size, 1, "#d95677", a);
  }
}

const { scale } = library;
const archRadius = 7.38 / 2;
const clearRadius = 0.91 * archRadius;
const spring = 1.95 + 10.6 - 1.12 * archRadius;
// Match the existing stone surround in academic.ts and living-kit.ts. The
// lining starts on its back face at z = 2.03 and runs to the closed glazing.
function archLining() {
  const section = new T.Shape();
  section.moveTo(-archRadius, 0);
  section.lineTo(-archRadius, 1.12 * archRadius);
  section.lineTo(archRadius, 1.12 * archRadius);
  section.lineTo(archRadius, 0);
  section.lineTo(clearRadius, 0);
  section.absarc(0, 0, clearRadius, 0, Math.PI, false);
  section.closePath();
  const shape = new T.ExtrudeGeometry(section, { depth: 1, bevelEnabled: false, curveSegments: 9 });
  const positions = shape.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  // Keep the enclosure readable in lighting tiers without local shadows.
  const outer = new T.Color("#a0927d");
  const inner = new T.Color("#37312a");
  for (let i = 0; i < positions.count; i++)
    (positions.getZ(i) > 0 ? outer : inner).toArray(colors, i * 3);
  shape.setAttribute("color", new T.BufferAttribute(colors, 3));
  const finish = masonry();
  finish.vertexColors = true;
  shape.userData.finish = finish;
  return shape;
}

let lining: T.BufferGeometry | undefined;
function libraryPorch(c: Campus) {
  const back = -0.99;
  const front = 2.03;
  const wallWidth = archRadius - clearRadius;
  c.add((lining ??= archLining()), 0, spring, back, scale, 1, front - back, "#ffffff");
  for (const side of [-1, 1]) {
    c.box(
      side * (clearRadius + wallWidth / 2) * scale,
      (spring + 2) / 2,
      (front + back) / 2,
      wallWidth * scale,
      spring - 2,
      front - back,
      "#805747",
    );
    // Photos 104 and 105 show the band returning along opposite side walls.
    c.box(side * (clearRadius - 0.15) * scale, 6.66, 0.565, 0.32 * scale, 0.29, 1.73, "#776b5f");
  }
  c.box(0, 6.66, -0.55, 2 * clearRadius * scale, 0.29, 0.5, "#655b50");

  // Below the beam there is still glazing. The upper recess stays shaded
  // in all light presets while the existing GLB doors close the walkway.
  c.box(0, 8.955, -0.947, 2 * archRadius * scale, 7.02, 0.07, "#222322");
  for (let i = -2; i <= 2; i++)
    c.box(i * 1.33 * scale, 5.965, -0.93, 1.28 * scale, 1.01, 0.078, "#30414a");
  for (const x of [-1.5, -0.5, 0.5, 1.5])
    c.box(x * 1.33 * scale, 5.965, -0.89, 0.064 * scale, 1.01, 0.075, "#514c44");
  for (const x of [-2.63, 2.63]) c.box(x * scale, 9.15, -0.88, 0.19 * scale, 5.17, 0.12, "#4b443c");
}

// The reading rooms and the west wing keep their original foundations.
export function libraryForecourt(c: Campus) {
  const { x, z, yaw, base, lower, halfWidth } = library;
  c.game.areas.push({
    name: "图书馆正门",
    en: "Library",
    rebuilt: true,
    outline: libraryRectangle(halfWidth + 2.5, -1, lower.first + 2.5),
  });
  c.place(x, z, yaw);
  c.base = undefined;
  forecourtPaving(c);
  c.base = base;
  // Close the open underside of the arcade and the two wings down to grade.
  function footing(u: number, v: number, width: number, depth: number) {
    c.box(u, -1.99, v, width, 4, depth, "#958d80");
    c.box(u, -0.066, v, width + 0.086, 0.18, depth + 0.086, trim);
  }
  c.place(-834, -448);
  footing(0, -31, 79.97, 50.97);
  footing(-53.4, -28, 24.47, 86.97);
  // A narrow stone return joins the stacks to the west wing. Close the
  // gap between x = -874 and -875.15 at the same face as the ledge.
  c.box(-40.575, 6.5, -5.745, 1.15, 19, 1, granite);
  // Continue the existing window bays across the former south entrance.
  for (const y of [3.48, 8.18, 12.88])
    for (let j = -7; j <= 7; j++) windowBay(c, j * 4.1, y, -5.47, 2.26, 2.89);
  for (const y of [0.92, 5.75, 10.54, 15.6])
    c.box(0, y, -5.43, 80, y === 15.6 ? 0.47 : 0.2, 0.37, granite);

  c.place(x, z, yaw);
  // Join the angled towers to the fixed stacks behind the entrance.
  c.box(0, 6.1, -14, 42.8, 18.8, 17, "#dbcdb7");
  c.box(0, 15.61, -14, 43, 0.34, 17, trim);
  footing(0, 4.43, 32.97 * scale, 10.91);
  libraryPorch(c);
  for (const i of [-2, -1, 0, 1, 2])
    c.box((i + 0.5) * 1.04 * scale, 3.15, -0.706, 0.041, 0.51, 0.088, "#af8e5c");
  for (const s of [-1, 1]) {
    footing(s * 23.63 * scale, -4.5, 14.43 * scale, 17.58);
    const u = s * (halfWidth + lower.halfWidth) * 0.5;
    const width = halfWidth - lower.halfWidth;
    c.box(u, -1.96, 11.06, width, 4.42, 2.36, edging);
    c.box(u, 0.25, 11.06, width + 0.06, 0.11, 2.41, trim);
    c.solid(u, 11.06, width + 0.06, 2.41, 3.2);
    lamp(c, u);
    for (let i = 0; i < 8; i++) {
      const a = u + ((i - 3.5) * width) / 8;
      c.box(a, -0.88, 12.25, width / 8 - 0.018, 2.12, 0.06, i % 3 ? stone : "#b4a48d");
      boxwood(c, a, 0.59, 10.71, 1.16, false);
      boxwood(c, a, 0.47, 11.64, 0.9, true);
    }
    // Keep a clear centre aisle from the road to the recessed doors.
    c.solid(s * 16.218 * scale, 5.52, 0.68 * scale, 8.84, 3.6);
    for (const y of [10.76, 16.73])
      for (const dx of [-2.693, -1.81, -0.904, 0.904, 1.81, 2.693])
        c.box((s * 23.63 + dx) * scale, y, 4.233, 0.049, 3.721, 0.089, "#574d40");
  }
  for (const [i, step] of libraryProfile().steps.entries()) {
    const { front, top, run, halfWidth: w } = step;
    const centre = front - run / 2;
    const low = i < lower.count;
    // The upper thirteen treads already exist in siming.glb.
    if (low) c.box(0, (top - 3) / 2, centre, 2 * w, 3 + top, run, stone);
    c.box(0, top - 0.015, front, 2 * w - 0.48, 0.038, 0.053, trim);
    for (const s of [-1, 1]) {
      const u = s * (w - 0.282);
      if (!low) {
        c.box(u, top + 0.09, centre, 0.61, 0.21, run, edging);
        c.box(u, top + 0.215, centre, 0.667, 0.071, run - 0.009, stone);
        if ([1, 6, 11].includes(i - lower.count)) {
          c.add(post, u, top + 0.47, centre, 0.31, 0.46, 0.31, "#ac5136", 0, Math.PI);
          c.add(post, u, top + 0.69, centre, 0.372, 0.08, 0.372, "#872924");
          boxwood(c, u, top + 0.95, centre, 0.96, false);
        }
      }
      for (const dx of [1.25, 4.54, 7.89, 11.14, 14.26])
        if (dx * scale < w) c.box(s * dx * scale, top, centre, 0.017, 0.009, run - 0.055, edging);
    }
  }
}
