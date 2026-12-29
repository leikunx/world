import * as T from "three";
import type { Campus } from "./campus";

// Runtime atlas. The murals and menu boards use original paths, lettering and
// palette. No photos, fragments of the reference artworks or external fonts.
export type Paint = (p: CanvasRenderingContext2D) => void;
const ink = "#173b49";
export function lettering(
  p: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  width = 470,
) {
  p.font = "800 " + size + "px system-ui, sans-serif";
  p.textAlign = "center";
  p.textBaseline = "middle";
  p.fillStyle = color;
  p.fillText(text, x, y, width);
}
function oval(
  p: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  angle = 0,
) {
  p.fillStyle = color;
  p.beginPath();
  p.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
  p.fill();
}
export function paintPaw(
  p: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  color: string,
) {
  p.save();
  p.translate(x, y);
  p.scale(s, s);
  oval(p, 0, 14, 40, 26, color);
  for (let i = 0; i < 4; i++) {
    const a = (i - 1.5) * 0.54;
    oval(p, Math.sin(a) * 58, 15 - Math.cos(a) * 57, 12, 17, color, a * 0.7);
  }
  p.restore();
}
export function kitten(
  p: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  color: string,
  turn = 0,
) {
  p.save();
  p.translate(x, y);
  p.rotate(turn);
  p.scale(s, s);
  p.fillStyle = color;
  p.beginPath();
  p.moveTo(-84, -22);
  p.lineTo(-73, -107);
  p.lineTo(-21, -63);
  p.lineTo(21, -63);
  p.lineTo(73, -107);
  p.lineTo(84, -22);
  p.closePath();
  p.fill();
  for (const d of [-1, 1]) {
    p.fillStyle = "#df8c86";
    p.beginPath();
    p.moveTo(d * 66, -82);
    p.lineTo(d * 70, -47);
    p.lineTo(d * 42, -60);
    p.closePath();
    p.fill();
  }
  oval(p, 0, -5, 90, 72, color);
  for (const i of [-1, 0, 1]) oval(p, i * 22, -54, 7, 14, "#bf7137", i * 0.1);
  for (const d of [-1, 1]) {
    oval(p, d * 32, -9, 7, 10, ink);
    oval(p, d * 32 - 2, -12, 2.3, 2.8, "white");
    oval(p, d * 48, 11, 13, 5, "#f1a18c");
    p.strokeStyle = ink;
    p.lineWidth = 2.6;
    p.lineCap = "round";
    p.beginPath();
    p.arc(d * 9, 14, 9, 0, Math.PI);
    p.stroke();
    for (const n of [-1, 1]) {
      p.beginPath();
      p.moveTo(d * 70, n * 5 + 2);
      p.lineTo(d * 101, n * 12 - 1);
      p.stroke();
    }
  }
  oval(p, 0, 6, 6, 4, "#9b4c4a");
  p.restore();
}
export function mural(index: number): Paint {
  return (p) => {
    const sky = ["#7bc0dc", "#69a7cd", "#629bc5", "#f3ae95", "#92c8bc"][index % 5]!;
    p.fillStyle = sky;
    p.fillRect(0, 0, 512, 256);
    oval(p, 422, 45, 34, 34, "#ffe398");
    for (let i = 0; i < 12; i++) {
      const h = 30 + Math.sin(index + 2.74 * i) * 16;
      p.fillStyle = i % 2 ? "#477f9e" : "#5e92ad";
      p.fillRect(i * 44, 184 - h, 45, h + 52);
      p.beginPath();
      p.moveTo(i * 44, 184 - h);
      p.lineTo(i * 44 + 23, 156 - h);
      p.lineTo(i * 44 + 44, 184 - h);
      p.fill();
      for (let a = 0; a < 2; a++)
        ((p.fillStyle = "#fbe7b2"), p.fillRect(i * 44 + 9 + 16 * a, 191 - h, 8, 10));
    }
    const face = index % 2 ? 406 : 104;
    kitten(p, face, 162, 1.08, index % 3 ? "#fff4d8" : "#f7b463", index % 2 ? -0.13 : 0.11);
    if (index === 0) {
      p.fillStyle = "#245888";
      p.fillRect(425, 10, 75, 68);
      lettering(p, "8", 462, 47, 53, "#ffffff");
      lettering(p, "顶澳仔猫街", 310, 86, 43, ink, 216);
    } else if (index === 1 || index === 8) {
      lettering(p, "轻声慢走", 150, 57, 46, "#ffffff", 239);
      lettering(p, "让猫咪安心睡个午觉", 151, 103, 25, ink, 236);
    } else {
      for (let i = 0; i < 3; i++)
        paintPaw(p, (index % 2 ? 60 : 255) + i * 78, 105 - i * 23, 0.43, "#fff8df");
    }
    for (let i = 0; i < 19; i++)
      oval(p, i * 30, 237 + Math.sin(i * 0.7 + index) * 9, 35, 22, i % 2 ? "#367c9b" : "#347494");
  };
}
export function signboard(title: string, color: string, subtitle: string): Paint {
  return (p) => {
    p.fillStyle = color;
    p.fillRect(0, 0, 512, 256);
    p.strokeStyle = "#fff0cb";
    p.lineWidth = 3;
    p.strokeRect(12, 13, 488, 230);
    lettering(p, title, 256, 112, 103, "#fff6d9", 432);
    p.fillStyle = "#ffe5a4";
    p.fillRect(55, 184, 62, 4);
    p.fillRect(395, 184, 62, 4);
    lettering(p, subtitle, 256, 187, 34, "#fff0ba", 258);
  };
}

