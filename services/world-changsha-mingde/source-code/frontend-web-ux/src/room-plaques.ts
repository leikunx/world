import * as T from "three";
import type { Room } from "./desk-plan";
import { label } from "./materials";
import { doorCrossbar, doorHeight, schoolDoors, wall } from "./school-plan";

export function planRoomPlaque(room: Room, name: string) {
  const x = schoolDoors(room)[0];
  // The C-206 plate in photo 19b7bcb8d9be is a small light plate on the frame.
  // The room's position within the building still follows the modeled layout.
  if (name === "C206") {
    const height = 0.056;
    return {
      x,
      y: room.y + doorHeight + (doorCrossbar.height - height) / 2,
      z: room.front - (wall + doorCrossbar.depth) / 2 - 0.002,
      width: 0.174,
      height,
      name: "C-206",
      onDoorFrame: true,
    };
  }
  return {
    x,
    y: room.y + 2.533,
    z: room.front - wall - 0.071,
    width: 0.743,
    height: 0.33,
    name,
    onDoorFrame: false,
  };
}

// One atlas and one draw for every numbered classroom. Step back from
// cell edges so mipmaps blend into the frame instead of the next room.
export function roomPlaques(plates: ReturnType<typeof planRoomPlaque>[], low: boolean) {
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
    plates.forEach(({ name, onDoorFrame }, i) => {
      const col = i % cols,
        row = Math.floor(i / cols);
      if (onDoorFrame) {
        ctx.fillStyle = "#dedbd0";
        ctx.fillRect(col * w, row * h, w, h);
      }
      ctx.fillStyle = onDoorFrame ? "#292623" : "#fff8dd";
      ctx.fillText(name, (col + 0.5) * w, (row + 0.53) * h);
    });
  });
  const coords: number[] = [],
    uv: number[] = [],
    triangles: number[] = [];
  plates.forEach(({ x, y, z, width, height }, i) => {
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
      coords.push(x + (0.5 - s) * width, y + t * height, z);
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
