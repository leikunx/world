// A single relief atlas projected in the wall plane, so the same line can
// travel over a curved cheek, an eyelid and an ear without UV seams.
// These are anonymous studies. No real portrait, biographical text or
// name-to-position mapping is inferred from a distant view of the wall.
import { Vector4, type MeshLambertMaterial } from "three";
import { paint } from "./materials";
import { memorialWall } from "./fixtures";
import { seeded } from "./site";
import { originalPlan } from "./edition";
import {
  bay,
  bustLift,
  bustScale,
  panelWidth,
  plaqueBottom,
  wallLength,
  wallMargin,
} from "./wall-plan";
import { panelAtlas, titleStone } from "./wall-engraving";

type Pen = CanvasRenderingContext2D;
const cut = "#625b55",
  crest = "#fff2d7",
  mid = "#bcb3a4",
  dark = "#393a39";
function carving(c: Pen, index: number) {
  const random = seeded(1803 + index * 321);
  const line = (path: string, ink = cut, w = 2) => {
    c.lineWidth = w;
    c.strokeStyle = ink;
    c.stroke(new Path2D(path));
  };
  const face = (path: string, col: string) => {
    c.fillStyle = col;
    c.fill(new Path2D(path));
  };
  const oval = (x: number, y: number, u: number, v: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, u, v, 0, 0, 2 * Math.PI);
    c.fill();
  };
  const relief = (path: string, width = 2) => {
    c.save();
    c.translate(-0.75, -1.4);
    line(path, crest, width + 0.6);
    c.restore();
    line(path, cut, width);
  };
  c.lineJoin = c.lineCap = "round";
  const coat = c.createLinearGradient(44, 152, 255, 262);
  for (const [t, col] of [
    [0, mid],
    [0.13, "#eee6d7"],
    [0.35, "#908883"],
    [0.61, "#bba990"],
    [0.82, "#706b61"],
    [1, "#9c9b8e"],
  ] as const)
    coat.addColorStop(t, col);
  c.fillStyle = coat;
  c.fillRect(0, 0, 300, 300);
  c.translate(150, 0);
  const collar = index % 3 === 0;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    relief("M86 176Q105 185 111 228L116 279", 2.6);
    line("M98 204L90 267M103 230L82 279", "#efe8c569", 3);
    line("M66 175Q86 194 84 216", "#6c625b", 4);
    if (collar) {
      face("M0 175L2 200L42 169L37 139Z", "#8d877f");
      relief("M2 293L2 196L42 169L37 139");
    } else {
      face("M0 148L12 206L41 164L25 127Z", "#ded5c6");
      face("M11 205L30 178L33 183L14 219Z", "#7b7367");
      face("M0 278L42 152L68 180L50 184L66 192Z", "#c4b89e");
      relief("M0 278L42 152L68 180L50 184L66 192Z", 2.4);
      line("M14 249L38 192", "#f5d9a8", 1.6);
    }
    c.restore();
  }
  if (collar) {
    for (let y = 204; y < 294; y += 27) {
      oval(0, y, 4.5, 4.5, dark);
      oval(-1, y - 1, 3.3, 3.3, mid);
      oval(-2, y - 2, 1.7, 1.7, crest);
    }
  } else {
    face("M-11 174L0 166L11 174L6 192L15 237L0 263L-14 237L-5 190Z", "#635e58");
    line("M-9 177L-4 190L-7 228M0 191L9 177", mid, 3);
  }
  c.translate(((((index * 7) % 5) - 2) * 0.017 * 300) / 1.4, 0);
  oval(0, 143, 37, 21, "#7d756d");
  const depth = 134 + random() * 8;
  const jaw = 33 + random() * 11;
  const shape =
    "M-49 45Q-61 84 -" +
    jaw +
    " 117Q0 " +
    (depth + 28) +
    " " +
    jaw +
    " 117Q60 85 49 40Q0 2 -49 45Z";
  const skin = c.createRadialGradient(-13, 58, 7, 0, 85, 62);
  skin.addColorStop(0, "#f6e9d3");
  skin.addColorStop(0.52, "#dbd0be");
  skin.addColorStop(0.86, "#9d9286");
  skin.addColorStop(1, "#726959");
  c.fillStyle = skin;
  c.fill(new Path2D(shape));
  line(shape, "#655849", 2);
  const glasses = index % 4 !== 1 && index % 5 !== 0;
  const beard = index % 7 === 2;
  const part = index % 2 === 0 ? -1 : 1;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    oval(53, 98, 8, 14, "#837761");
    relief("M52 102Q54 86 59 91Q64 101 53 108", 2);
    face("M5 84Q18 64 49 80Q30 86 22 94Z", "#6f675f");
    face("M29 93Q44 89 44 96L35 107L19 99Z", "#e9dbc0");
    face("M9 69Q19 63 33 66L44 72Q20 68 10 75Z", cut);
    line("M10 68Q18 62 35 66", crest, 1.6);
    face("M10 85Q22 76 37 84Q25 90 10 85Z", "#f1e3c7");
    line("M10 84Q22 75 38 83", dark, 2.7);
    oval(24 + part * side * 1.25, 83, 4.5, 3.85, "#443f36");
    oval(23 + part * side * 1.25, 81.6, 1.6, 1.35, crest);
    line("M14 88Q26 94 36 87", "#766958", 1.7);
    line("M17 92Q28 98 35 91", crest, 1.2);
    if (glasses) {
      const round = index % 3 === 1;
      relief(
        round
          ? "M6 84A17 15 0 1 0 40 84A17 15 0 1 0 6 84"
          : "M6 78Q23 74 42 78L40 90Q38 96 25 97Q7 97 6 78Z",
        2.9,
      );
      line("M42 80L55 78", cut, 3.4);
    }
    line("M14 105Q25 111 25 125", "#796e60", 1.5);
    line("M15 104Q27 110 27 119", crest, 2);
    line("M8 93L12 104Q10 109 6 107", cut, 2.4);
    if (beard) face("M1 113Q15 110 22 121L18 125L1 117Z", cut);
    c.restore();
  }
  if (glasses) relief("M-6 82Q0 78 6 82", 2.6);
  face("M-4 80L-9 105L2 109L7 102L2 93Z", "#ad9577");
  line("M-3 87L-6 101L-1 103", crest, 3);
  line("M-6 107Q0 111 7 107", dark, 2);
  line(index % 3 ? "M-16 119Q1 122 16 118" : "M-15 122Q0 118 14 121", dark, 2.3);
  line("M-10 124Q0 127 9 124", crest, 1.8);
  line("M-12 134Q-5 131 8 133", "#e0c8a4", 3);
  for (let j = 0; j < index % 4; j++)
    line("M-19 " + (56 - 4 * j) + "Q-3 " + (54 - 4 * j) + " 22 " + (55 - 4 * j), "#76624f8a", 1);
  c.scale(part, 1);
  const peak = 24 + random() * 19;
  face("M-52 79Q-54 18 -23 15Q48 2 54 54L48 77L41 48L22 " + peak + "Q-12 52 -41 49Z", "#787060");
  for (let j = 0; j < 15; j++) {
    const sx = 24 - j * 0.7,
      v = peak - 1.2 * j;
    line(
      "M" + sx + " " + v + "Q-17 " + (v + 11) + " -47 " + (58 - j * 1.65),
      j % 2 ? "#cfb999" : "#574f45",
      1.6,
    );
    line(
      "M" + sx + " " + v + "Q43 " + (v + 7) + " 49 " + (62 - j * 1.6),
      j % 2 ? "#887a64" : "#484438",
      2,
    );
  }
}

