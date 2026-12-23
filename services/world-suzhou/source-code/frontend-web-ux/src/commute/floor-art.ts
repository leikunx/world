import * as T from "three";
import { Batch, frame, tone } from "../mesh";
import { Display, Glass, Wood, Flags } from "../finishes";
import { furnishings } from "./furniture";
import { commons } from "./common-area";
import { diningHall } from "./dining-hall";
import { signage } from "./signage";
import { lobby, type Office } from "./offices";
import type { Level } from "./levels";
import type { Sign } from "../region/landmark";
import { dispose } from "../region/blocks";

const iron = 0x293d45,
  cream = 0xeee8d9,
  steel = 0x99aab0;
export function furniturePlan(b: Batch, l: Level) {
  const oak = l.office === "ms-26" ? 0xb97e52 : l.office === "ms-25" ? 0xd3ab7c : 0xb38354;
  const { accent, height, variant, floor, office } = l;
  const box = b.box.bind(b);
  const signs: Sign[] = [];
  const { fern, deskSet, light } = furnishings(b, frame(b, 0, 0, 0), accent, oak);
  const basement = floor < 0;
  const dining = l.bay === "dining";
  // Window openings overlook the actual surrounding city. The street shell
  // is hidden only for this office while a non-entrance storey is occupied.
  b.surface = Flags;
  box(0, 0.013, -7.79, 17.52, 0.182, 19.23, 0xd9d7c9);
  b.surface = 0;
  box(0, 3.943, -7.79, 17.53, 0.216, 19.23, cream);
  for (let j = 0; j < 8; j++) {
    const u = -7.595 + j * 2.17;
    for (let i = 0; i < 7; i++) {
      const base = office === "zhongmeng" ? 0x44566c : office === "ms-25" ? 0x535b5e : 0x625b59;
      box(
        u,
        0.111,
        (dining ? -10.21 : -16.413) + i * 1.846,
        2.169,
        0.014,
        1.845,
        (j + i + variant) % 3 ? base : tone(base, 1.27),
      );
    }
    box(u, 3.812, -7.769, 0.019, 0.048, 19.147, steel);
    for (let i = 0; i < 4; i++) light(u, 3.657, -14.793 + i * 4.16, 0.087, 2.81);
  }
  // Layered, suspended timber battens above the tea and feature bays.
  for (let j = 0; j < 22; j++) {
    b.surface = Wood;
    box(-8.18 + j * 0.779, 3.673, dining ? -14.28 : -1.447, 0.102, 0.195, 6.311, oak);
    b.surface = 0;
  }
  box(0, 3.772, -7.688, 17.421, 0.131, 0.218, accent);
  for (const s of [-1, 1]) {
    const x = s * 8.691;
    if (basement) box(x, 1.985, -7.79, 0.169, 3.78, 19.23, 0xc1c9ca);
    box(x, 0.431, -7.79, 0.231, 0.659, 19.23, 0xd9d7c9);
    box(x, 3.541, -7.79, 0.232, 0.615, 19.23, 0xd9d7c9);
    box(x, 0.756, -7.79, 0.402, 0.074, 19.23, oak);
    for (let i = 0; i <= 10; i++) {
      const v = -17.239 + i * 1.891;
      box(x, 1.931, v, 0.201, 3.79, 0.111, iron);
      if (basement && i < 10) {
        b.surface = Display;
        box(x - s * 0.101, 2.052, v + 0.921, 0.067, 2.018, 1.558, i % 3 ? 0xa1bec6 : accent);
        b.surface = 0;
      }
    }
    for (const h of [1.082, 2.91]) box(x, h, -7.79, 0.116, 0.05, 19.23, steel);
    for (const v of [1.66, -17.23]) box(x, 1.93, v, 0.405, 3.776, 0.423, steel);
  }
  box(0, 0.696, 1.692, 17.331, 1.18, 0.264, 0xdcd8c9);
  box(0, 1.304, 1.691, 17.218, 0.084, 0.374, oak);
  if (basement) box(0, 2.21, 1.742, 17.239, 3.215, 0.14, 0x967659);
  for (let i = -4; i <= 4; i++) box(i * 1.861, 2.55, 1.711, 0.101, 2.59, 0.137, iron);
  box(0, 3.512, 1.726, 17.35, 0.715, 0.218, cream);
  fern(-7.57, -6.58, 0.105, 0.378);
  fern(7.66, -8.28, 0.125, 0.323);
  // A low rail maintains the view towards each building’s recognisable void.
  const sill = dining ? 0.55 : 1.096;
  box(0, sill / 2 + 0.031, -17.25, 17.45, sill - 0.125, 0.189, accent);
  box(0, sill, -17.25, 17.43, 0.077, 0.228, steel);
  box(0, 3.412, -17.24, 17.44, 0.81, 0.293, iron);
  signs.push({
    at: [0, 3.394, -17.08],
    angle: 0,
    w: 3.629,
    h: 0.568,
    title: dining ? "下沉庭院" : l.label + "  ·  " + l.name,
    color: "#1e424b",
  });
  for (let j = -4; j <= 4; j++)
    box(j * 2.09, (sill + 3.024) / 2, -17.252, 0.094, 3.024 - sill, 0.137, steel);
  if (dining) {
    diningHall(b, l, signs, oak);
  } else if (basement) {
    box(0, 1.952, -18.382, 17.52, 4.18, 0.259, 0x9baba9);
    for (let i = -5; i <= 5; i++) {
      box(i * 1.55, 2.076, -18.176, 1.355, 1.677, 0.183, i % 3 ? 0xe6e3d3 : accent);
      for (let j = 0; j < 7; j++)
        box(i * 1.55, 1.436 + j * 0.181, -18.075, 1.153, 0.041, 0.054, iron);
    }
  } else if (office === "ms-25") {
    // The far balustrades show the ochre-to-blue atrium gradient. These are
    // architectural context only, independent of the active floor fit-out.
    const colors = [
      0xd68918, 0xe1a127, 0xe0cb26, 0xb4c82b, 0x83b72c, 0x28a86a, 0x0faba2, 0x019ec1, 0x148bcc,
    ];
    box(0, 18.51 - height, -26.941, 23.14, 37.46, 0.31, cream);
    for (let i = 0; i < colors.length; i++) {
      const y = i * 4.04 - height;
      box(0, y, -25.294, 21.48, 0.486, 3.23, cream);
      b.surface = Display;
      box(0, y + 0.534, -23.687, 21.42, 1.515, 0.206, colors[i]!);
      b.surface = 0;
      box(0, y + 1.33, -23.687, 21.45, 0.055, 0.147, steel);
      for (let j = -5; j <= 5; j++) box(j * 1.866, y + 1.883, -26.423, 0.148, 3.801, 0.163, steel);
      light(0, y - 0.309, -24.136, 12.821, 0.135);
      if (i === 8) break;
      const side = i % 2 ? 1 : -1;
      for (let j = 0; j < 24; j++)
        box(
          side * (-3.71 + j * 0.322),
          y + 0.185 + j * 0.168,
          -21.93,
          0.324,
          0.173,
          1.791,
          0x687480,
        );
      b.beam(
        [-side * 3.932, y + 0.859, -21.007],
        [side * 3.931, y + 4.936, -21.007],
        0.077,
        0.064,
        steel,
      );
      for (let j = 0; j <= 8; j++)
        box(side * (-3.826 + j * 0.964), y + 0.49 + j * 0.5, -21.008, 0.051, 0.864, 0.069, iron);
    }
  } else if (office === "ms-26") {
    const panes = [0xcb5238, 0x74a444, 0x278dbe, 0xe4b332];
    for (let j = -4; j <= 4; j++) {
      b.surface = Wood;
      for (let k = 0; k < 4; k++)
        box(j * 2.074 + 0.121 * k - 0.187, 1.912, -17.775, 0.043, 3.846, 0.231, oak);
      b.surface = 0;
      if (j < 4) {
        box(j * 2.074 + 1.031, 1.21, -18.259, 1.562, 1.278, 0.693, panes[(j + variant + 4) % 4]!);
        fern(j * 2.074 + 1.068, -18.252, 1.853, 0.282);
      }
    }
  } else {
    const shift = variant % 2 ? -1 : 1;
    box(0, -0.265, -20.131, 18.47, 0.465, 5.724, 0xbf7533);
    for (let j = -3; j <= 3; j++) fern(j * 2.225, -21.592, 0.021, 0.451);
    box(shift * 6.4, 3.987, -21.413, 6.28, 0.327, 7.88, 0xd68337);
    b.surface = Glass;
    box(shift * 6.4, 6.621, -21.413, 6.28, 4.93, 7.88, 0x608096);
    b.surface = 0;
    box(shift * 4.056, 1.896, -19.03, 0.243, 3.982, 0.271, iron);
  }
  if (!dining) commons(b, l, signs, oak);
  for (const s of l.stations) {
    deskSet(s);
    signs.push({
      at: [s.u + 0.706, 1.482, s.v - 0.133],
      angle: 0,
      w: 0.281,
      h: 0.119,
      title: s.id,
      color: "#1e5160",
    });
    box(s.u, 0.122, s.v + 1.04, 1.658, 0.012, 2.456, tone(accent, 0.49));
  }
  return signs;
}
export function fitOut(scene: T.Scene, o: Office, level: Level, material: T.Material) {
  const b = new Batch(),
    signs = furniturePlan(b, level);
  const room = b.finish(o.name + " · " + level.label + " " + level.name, material);
  const [x, z] = lobby(o);
  room.position.set(x, level.height, z);
  room.rotation.y = -o.angle;
  room.add(signage(signs));
  scene.add(room);
  return {
    room,
    dispose() {
      dispose(room);
    },
  };
}
