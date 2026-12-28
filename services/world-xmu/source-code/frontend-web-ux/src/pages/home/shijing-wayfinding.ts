import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
} from "three";
import type { Campus } from "./campus";
import { porchLevel } from "./porch-plan";
import { shijingHomeFronts } from "./shijing-homes";

const panelWidth = 1.84;
const panelHeight = 0.23;
const depth = 2.137;
const height = 3.36;
const cellWidth = 256;
const cellHeight = 32;
const columns = 3;
const background = "#424946";
const provenance = "#dedcca";
const ink = "#faf0d7";

// Campus-map names share one texture and draw call. The marker sits on
// the game's existing porch fascia and does not reproduce a surveyed plaque.
export function buildShijingWayfinding(c: Campus) {
  if (c.scene.userData.localSurvey || typeof document === "undefined") return;
  const homes = shijingHomeFronts();
  const rows = Math.ceil(homes.length / columns);
  const canvas = document.createElement("canvas");
  canvas.width = cellWidth * columns;
  canvas.height = cellHeight * rows;
  const brush = canvas.getContext("2d")!;
  brush.textAlign = "center";
  brush.textBaseline = "middle";
  brush.fillStyle = background;
  brush.fillRect(0, 0, canvas.width, canvas.height);

  const position: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (const [index, { name, face, door }] of homes.entries()) {
    const col = index % columns;
    const row = Math.floor(index / columns);
    const left = col * cellWidth;
    const top = row * cellHeight;
    brush.fillStyle = provenance;
    brush.fillRect(left + 3, top + 3, 52, cellHeight - 6);
    brush.fillStyle = background;
    brush.font = '600 17px "PingFang SC", "Microsoft YaHei", sans-serif';
    brush.fillText("校图", left + 29, top + 17, 46);
    brush.fillStyle = ink;
    brush.font = '650 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    brush.fillText(name, left + 153, top + 17, 181);

    c.place(face.x, face.z, face.yaw);
    c.base = porchLevel({ ...face, door });
    c.box(door, height, depth - 0.016, panelWidth + 0.04, panelHeight + 0.016, 0.028, background);
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ] as const) {
      const point = c.project(door + (x - 0.5) * panelWidth, depth);
      position.push(point.x, c.base + height + (y - 0.5) * panelHeight, point.z);
      uv.push((col + x) / columns, 1 - (row + 1 - y) / rows);
    }
    const first = index * 4;
    indices.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const markers = new Mesh(geometry, new MeshBasicMaterial({ map }));
  markers.name = "住宅外 · 校图导览";
  c.scene.add(markers);
}
