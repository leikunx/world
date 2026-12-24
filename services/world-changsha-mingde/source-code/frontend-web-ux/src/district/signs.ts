import * as T from "three";
import { paint } from "../materials";
import { neighbourhoods } from "./neighbourhoods";

// OSM target, model wall anchor in campus metres, outward yaw in radians.
// Only the names are mapped. The attached plaques are visitor wayfinding.
// The first camera faces this wall from a clear, off-road approach.
const mounts: [number, number, number, number][] = [
  [1012025282, -147.85, -185.25, -1.6306],
  [471129165, 205.05, -177.4, -1.4793],
  [471129166, -42.75, 132.3, 2.9538],
  [1012025283, 218.27, 129.1, -3.0282],
  [1012025285, -211.6, -75.45, 1.4873],
  [1012025284, -210.22, -185.9, 1.3947],
  [471129167, 351.34, 247.55, 0.0712],
  [647195828, -341.93, -384.25, 0.2138],
  [647274245, -252.97, 208.73, 0.2085],
  [647274243, -37.66, 350.57, 2.8929],
  [647274247, -626.92, 50.16, -1.8216],
  [1012035056, 6.98, -330.17, -0.1089],
  [1575637336, -171.57, -528.49, 1.2264],
  [1012035057, -119.59, -601.44, 1.4832],
  [1576259905, -445.88, -607.89, -0.1945],
  [647195839, 217, -389.75, -0.0185],
  [647274251, -694.91, 43.75, 1.3501],
  [647275888, -566.55, -155.32, -1.8262],
  [647275886, -687.3, 248.33, -1.9414],
  [1295262589, -694.77, -344.87, 2.8764],
  [1295262590, -601.42, -404.08, 0.7681],
  [647275896, -89.87, -955.13, 2.3729],
  [1173742289, 170.9, -878, -1.5518],
  [647274249, -829.12, 87.53, -3.0202],
  [1576259908, -749.74, 203.09, 0.0822],
  [651691428, -518.93, 594.46, 1.1692],
  [651691429, -450.68, 615.39, 1.0922],
  [651691430, -374.46, 639.75, 1.1567],
  [651691431, -355.15, 646.92, -1.8841],
  [651691432, -574.57, 630.09, 2.8204],
  [651691433, -511.46, 650.02, 2.8826],
  [651691434, -424.42, 678.48, 2.8745],
  [651691435, -328.45, 716.65, 1.1911],
  [651691436, -603.58, 679.83, 2.7968],
  [651691437, -538.43, 703.9, 2.7753],
  [651691438, -447.28, 741.81, 1.5265],
  [651691439, -369.22, 769.71, 1.3918],
  [651691440, -303.8, 768.25, 1.1242],
  [651691441, -534.76, 771.42, 2.9828],
  [651691442, -444.95, 780.85, 3.0397],
  [651691443, -337.02, 837.11, 1.4671],
  [651691444, -638.75, 810.6, 1.8145],
  [651691445, -598.84, 843.73, 2.0291],
  [651691446, -611.22, 898.12, 2.0798],
  [651691447, -557.89, 962.73, 1.8048],
  [651691448, -480.8, 971.05, 2.0489],
  [651691449, -471.4, 877.33, 2.1456],
  [651691450, -421.2, 968.34, 0.4336],
];

export function plaqueLayout() {
  const byWay = new Map(neighbourhoods.map((item) => [Number(item.osm), item]));
  let named = 0,
    numbered = 0;
  return mounts.map(([way, x, z, yaw]) => {
    const landmark = byWay.get(way)!;
    const { place, category } = landmark;
    const number = category === "楼栋";
    const distance = Math.hypot(place.x - x, place.z - z);
    const length = place.name.length;
    const w = number ? 2.78 : Math.min(7.6, 4.1 + length * 0.35, distance * 0.53);
    const h = number ? 1.64 : Math.max(1.54, w * 0.252);
    const y = number ? 4.55 : 4.15;
    // Four columns for long names. The lower rows fit eight number plates.
    const cell = number ? 256 : 512;
    const index = number ? numbered++ : named++;
    const cols = 2048 / cell;
    const sx = (index % cols) * cell + 5;
    const sy = (number ? 896 : 0) + Math.floor(index / cols) * 128 + 5;
    const sw = Math.round((118 * w) / h);
    return { way, x, y, z, yaw, w, h, name: place.name, category, sx, sy, sw };
  });
}

