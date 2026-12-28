import { CanvasTexture, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import type { Campus } from "./campus";
import { physicsDeskLayout, physicsRoom } from "./physics-seat-plan";

const { deskZ, playerX, pupilX, bookTop } = physicsDeskLayout;
const paper = "#eee4c9";

function openBook(c: Campus, x: number, y: number, cover: string) {
  c.box(x, y + 0.794, deskZ, 0.286, 0.008, 0.216, cover);
  for (const side of [-1, 1]) c.box(x + side * 0.069, y + 0.814, deskZ, 0.133, 0.028, 0.205, paper);
  c.box(x, y + 0.819, deskZ, 0.005, 0.013, 0.205, "#a8a18b");
}

function exercisePage() {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 192;
  const ink = canvas.getContext("2d");
  if (!ink) return;
  ink.fillStyle = paper;
  ink.fillRect(0, 0, 256, 192);
  ink.fillStyle = "#dfd4b9";
  ink.fillRect(127, 0, 2, 192);
  ink.fillStyle = "#223d40";
  ink.font = "bold 20px sans-serif";
  ink.fillText("物理练习", 14, 37);
  ink.fillText(physicsRoom.topic, 139, 37);
  ink.font = "15px sans-serif";
  ink.fillText(physicsRoom.formula, 14, 69);
  ink.fillText("T = 4 s", 147, 69);
  ink.fillText("t = 1 s", 147, 93);
  ink.strokeStyle = "#b8baa6";
  ink.beginPath();
  for (const y of [117, 139, 161]) {
    ink.moveTo(143, y);
    ink.lineTo(241, y);
  }
  ink.moveTo(15, 124);
  ink.lineTo(112, 124);
  ink.moveTo(18, 96);
  ink.lineTo(18, 153);
  ink.stroke();
  ink.strokeStyle = "#4a6a67";
  ink.beginPath();
  for (let i = 0; i <= 90; i++) {
    const y = 124 - 20 * Math.cos((i * 2 * Math.PI) / 90);
    if (i === 0) ink.moveTo(18, y);
    else ink.lineTo(18 + i, y);
  }
  ink.stroke();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function physicsDesk(c: Campus, y: number) {
  openBook(c, playerX, y, "#3e6b69");
  openBook(c, pupilX, y, "#826b57");
  const map = exercisePage();
  if (!map) return;
  const page = new Mesh(new PlaneGeometry(0.27, 0.205), new MeshLambertMaterial({ map }));
  const point = c.project(playerX, deskZ);
  page.name = "203 · 物理练习";
  page.position.set(point.x, c.base! + y + bookTop, point.z);
  page.rotation.set(-Math.PI / 2, c.axis, 0, "YXZ");
  c.scene.add(page);
}
