import { CylinderGeometry } from "three";
import { Campus, disk, ridge, roof, round } from "./campus";
import { canopy } from "./plants";
import { collegeFrames } from "./college-scenes";
import {
  pave,
  entrancePlinth,
  plinth,
  placeCollege,
  inscription,
  doors,
  gable,
  shutter,
  steps,
  stone,
  trim,
} from "./college-kit";
import { arcade, hipRoof, windowBay } from "./living-kit";

const brick = "#ad614a",
  gold = "#b8792f",
  wall = "#e4dccd",
  steel = "#485259";
function nangying(c: Campus) {
  placeCollege(c, collegeFrames.nangying);
  c.rooftop = true;
  c.box(0, 6.11, 0.57, 49.91, 12.22, 1.35, stone);
  c.box(0, 12.13, 0.57, 50.07, 0.31, 1.87, trim);
  hipRoof(c, 0, 12.39, -8.8, 51.38, 21.74, 3.74, gold);
  c.box(0, 6.33, 1.95, 8.84, 12.66, 1.39, wall);
  gable(c, 0, 12.45, 2.68, 8.76, 2.69, wall);
  c.rooftop = false;
  c.solid(0, 0.67, 49.88, 1.41, 12.3);
  c.solid(0, 1.83, 8.83, 1.59, 12.6);
  for (const s of [-1, 1]) {
    c.rooftop = true;
    c.box(s * 21.67, 6.37, 0.99, 6.24, 12.74, 2.21, wall);
    gable(c, s * 21.67, 12.54, 2.13, 6.72, 2.87, wall);
    c.rooftop = false;
    for (let j = 0; j < 3; j++) {
      const y = 2.19 + j * 3.9;
      for (let k = 0; k < 4; k++) {
        const x = s * (6.21 + k * 3.42);
        windowBay(c, x, y, 1.34, 1.67, 2.26, "#745744");
        c.box(x, y + 1.19, 1.49, 2.12, 0.135, 0.28, brick);
        c.box(x, y - 1.22, 1.56, 2.25, 0.19, 0.46, trim);
      }
      for (const d of [-1, 1]) shutter(c, s * 21.67 + d * 1.48, y, 2.169, 1.66, 2.31, j === 2);
    }
    c.support(s * 4.19, 6.15, 2.65, 0.43, 12.31, 0.48, trim);
    c.support(s * 2.31, 2.11, 2.75, 0.43, 4.22, 0.76, stone);
  }
  for (let j = 0; j < 2; j++)
    for (let k = -1; k <= 1; k++) windowBay(c, k * 2.51, 6.52 + j * 3.78, 2.73, 1.34, 2.38, steel);
  doors(c, 0, 0.45, 2.81, 3.71, 3.17, true);
  c.box(0, 4.14, 2.87, 5.71, 0.87, 0.59, trim);
  c.sign("囊 萤 楼", 0, 4.16, 3.18, 3.71, 0.77, "transparent", "#5b3d2c");
  steps(c, 0, 3.11, 5.73, 3);
}

