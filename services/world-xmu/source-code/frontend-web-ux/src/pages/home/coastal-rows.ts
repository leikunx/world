import { BoxGeometry, CylinderGeometry, MeshLambertMaterial, TorusGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { CourtBlock } from "./coastal-row-plan";
import { distantShapes } from "./detail-shapes";
import type { Elevation, WallPen } from "./wall-geometry";

// Haibin East, plates 034–038 and street views 049–059. Long sides have
// projecting enclosed balconies. Only a narrow stair sash breaks each end.
// The original survey's axes, number of storeys and roof pitches remain.
const wall = "#ebe9e2",
  pink = "#c58c86",
  frame = "#eee8da",
  lintel = "#a4726d",
  steel = "#554e4c",
  step = 3.08;
const sash = mergeGeometries([
  ...[-0.485, 0, 0.485].map((u) => new BoxGeometry(0.023, 1, 0.068).translate(u, 0, 0)),
  ...[-0.481, 0.27, 0.481].map((v) => new BoxGeometry(1, 0.036, 0.071).translate(0, v, 0)),
]);
// Long rectangular white ceramic tiles. The shorter pink facing is laid
// upright. The derivative filter fades the grout as a tile becomes subpixel.
// Keep this local to these boxes, including in the low-detail batches.
const tile = new BoxGeometry();
const ceramic = new MeshLambertMaterial();
tile.userData.finish = ceramic;
ceramic.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 vCourse;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `
      vCourse = (modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>
    `,
    );
  shader.fragmentShader =
    "varying vec3 vCourse;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      vec2 uv = vec2(vCourse.x + vCourse.z,vCourse.y);
      bool upright = diffuseColor.r - diffuseColor.g > .15;
      vec2 cells = uv * (upright ? vec2(13.,7.) : vec2(4.65,13.));
      vec2 span = max(fwidth(cells), vec2(.001));
      vec2 seam = .5-abs(fract(cells)-.5);
      vec2 stroke = (1.-smoothstep(vec2(.0),span+.023,seam)) *
        min(vec2(1.), .075/span) * (1.-smoothstep(vec2(.4),vec2(1.2),span));
      float stain = sin(uv.x*.74 + sin(uv.x*2.58))*sin(uv.y*.35);
      diffuseColor.rgb *= .965 + .023*stain - .55*max(stroke.x,stroke.y);
    `,
    );
};
// Photograph 038 shows two adjacent fans with radiating bars above a
// straight transom and a line of welded rings between the horizontal rails.
const grille = mergeGeometries([
  ...[-0.462, -0.136, -0.043, 0.314].map((v) =>
    new BoxGeometry(1, 0.014, 0.024).translate(0, v, 0),
  ),
  ...Array.from({ length: 13 }, (_, i) =>
    new BoxGeometry(0.007, 0.793, 0.019).translate((i - 6) * 0.082, -0.076, 0),
  ),
  ...[-0.246, 0.246].flatMap((cx) => [
    new TorusGeometry(0.243, 0.008, 4, 12, Math.PI).scale(1, 0.93, 1.6).translate(cx, 0.313, 0),
    ...[-1, 0, 1].map((i) =>
      new BoxGeometry(0.009, 0.232, 0.018)
        .translate(0, 0.113, 0)
        .rotateZ(i * 0.81)
        .translate(cx, 0.31, 0),
    ),
    new TorusGeometry(0.041, 0.006, 4, 8).translate(cx, -0.09, 0.005),
  ]),
]);
const rail = mergeGeometries([
  new BoxGeometry(1, 0.045, 0.052).translate(0, 0.2, 0),
  ...Array.from({ length: 8 }, (_, i) =>
    new BoxGeometry(0.007, 0.42, 0.027).translate((i - 3.5) / 7.24, 0, 0),
  ),
]);
const fan = mergeGeometries([
  new CylinderGeometry(0.193, 0.193, 0.04, 12).rotateX(Math.PI / 2),
  ...[-0.49, 0.29].map((t) => new BoxGeometry(0.043, 0.052, 0.463).translate(t, -0.302, -0.21)),
]);
const grilleLight = mergeGeometries([
  ...[-0.474, 0.474].map((u) => new BoxGeometry(0.037, 1, 0.05).translate(u, 0, 0)),
  ...[-0.482, 0.328].map((y) => new BoxGeometry(1, 0.024, 0.047).translate(0, y, 0)),
]);
const pipe = new CylinderGeometry(0.048, 0.048, 1, 6);
distantShapes.set(grille, grilleLight);
distantShapes.set(sash, new BoxGeometry(1, 0.036, 0.071).translate(0, 0.27, 0));
distantShapes.set(rail, new BoxGeometry(1, 0.055, 0.064).translate(0, 0.2, 0));

// Rotate a triangular prism so its ridge runs parallel to the long wall.
const gable = new CylinderGeometry(1, 1, 1, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
const fronts = ["#48565c", "#566467", "#696960", "#505d62", "#424e50"];
export function coastalRow(pen: WallPen, ground: Elevation, row: CourtBlock) {
  const { ox, oz, axis, base, lot, rooftop } = pen;
  const {
    lot: [x, z, angle, width, depth],
    floors,
    id,
  } = row;
  const turn = id === "YW03" || id === "YW04";
  const sideEntry = id === "YW05" || id === "YW06";
  const half = depth / 2,
    end = width / 2,
    height = (id.startsWith("Y") ? 3.18 : step) * floors,
    front = half - 1.08;
  // Survey prefixes are one or two letters. Only the last two digits are numeric.
  const n = Number(id.slice(-2)) + id.charCodeAt(0);
  const modules = Math.max(1, Math.round(width / 18));
  const pitch = width / modules;
  pen.lot = "";
  pen.place(x, z, angle + (turn ? Math.PI : 0));
  pen.rooftop = false;
  const at = (u: number, v: number) => {
    const point = pen.project(u, v);
    return ground(point.x, point.z);
  };
  const floor = id.startsWith("Y") ? at(0, 0) + 0.12 : at(0, -half) + 0.23;
  const story = height / floors;
  pen.base = floor;
  // Follow the same uphill sill as the landing in east-neighbors. The low
  // side can expose a partial basement. Keep the plinth under the whole lot.
  let low = -0.09;
  for (let u = -end; u <= end + 1; u += 1)
    for (const v of [-half, 0, half]) low = Math.min(low, at(Math.min(end, u), v) - floor - 0.36);
  pen.box(0, low / 2, 0, width + 0.12, -low + 0.05, depth + 0.12, "#9d978c");
  pen.add(tile, 0, height / 2, -0.54, width, height, depth - 1.08, wall);
  pen.box(0, 0.18, -0.54, width + 0.1, 0.29, depth - 0.98, "#afa69c");
  for (const s of [-1, 1]) {
    // Blind summer ends with a narrow vertical service stack and a single
    // small opening per storey offset towards the back of the house.
    const u = s * (end + 0.02);
    const v = -half * 0.34;
    pen.box(u, height / 2, -half * 0.71, 0.23, height, 0.33, "#d2d0ca");
    for (let j = 0; j < floors; j++) {
      const y = j * story;
      pen.box(u, y + 0.18, -0.54, 0.083, 0.22, depth - 1.055, pink);
      // Facing gables at the turn (056–057) have two low, shaded
      // recesses on either side of the central service pier.
      if (j === 0 && s > 0 && (id === "E05" || id === "YW03")) {
        for (const t of [-1, 1]) {
          const a = t * 1.21;
          const lip = id === "YW03" ? 0.75 : 0.18;
          pen.box(u, lip + 1.04, a, 0.09, 2.064, 1.37, "#43423c");
          pen.add(sash, u + 0.047, lip + 1.04, a, 1.39, 2.084, 1, "#7a7470", Math.PI / 2);
          pen.add(grille, u + 0.081, lip + 1.34, a, 1.34, 1.32, 1, "#655e53", Math.PI / 2);
          pen.add(tile, u + 0.147, (2.2 + lip) / 2, a - 0.92, 0.351, 2.2 + lip, 0.434, wall);
        }
        pen.box(u + 0.124, id === "YW03" ? 2.94 : 2.37, 0, 0.536, 0.174, 5.29, pink);
        continue;
      }
      pen.box(u, y + 1.88, v, 0.082, 0.99, 0.83, "#4c5556");
      pen.add(sash, u + s * 0.058, y + 1.88, v, 0.89, 1.07, 1, "#acaaa4", (s * Math.PI) / 2);
    }
    pen.add(pipe, u + 0.112 * s, height / 2, -half * 0.66, 1, height, 1, "#acaaa2");
  }
  for (let j = 0; j < floors; j++) {
    const y = j * story;
    pen.box(0, y + 0.18, front + 0.014, width, 0.225, 0.036, pink);
    pen.box(0, y + 0.18, -half - 0.012, width, 0.225, 0.032, pink);
  }
  for (let i = 0; i < modules; i++) {
    const mid = (i + 0.5) * pitch - end;
    // Recessed windows between the jutting balcony stacks. Open and
    // enclosed balustrades coexist even on the same vertical stack.
    const bay = Math.min(pitch * 0.191, 3.58);
    for (const s of [-1, 1]) {
      const u = mid + s * 0.261 * pitch;
      pen.add(pipe, u - s * (bay / 2 + 0.31), height / 2, front + 0.097, 1, height, 1, "#b9b9b6");
      pen.box(u + s * (bay / 2 - 0.073), height / 2, front + 0.39, 0.15, height, 0.925, pink);
      pen.box(
        mid + s * (pitch / 2 - 0.24),
        height / 2,
        front + 0.06,
        0.41,
        height,
        0.18,
        "#dcd8d1",
      );
      const shadow = u + s * (bay / 2 + 0.765);
      for (let j = 0; j < floors; j++) {
        const y = j * story,
          variant = (n + i + j * 3 + (s + 1) * 2) % 5;
        const dark = fronts[variant]!;
        pen.box(u, y + 1.56, front + 0.04, bay - 0.29, 2.45, 0.117, dark);
        pen.add(sash, u, y + 1.57, front + 0.117, bay - 0.23, 2.46, 1, frame);
        if (j > 0) {
          pen.box(u, y + 0.035, front + 0.49, bay + 0.075, 0.161, 1.172, "#e8dad1");
          pen.add(tile, u, y + 0.472, half - 0.068, bay, 0.805, 0.162, pink);
          pen.box(u, y + 0.888, half - 0.054, bay + 0.065, 0.075, 0.19, frame);
          pen.box(u - s * (bay / 2 - 0.071), y + 0.463, front + 0.58, 0.144, 0.8, 0.89, pink);
          if (variant === 1 || variant === 3)
            pen.add(rail, u, y + 1.12, half - 0.06, bay, 1, 1, steel);
          else {
            pen.box(u, y + 1.895, half - 0.155, bay - 0.24, 1.928, 0.074, dark);
            pen.add(
              grille,
              u,
              y + 1.816,
              half - 0.08,
              bay - 0.11,
              1.88,
              1,
              variant ? "#bcbbb5" : steel,
            );
          }
        }
        // Small sloping weather shades project past the top of a few bays.
        if (j > 0 && (variant === 4 || (i + j + n) % 6 === 0)) {
          const shade = variant === 4 ? "#58798a" : "#cfbd8a";
          pen.box(u, y + 2.847, half + 0.258, bay + 0.16, 0.053, 0.718, shade, 0, 0, 0.19);
          pen.box(u, y + 2.749, half + 0.607, bay + 0.16, 0.093, 0.071, shade);
        }
        if ((j + i + n) % 3 !== 0) {
          pen.box(shadow, y + 1.12, front + 0.245, 0.94, 0.569, 0.421, "#d5d1ba");
          pen.add(fan, shadow + 0.121, y + 1.13, front + 0.466, 1, 1, 1, "#676665");
        }
        // The opposite lane shows security grilles arched above the sash.
        const width = Math.min(bay * 0.73, 2.36);
        for (const b of [0.139, 0.382]) {
          const px = mid + s * pitch * b;
          pen.box(px, y + 1.512, -half - 0.047, width, 1.518, 0.103, dark);
          pen.add(grille, px, y + 1.58, -half - 0.192, width + 0.16, 1.878, 1, steel, Math.PI);
          pen.box(px, y + 0.696, -half - 0.125, width + 0.235, 0.094, 0.31, frame);
        }
        const slot = mid + s * pitch * 0.085;
        pen.box(slot, y + 1.48, front + 0.04, width * 0.88, 1.478, 0.109, dark);
        pen.add(grille, slot, y + 1.608, front + 0.161, width * 0.91, 1.822, 1, steel);
      }
    }
  }
  const stair = 2.52;
  pen.add(tile, 0, height / 2, -half - 0.12, stair, height, 0.315, "#ece9e2");
  for (let j = 1; j < floors; j++) {
    pen.box(0, j * story + 0.33, -half - 0.284, stair + 0.07, 0.78, 0.111, pink);
    pen.box(0, j * story + 1.831, -half - 0.311, 1.82, 1.889, 0.1, "#515955");
    pen.add(sash, 0, j * story + 1.831, -half - 0.381, 1.921, 1.953, 1, "#bdc6c3");
  }
  // End entrances for the last two blocks are drawn by neighborSteps.
  // The other three use its original landing. The even-bay case faces
  // away from the camera and its positive stair offset is reversed here.
  if (!sideEntry) {
    const count = Math.floor(width / 3.75);
    const door = turn && count % 2 === 0 ? -(width - 0.68) / (count * 2) : 0;
    pen.box(door, 1.267, -half - 0.301, 1.976, 2.534, 0.14, "#434649");
    pen.box(door, 1.25, -half - 0.389, 0.057, 2.5, 0.054, "#afa698");
    if (id !== "A03") pen.box(door, 2.664, -half - 0.513, 3.13, 0.15, 1.142, "#ddd7cc");
  }
  // In the westward view along the forest lane (053) a ribbed blue
  // canopy covers the entrance. 055 shows two short
  // awnings, bracketed air conditioners and a dark drain on the back row.
  if (id === "A03" || id === "E03") {
    const awnings = id === "A03" ? [0] : [-6.25, 2.16];
    for (const u of awnings) {
      const blue = id === "A03";
      const length = blue ? 5.83 : 3.71;
      const projection = blue ? 1.37 : 0.83;
      const tone = blue ? "#426b96" : "#969786";
      pen.box(u, 2.69, -half - 0.5 * projection, length, 0.066, projection, tone, 0, 0, -0.11);
      pen.box(u, 2.57, -half - projection, length, 0.145, 0.059, tone);
      for (const sign of [-1, 1]) {
        pen.box(
          u + sign * (length * 0.5 - 0.28),
          2.39,
          -half - projection * 0.42,
          0.058,
          0.067,
          projection * 0.99,
          steel,
          0,
          0,
          -0.61,
        );
      }
      if (blue)
        for (let i = 0; i < 29; i++)
          pen.box(
            u + (i - 14) * 0.197,
            2.697,
            -half - 0.5 * projection,
            0.039,
            0.078,
            projection,
            "#779bb8",
            0,
            0,
            -0.11,
          );
    }
    for (const u of [-pitch * 0.24, pitch * 0.24]) {
      pen.add(pipe, u, height / 2, -half - 0.121, 1, height, 1, "#7a7667");
      for (let j = 1; j < floors; j += 2) {
        const y = j * story + 1;
        pen.box(u + 0.74, y, -half - 0.257, 0.96, 0.57, 0.423, "#cdcabc");
        pen.add(fan, u + 0.64, y, -half - 0.488, 1, 1, 1, "#636356", Math.PI);
      }
    }
  }
  pen.rooftop = true;
  pen.box(0, height + 0.054, 0, width + 0.31, 0.2, depth + 0.187, frame);
  pen.box(0, height + 0.172, 0, width - 0.16, 0.089, depth - 0.22, "#959189");
  if (row.pitched) {
    const rise = depth * 0.19;
    pen.add(
      gable,
      0,
      height + rise / 3 + 0.214,
      0,
      width,
      (2 * rise) / 3,
      depth / Math.sqrt(3),
      wall,
    );
    for (const s of [-1, 1]) {
      pen.box(
        0,
        height + rise / 2 + 0.22,
        (s * half) / 2,
        width + 0.51,
        0.155,
        Math.hypot(half, rise) + 0.22,
        lintel,
        0,
        0,
        s * Math.atan2(rise, half),
      );
    }
    pen.box(0, height + rise + 0.263, 0, width + 0.601, 0.186, 0.283, lintel);
  } else {
    for (const s of [-1, 1]) {
      pen.box(s * (end - 0.1), height + 0.367, 0, 0.222, 0.51, depth, wall);
      pen.box(0, height + 0.367, s * (half - 0.106), width - 0.418, 0.51, 0.224, pink);
    }
    pen.box(0, height + 1.45, -half + 2.17, 3.49, 2.604, 4.086, wall);
    pen.box(0, height + 2.823, -half + 2.17, 3.825, 0.166, 4.36, pink);
  }
  pen.place(ox, oz, axis);
  pen.base = base;
  pen.lot = lot;
  pen.rooftop = rooftop;
}