type Plaque = ReturnType<typeof plaqueLayout>[number];
function draw(p: CanvasRenderingContext2D, sign: Plaque) {
  const { sx, sy, sw, category, name } = sign;
  const school = category === "学校",
    number = category === "楼栋";
  const base = number ? "#234f70" : school ? "#923a2c" : "#165149";
  const line = number ? "#e8f5fa" : "#efcf8f";
  p.save();
  p.translate(sx, sy);
  // Extend the enamel colour into the gutter to prevent neighbouring
  // plates from bleeding through mipmaps when viewed down the street.
  p.fillStyle = base;
  p.fillRect(-5, -5, sw + 10, 128);
  const gloss = p.createLinearGradient(0, 0, 0, 118);
  gloss.addColorStop(0, "rgba(255,255,255,.12)");
  gloss.addColorStop(0.45, "rgba(255,255,255,.015)");
  gloss.addColorStop(1, "rgba(0,0,0,.19)");
  p.fillStyle = gloss;
  p.fillRect(0, 0, sw, 118);
  p.lineWidth = 2;
  p.strokeStyle = line;
  p.strokeRect(5, 5, sw - 10, 108);
  p.fillStyle = line;
  for (const x of [12, sw - 12])
    for (const y of [12, 106]) {
      p.beginPath();
      p.arc(x, y, 2.4, 0, Math.PI * 2);
      p.fill();
    }
  p.textAlign = "center";
  p.textBaseline = "middle";
  p.fillStyle = "#fff8dd";
  p.shadowColor = "rgba(0,0,0,.38)";
  p.shadowOffsetY = 2;
  if (number) {
    const mark = name.match(/^[0-9A-J]+/)![0];
    p.font = "bold 81px sans-serif";
    p.fillText(mark, sw / 2 - 22, 62, sw - 94);
    p.fillStyle = line;
    p.font = "bold 29px sans-serif";
    const suffix = name.slice(mark.length);
    [...suffix].forEach((letter, i) =>
      p.fillText(letter, sw - 44, 61 + (i - (suffix.length - 1) / 2) * 32),
    );
  } else {
    const size = Math.min(68, Math.floor((sw - 48) / name.length));
    p.font =
      "bold " + size + "px " + (school ? "STSong, Songti SC, serif" : "PingFang SC, sans-serif");
    p.fillText(name, sw / 2, 61, sw - 40);
  }
  p.restore();
}

// Sculta backplates and one indexed decal mesh. No frame loop, remote
// imagery, per-sign materials or per-sign textures are required.
export function addNeighbourhoodSigns(root: T.Group, unit: T.BufferGeometry, low: boolean) {
  const plaques = plaqueLayout();
  const scale = low ? 0.5 : 1;
  const atlas = paint(2048 * scale, 1280 * scale, (ctx) => {
    ctx.scale(scale, scale);
    for (const sign of plaques) draw(ctx, sign);
  });
  atlas.anisotropy = low ? 1 : 4;
  root.add(...plaqueMeshes(unit, atlas, plaques));
}

export function plaqueMeshes(unit: T.BufferGeometry, atlas: T.Texture, plaques: Plaque[]) {
  const supports = new T.InstancedMesh(unit, new T.MeshLambertMaterial(), plaques.length);
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const matrix = new T.Matrix4();
  const size = new T.Vector3();
  for (const [i, { x, y, z, yaw, w, h, sx, sy, sw, category }] of plaques.entries()) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    matrix
      .makeRotationY(yaw)
      .scale(size.set(w + 0.12, h + 0.12, 0.18))
      .setPosition(x + 0.08 * s, y, z + 0.08 * c);
    supports.setMatrixAt(i, matrix);
    supports.setColorAt(i, new T.Color(category === "楼栋" ? 0xaebec4 : 0xab9566));
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const t = (u - 0.5) * w;
      pos.push(x + t * c + 0.19 * s, y + (v - 0.5) * h, z - t * s + 0.19 * c);
      uv.push((sx + u * sw) / 2048, 1 - (sy + (1 - v) * 118) / 1280);
    }
    const n = i * 4;
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const faces = new T.Mesh(geometry, new T.MeshLambertMaterial({ map: atlas }));
  supports.name = "街区导览牌托";
  faces.name = "小区、学校与楼号";
  return [supports, faces] as const;
}