function yixuan(c: Campus) {
  placeCollege(c, collegeFrames.yixuan);
  c.rooftop = true;
  c.box(0, 6.51, 0.43, 61.18, 13.02, 1.06, wall);
  hipRoof(c, 0, 13.44, -4.28, 47.4, 13.58, 2.73, gold);
  c.rooftop = false;
  c.solid(0, 0.59, 61.22, 1.16, 13);
  for (let j = 0; j < 3; j++) {
    const y = 2.43 + j * 4.03;
    c.box(0, y, 1.13, 40.53, 2.61, 0.29, "#4a797a");
    c.box(0, y + 0.56, 1.32, 40.64, 0.119, 0.123, trim);
    for (let k = -9; k <= 9; k++) c.box(k * 2.11, y, 1.32, k % 3 ? 0.124 : 0.32, 2.66, 0.164, trim);
    c.box(0, y - 1.41, 1.32, 41.01, 0.237, 0.88, trim);
  }
  for (const s of [-1, 1]) {
    const x = s * 25.14;
    c.rooftop = true;
    c.box(x, 6.87, 1.4, 10.65, 13.75, 3.53, stone);
    c.add(roof, x, 15.44, -3.06, 5.82, 3.52, 7.22, gold);
    gable(c, x, 13.58, 3.54, 11.43, 3.29, stone);
    c.rooftop = false;
    c.solid(x, 1.63, 10.73, 3.29, 14);
    for (let k = -1; k <= 1; k++)
      for (let j = 0; j < 3; j++) {
        const y = 1.01 + j * 4.22;
        arcade(c, x + k * 3.15, y, 3.81, 2.38, 3.22, stone, true, 0.82);
        c.box(x + k * 3.15, y - 0.12, 3.6, 2.59, 0.182, 0.49, trim);
      }
    c.support(s * 20.14, 6.66, 3.27, 0.5, 13.32, 0.47, trim);
  }
  c.support(0, 2.23, 2, 9.92, 4.45, 1.7, wall);
  c.solid(0, 1.98, 9.93, 1.77, 4.45);
  for (const s of [-1, 1]) doors(c, s * 1.97, 0.6, 2.96, 3.43, 2.93);
  c.rooftop = true;
  c.box(0, 4.19, 2.91, 11.41, 0.86, 2.48, wall);
  c.rooftop = false;
  c.sign("亦 玄 馆", 0, 4.22, 4.17, 3.46, 0.82, "transparent", "#5f4835");
  steps(c, 0, 3.24, 10.29, 4);
  // The 2002 dedication is inset in a low rock behind the hedge.
  c.add(ridge, -9.34, 0.94, 6.67, 3.78, 1.03, 1.31, "#89624b", 0, 0.051);
  c.solid(-9.34, 6.67, 6.96, 2.36, 1.93);
  c.box(-9.17, 0.946, 7.883, 3.26, 1.16, 0.24, "#777268", 0, 0, -0.14);
  c.sign("亦 玄 馆 志", -9.22, 1.247, 8.087, 1.56, 0.312, "transparent", "#f0dab3");
  if (c.high)
    for (let i = 0; i < 12; i++)
      c.box(-10.39 + 0.222 * i, 0.828, 8.019, 0.056, 0.39 - 0.056 * (i % 3), 0.041, "#d9c7a9");
  for (let i = 0; i < 11; i++) {
    const x = -14.2 + i * 0.91;
    c.add(canopy, x, 0.71, 5.19, 2.14, 1.72, 1, i % 2 ? "#647e35" : "#798942", 0.443 * i);
    if (i < 3 || i > 8) c.add(canopy, x, 0.52, 7.42, 1.96, 1.39, 1, "#8f9e44", 0.716 * i);
  }
}

