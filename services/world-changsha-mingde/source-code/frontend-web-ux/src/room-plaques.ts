import * as T from "three";
import { label } from "./materials";

// One atlas and one draw for every numbered classroom. Step back from
// cell edges so mipmaps blend into the frame instead of the next room.
export function roomPlaques(
  plates: { x: number; y: number; z: number; name: string }[],
  low: boolean,
) {
  const cols = 8,
    rows = Math.ceil(plates.length / cols);
  const w = low ? 96 : 160,
    h = low ? 48 : 80;
  const material = label(cols * w, rows * h, (ctx, width, height) => {
    ctx.fillStyle = "#254c4b";
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold " + Math.round(h * 0.6) + "px Arial, sans-serif";
    ctx.fillStyle = "#fff8dd";
    plates.forEach(({ name }, i) =>
      ctx.fillText(name, ((i % cols) + 0.5) * w, (Math.floor(i / cols) + 0.53) * h),
    );
  });
  const coords: number[] = [],
    uv: number[] = [],
    triangles: number[] = [];
  plates.forEach(({ x, y, z }, i) => {
    // The player faces south from the corridor, with east on their left.
    const u = i % cols,
      v = Math.floor(i / cols),
      a = 4 * i;
    for (const [s, t] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      coords.push(x + (0.5 - s) * 0.743, y + t * 0.33, z);
      uv.push((u + 0.03 + 0.94 * s) / cols, 1 - (v + 0.94 - 0.88 * t) / rows);
    }
    triangles.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  });
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "教室门牌";
  return mesh;
}