export function patina(
  mat: MeshLambertMaterial,
  low: boolean,
  cast: MeshLambertMaterial,
  title: MeshLambertMaterial,
) {
  if (mat.map) return;
  const unit = low ? 132 : 252;
  mat.map = paint(unit * 6, unit * 3, (c, w, h) => {
    for (let i = 0; i < 18; i++) {
      c.save();
      c.translate((i % 6) * unit, Math.floor(i / 6) * unit);
      c.scale(unit / 300, unit / 300);
      c.beginPath();
      c.rect(0, 0, 300, 300);
      c.clip();
      carving(c, i);
      c.restore();
    }
    const grain = seeded(9134);
    const pixels = c.getImageData(0, 0, w, h);
    for (let j = 0; j < pixels.data.length; j += 4) {
      const mottling = (grain() - 0.5) * 31;
      for (let k = 0; k < 3; k++) pixels.data[j + k] = pixels.data[j + k]! + mottling;
    }
    c.putImageData(pixels, 0, 0);
  });
  mat.color.setScalar(2.04);
  const [[x1, z1], [x0, z0]] = memorialWall;
  const wall = new Vector4(x0, z0, (x1 - x0) / wallLength, (z1 - z0) / wallLength);
  // One set of wall coordinates for all the separate cast components.
  project(mat, wall, 3, 1.4 * bustScale, 1.4 * bustScale, bustLift + 2.225 * bustScale);
  if (originalPlan) return;
  cast.map = panelAtlas(low);
  cast.color.setScalar(3.9);
  project(cast, wall, 1, panelWidth, 1.92, plaqueBottom + 1.92);
  title.map = titleStone(low);
  title.needsUpdate = true;
}

function project(
  mat: MeshLambertMaterial,
  wall: Vector4,
  rows: number,
  width: number,
  height: number,
  top: number,
) {
  const tileLayout = new Vector4(width, height, top, rows);
  mat.customProgramCacheKey = () => "mingde-relief";
  mat.onBeforeCompile = (program) => {
    program.uniforms.wall = { value: wall };
    program.uniforms.bay = { value: bay };
    program.uniforms.margin = { value: wallMargin };
    program.uniforms.tileLayout = { value: tileLayout };
    program.vertexShader =
      "uniform vec4 wall, tileLayout;\nuniform float bay, margin;\n" +
      program.vertexShader.replace(
        "#include <uv_vertex>",
        `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        float along=dot(p.xz-wall.xy,wall.zw)-margin;
        float idx=clamp(floor(along/bay),0.,17.);
        vec2 tile=vec2(mod(idx,6.),mod(floor(idx/6.),tileLayout.w));
        vec2 uvLocal=vec2((along-(idx+.5)*bay)/tileLayout.x+.5,(tileLayout.z-p.y)/tileLayout.y);
        vMapUv=(tile+clamp(uvLocal,.008,.992))/vec2(6.,tileLayout.w);
        vMapUv.y=1.-vMapUv.y;
      #endif`,
      );
  };
  mat.needsUpdate = true;
}