// Each district gets a single bounded texture and indexed mesh. A flat
// double-sided plane would mirror the words on the backs of the panels.
export class StreetArt {
  private readonly image = document.createElement("canvas");
  private readonly g = this.image.getContext("2d")!;
  private readonly vertices: number[] = [];
  private readonly uv: number[] = [];
  private readonly faces: number[] = [];
  private readonly slots = new Map<string, number>();
  private readonly unit: number;
  constructor(private readonly c: Campus) {
    this.unit = c.high ? 512 : 256;
    this.image.width = this.image.height = this.unit * 4;
  }
  add(key: string, paint: Paint, x: number, y: number, z: number, w: number, h: number, angle = 0) {
    let slot = this.slots.get(key);
    if (slot === undefined) {
      slot = this.slots.size;
      if (slot >= 32) throw Error("Street art sheet is full");
      this.slots.set(key, slot);
      const g = this.g;
      g.save();
      g.translate((slot % 4) * this.unit, (Math.floor(slot / 4) * this.unit) / 2);
      g.scale(this.unit / 512, this.unit / 512);
      g.beginPath();
      g.rect(0, 0, 512, 256);
      g.clip();
      paint(g);
      g.restore();
    }
    const n = this.vertices.length / 3;
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const) {
      const u = (i - 0.5) * w;
      const a = this.c.project(x + u * Math.cos(angle), z - u * Math.sin(angle));
      this.vertices.push(a.x, this.c.base! + y + (j - 0.5) * h, a.z);
      this.uv.push(
        ((slot % 4) + (0.006 + 0.988 * i)) / 4,
        1 - (Math.floor(slot / 4) + 0.99 - j * 0.98) / 8,
      );
    }
    this.faces.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  finish() {
    const map = new T.CanvasTexture(this.image);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = this.c.high ? 4 : 2;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(this.vertices, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.faces);
    geo.computeVertexNormals();
    const mesh = new T.Mesh(
      geo,
      new T.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0x8e8272 }),
    );
    mesh.receiveShadow = true;
    mesh.name = "街角手绘与菜单";
    this.c.scene.add(mesh);
  }
}