// Separate brick bands keep the two arches visible from an oblique angle.
function archBand(c: Campus, x: number, y: number, z: number, r: number, h: number) {
  const span = 22;
  for (const s of [-1, 1]) c.box(x + s * r, y + h / 2, z, 0.27, h, 0.34, brick);
  for (let k = 0; k < span; k++) {
    const a = ((k + 0.5) * Math.PI) / span;
    c.box(
      x + r * Math.cos(a),
      y + h + r * Math.sin(a),
      z,
      0.28,
      2 * r * Math.tan(Math.PI / (2 * span)) + 0.016,
      0.34,
      brick,
      0,
      a,
    );
  }
}
function lion(c: Campus, x: number, z: number) {
  const shade = "#878982",
    lit = "#b2b3a9";
  c.box(x, 0.54, z, 1.36, 1.08, 1.47, shade);
  c.box(x, 1.13, z, 1.57, 0.18, 1.71, lit);
  c.box(x, 1.35, z, 1.36, 0.25, 1.5, shade);
  c.add(ridge, x, 2.05, z - 0.21, 0.47, 0.71, 0.52, shade);
  c.add(ridge, x, 2.59, z + 0.04, 0.51, 0.57, 0.51, lit);
  c.add(ridge, x, 2.58, z + 0.42, 0.38, 0.212, 0.249, shade);
  c.add(round, x, 2.66, z + 0.63, 0.131, 0.104, 0.082, "#656854");
  for (const s of [-1, 1]) {
    c.add(ridge, x + s * 0.31, 1.93, z + 0.23, 0.136, 0.432, 0.169, lit);
    c.add(ridge, x + s * 0.31, 1.59, z + 0.38, 0.173, 0.119, 0.258, shade);
    c.add(ridge, x + s * 0.21, 2.74, z + 0.48, 0.069, 0.043, 0.056, "#585e51");
  }
  for (let i = 0; i < 11; i++) {
    const a = (i * Math.PI * 2) / 11;
    c.add(
      round,
      x + 0.471 * Math.sin(a),
      2.62 + 0.503 * Math.cos(a),
      z + 0.23,
      0.163,
      0.153,
      0.161,
      i % 2 ? shade : lit,
    );
  }
  c.solid(x, z, 1.52, 1.61, 3.16);
}
function chemistry(c: Campus) {
  placeCollege(c, collegeFrames.chemistry);
  const concrete = "#e7e3da";
  const masonry = "#a26054";
  const landingHeight = 0.9;
  const doorZ = 2.55;
  const outerArch = { radius: 2.45, z: 3.42 };
  const innerArch = { radius: 1.57, z: 3.66 };
  const archJamb = 4.32;
  const roofHeight = 23.94;

  c.rooftop = true;
  c.box(0, roofHeight / 2, 0.71, 21.3, roofHeight, 1.87, concrete);
  c.box(0, (9.2 + roofHeight) / 2, 1.97, 21.3, roofHeight - 9.2, 1.73, concrete);
  c.box(0, roofHeight, 1.52, 21.42, 0.31, 2.87, concrete);
  for (const s of [-1, 1]) c.box(s * 9.96, 12.33, 2.62, 1.38, 24.66, 1.23, concrete);
  c.rooftop = false;
  c.solid(0, 0.71, 21.3, 1.87, roofHeight);

  for (let row = 0; row < 5; row++) {
    const y = 9.92 + row * 3.05;
    c.box(0, y - 1.02, 2.89, 20.22, 0.38, 0.42, concrete);
    const windowWidth = row === 4 ? 4.71 : 2.65;
    for (const x of [-6.84, 0, 6.84]) windowBay(c, x, y, 2.9, windowWidth, 1.73, concrete);
    for (const s of [-1, 1]) {
      if (row === 4) {
        c.box(s * 3.42, y + 0.27, 3.01, 1.07, 3.04, 0.41, concrete);
      } else {
        c.box(s * 3.42, y + 0.37, 2.89, 3.41, 2.38, 0.22, masonry);
        c.box(s * 1.64, y + 0.37, 3.01, 0.21, 2.68, 0.28, concrete);
        c.box(s * 5.21, y + 0.37, 3.01, 0.21, 2.68, 0.28, concrete);
      }
    }
  }

  // The stepped entrance opens between the side walls and ends at the glass.
  c.box(0, 6.655, 1.94, 4.9, 5.09, 2.56, concrete);
  c.box(0, 2.55, 2.42, 4.9, 3.3, 0.25, "#814d40");
  c.box(0, 3.63, 2.59, 4.56, 0.72, 0.13, steel);
  c.box(0, 4.06, 2.89, 4.9, 0.14, 0.84, trim);
  c.solid(0, doorZ, 4.9, 0.5, 4.1);
  c.box(0, 4.46, 3.28, 4.64, 0.77, 0.21, "#d8d9d4");
  c.sign("厦门大学化学化工学院", 0, 4.57, 3.4, 3.62, 0.41, "transparent", "#a57435");
  c.sign(
    "COLLEGE OF CHEMISTRY AND CHEMICAL ENGINEERING",
    0,
    4.27,
    3.4,
    3.9,
    0.19,
    "transparent",
    "#6e5034",
  );
  c.sign("卢 嘉 锡 楼", 0, 8.38, 3.24, 3.7, 0.62, "transparent", "#a57435");
  for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) c.box(x, 3.98, 3.01, 0.11, 0.04, 0.11, "#f7ead1");
  for (const s of [-1, 1]) {
    c.box(s * 6.55, 4.6, 1.94, 8.2, 9.2, 2.56, concrete);
    c.solid(s * 6.55, 1.94, 8.2, 2.56, 9.2, true);
    c.box(s * 3.01, 2.63, 3.27, 0.25, 1.94, 0.11, "#b5bec0");
    c.box(s * 4.34, 1.43, 3.25, 2.16, 1.5, 0.07, masonry);
    c.box(s * 8.49, 6.16, 3.25, 2.07, 2.94, 0.07, masonry);
    windowBay(c, s * 6.35, 2.84, 3.27, 1.76, 1.41, concrete);
    windowBay(c, s * 6.35, 6.34, 3.27, 1.76, 1.91, concrete);
    doors(c, s * 1.05, landingHeight, doorZ, 2.1, 2.37);
    for (const { radius, z } of [outerArch, innerArch])
      c.solid(s * radius, z, 0.27, 0.34, landingHeight + archJamb, true);
    lion(c, s * 9.36, 5.62);
  }
  archBand(c, 0, landingHeight, outerArch.z, outerArch.radius, archJamb);
  archBand(c, 0, landingHeight, innerArch.z, innerArch.radius, archJamb);
  entrancePlinth(c, 0, 4.14, 18.78, 3.18, landingHeight, "#baad9e");
  steps(c, 0, 5.69, 18.43, 6);
  pave(c, 0, 12.7, 21.3, 12.59, "#c7bbab", true);
}

const keystone = new CylinderGeometry(1, 0.62, 1, 4).rotateY(Math.PI / 4);

function materials(c: Campus) {
  placeCollege(c, collegeFrames.shengnuo);
  c.support(0, 5.87, 0.64, 14.82, 11.73, 1.39, wall);
  c.solid(0, 0.67, 14.8, 1.43, 11.73);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) windowBay(c, s * 3.31, 6.84 + j * 3.42, 1.41, 5.42, 2.41, steel);
    doors(c, s * 1.32, 0.6, 1.53, 2.35, 2.92);
    c.support(s * 3.97, 2.39, 1.78, 1.78, 4.78, 0.99, stone);
    c.support(s * 4.67, 1.83, 2.42, 0.71, 3.66, 2.15, wall);
    c.solid(s * 4.67, 2.49, 0.71, 2.18, 4.76);
  }
  c.rooftop = true;
  arcade(c, 0, 0.61, 3.61, 9.42, 3.78, wall, false, 0.197);
  c.box(0, 4.67, 2.44, 10.48, 0.87, 2.98, wall);
  c.box(0, 5.04, 2.69, 12.28, 0.23, 3.15, trim);
  c.rooftop = false;
  c.add(keystone, 0, 4.46, 3.96, 0.38, 0.59, 0.21, trim);
  for (const side of [-1, 1]) {
    const u = side * 5.47;
    c.support(u, 2.56, 2.71, 1.51, 4.72, 2.38, wall);
    plinth(c, u, 2.82, 1.64, 2.5, 0.99, "#b9ac9a");
    c.solid(u, 2.74, 1.51, 2.38, 4.9);
    c.box(u, 1.04, 2.82, 1.82, 0.18, 2.6, trim);
    if (side === 1) {
      c.box(u, 2.96, 3.96, 0.79, 2.87, 0.09, "#736e5f");
      c.add(disk, u, 4.04, 4.02, 0.22, 0.051, 0.22, "#264e69", 0, 0, Math.PI / 2);
      c.add(disk, u + 0.04, 4.08, 4.05, 0.12, 0.052, 0.12, "#c28a44", 0, 0, Math.PI / 2);
      inscription(c, "材料学院", u, 2.71, 4.016, 0.48, "#241f1c");
    } else
      for (const shift of [-0.2, 0.2]) c.box(u + shift, 2.83, 3.93, 0.086, 2.76, 0.093, "#b2a99a");
  }
  for (let i = -3; i <= 3; i++) c.box(i * 2.05, 8.31, 1.86, 0.29, 6.55, 0.59, trim);
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < 4; j++)
      c.box(0, 5.88 + 3.36 * k + 0.208 * j, 1.81, 12.38, 0.115, 0.229, "#8e4939");
  entrancePlinth(c, 0, 2.66, 9.85, 2.47, 0.62, "#baad9c");
  steps(c, 0, 3.85, 9.73, 4);
  pave(c, 0, 7.81, 13.67, 7.44, "#bcb6af", true);
}
function taiwan(c: Campus) {
  placeCollege(c, collegeFrames.taiwan);
  c.rooftop = true;
  c.box(0, 6.22, 0.56, 8.75, 12.44, 1.59, wall);
  c.box(0, 4.47, 1.76, 9.43, 0.56, 3.77, trim);
  c.rooftop = false;
  c.solid(0, 0.66, 8.76, 1.43, 12.41);
  for (let j = 0; j < 2; j++)
    for (const s of [-1, 1]) windowBay(c, s * 1.71, 6.38 + 3.78 * j, 1.44, 2.69, 2.11, steel);
  for (const s of [-1, 1]) {
    c.support(s * 4.03, 2.12, 3.16, 0.51, 4.23, 0.61, brick);
    c.solid(s * 4.03, 3.16, 0.51, 0.61, 4.21);
    c.support(s * 4.03, 0.8, 3.16, 0.75, 1.6, 0.76, stone);
  }
  doors(c, 0, 0.45, 1.42, 3.62, 3.19, true);
  c.box(0, 3.91, 1.64, 5.43, 0.64, 0.27, "#69402b");
  c.sign("厦门大学台湾研究院", 0, 3.94, 1.79, 4.92, 0.57, "transparent", "#f7e5ba");
  steps(c, 0, 1.68, 5.34, 3);
}

export function westColleges(c: Campus) {
  nangying(c);
  yixuan(c);
  chemistry(c);
  materials(c);
  taiwan(c);
}
