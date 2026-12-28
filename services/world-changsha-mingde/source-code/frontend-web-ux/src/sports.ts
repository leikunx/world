import { gymRoof } from "./gym-roof";
import { apron } from "./apron-model";
import { trackFrontage } from "./track-frontage";
import { beforeStand, earlyBend, laterBend, originalPlan, revisedGround } from "./edition";
import { northWingEnd } from "./stand-shape";
import { standRoofTrusses } from "./stand-canopy";
import { stageRoof } from "./stand-plan";
import { exercise } from "./exercise";
import { gymRoom } from "./gym-room";
import { standDeck } from "./hall-stand";
import { rostrum } from "./hall-plan";
import { terraces } from "./terraces";
import { deckTop, drop } from "./field-plan";
import { gymSouth } from "./gym-south";
import { gymEntry } from "./gym-entry";
import { track } from "./fixtures";
import { basketballCourts as courts } from "./basketball-court";
import { facade, pi, type Builder, type Facade } from "./kit";
import { paint, inscription, decal } from "./materials";
import { seeded } from "./site";

const white = 0xf5f2e9,
  metal = 0xb6bbc1,
  roof = 0x6481a8;
// Coordinates relative to the centre of the pitch. One pixel grid for all lane lines.
function stadiumSurface(low: boolean) {
  const scale = low ? 8 : 16;
  return decal(
    paint(92 * scale, 174 * scale, (p, w, h) => {
      p.translate(w / 2, h / 2);
      p.scale(scale, scale);
      p.fillStyle = originalPlan ? "#c65e44" : "#c54240";
      p.fillRect(-46, -87, 92, 174);
      function outline(r: number) {
        p.beginPath();
        p.arc(0, 41, r, 0, pi);
        p.arc(0, -41, r, pi, 2 * pi);
        p.closePath();
      }
      p.strokeStyle = "#f9d6b6";
      for (let j = 0; j <= 8; j++) {
        const r = 35.65 + j * 1.22;
        outline(r);
        if (!j) {
          p.fillStyle = originalPlan ? "#58947d" : "#b13735";
          p.fill();
        }
        p.lineWidth = j === 0 ? 0.16 : 0.076;
        p.stroke();
        if (j === 8) break;
        p.fillStyle = "#f8dbce";
        p.font = "bold 0.9px sans-serif";
        p.fillText("" + (j + 1), -r - 0.83, 39.5);
        p.fillRect(-r - 1.2, 38.07, 1.2, 0.094);
        const a = j * 0.194;
        p.save();
        p.translate(0, -41);
        p.rotate(-a);
        p.fillRect(r, -0.05, 1.22, 0.1);
        p.restore();
      }
      for (let j = 0; j < 16; j++) {
        p.fillStyle = originalPlan
          ? j % 2
            ? "#6b9859"
            : "#82a560"
          : j % 2
            ? "#377724"
            : "#56932e";
        p.fillRect(-35, -54.2 + j * 6.775, 70, 6.8);
      }
      if (!originalPlan) {
        // Infield blades, pale sideline and run-up markings visible at each bend.
        for (const sign of [-1, 1]) {
          p.save();
          p.scale(1, sign);
          p.fillStyle = "#518735";
          p.fillRect(-35, 53.9, 70, 1.8);
          p.fillStyle = "#fcf7ee";
          p.fillRect(-31.2, 56.7, 7, 2.7);
          for (let i = 0; i < 4; i++) p.fillRect(-19.42, 56.55 + 1.06 * i, 39, 0.08);
          p.fillRect(-18, 56.55, 0.1, 3.24);
          p.fillRect(14.4, 56.55, 0.1, 3.24);
          p.restore();
        }
      }
      if (!originalPlan) {
        // W and T both show a worn triangular grass patch just inside lane one.
        p.fillStyle = "#786439";
        p.beginPath();
        p.moveTo(-21.9, 61.8);
        p.lineTo(-4.4, 61.8);
        p.lineTo(-4.4, 74.5);
        p.closePath();
        p.fill();
        const clump = seeded(478);
        for (let i = 0; i < 1300; i++) {
          const dx = clump(),
            dz = clump();
          if (dz > dx) continue;
          p.fillStyle = clump() > 0.27 ? "#576939" : "#986042";
          p.fillRect(-21.8 + 17.25 * dx, 61.9 + 12.2 * dz, 0.23, 0.22);
        }
      }
      p.lineWidth = 0.123;
      p.strokeStyle = "#f6f6dc";
      p.strokeRect(-33, -52, 66, 104);
      p.beginPath();
      p.moveTo(-33, 0);
      p.lineTo(33, 0);
      p.stroke();
      p.beginPath();
      p.arc(0, 0, 9.15, 0, 2 * pi);
      p.stroke();
      p.fillStyle = "#f9f2d9";
      p.beginPath();
      p.arc(0, 0, 0.21, 0, pi * 2);
      p.fill();
      for (const side of [-1, 1]) {
        p.save();
        p.scale(1, side);
        p.strokeRect(-20.16, 35.5, 40.32, 16.5);
        p.strokeRect(-9.16, 46.5, 18.32, 5.5);
        p.beginPath();
        p.arc(0, 41, 9.15, pi * 1.206, pi * 1.794);
        p.stroke();
        p.beginPath();
        p.arc(0, 41, 0.19, 0, 2 * pi);
        p.fill();
        for (const a of [-1, 1]) {
          p.beginPath();
          p.arc(a * 33, 52, 1, a > 0 ? pi : 1.5 * pi, a > 0 ? 1.5 * pi : 2 * pi);
          p.stroke();
        }
        p.restore();
      }
      const rnd = seeded(93);
      const pixels = p.getImageData(0, 0, w, h);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const noise = (rnd() - 0.5) * 24;
        for (let n = 0; n < 3; n++) pixels.data[i + n] = pixels.data[i + n]! + noise;
      }
      p.putImageData(pixels, 0, 0);
    }),
  );
}
function stands(b: Builder) {
  const f = facade(b, ...track);
  f("oval", white, 0, 0, 0, 92, 0.162, 174, stadiumSurface(b.low));
  // Football goal frame and open mesh, including the upper return.
  for (const side of [-1, 1]) {
    for (const near of [0, 1]) {
      for (const a of [-1, 1])
        f("column", white, a * 3.66, 0.16, side * (52 + near * 2), 0.134, 2.44, 0.134);
      f("block", white, 0, 2.55, side * (52 + near * 2), 7.45, 0.123, 0.12);
    }
    for (const a of [-1, 1]) f("block", white, a * 3.66, 2.55, 53 * side, 0.12, 0.123, 2);
    for (let n = -16; n <= 16; n++)
      f("block", 0xedeee8, n * 0.226, 0.16, side * 54, 0.015, 2.41, 0.016);
    for (let n = 1; n < 11; n++)
      f("block", 0xedeee8, 0, 0.16 + n * 0.218, side * 54, 7.31, 0.015, 0.015);
    for (const sign of [-1, 1]) {
      f("column", 0xeeeeec, sign * 33, 0.17, side * 52, 0.043, 1.48, 0.043);
      f("block", 0xffb635, sign * 33 + 0.22, 1.36, side * 52, 0.41, 0.28, 0.04);
    }
  }
  if (beforeStand) {
    // The pre-construction strip lies inside the retaining wall.
    // The trunks are placed with the trees in both detail tiers.
    f("block", 0x789257, -54.2, deckTop - 0.02, 0, 14.4, 0.023, 153.6, "grass");
    f("block", 0x829570, -48.4, deckTop - 0.016, 0, 3.1, 0.021, 153.6, "path");
    f("block", 0xacae8c, -49.89, deckTop + 0.005, 0, 0.13, 0.012, 153.66);
    f("block", 0x627845, -59.84, deckTop + 0.004, 0, 3.02, 0.006, 153.61, "grass");
  } else westStand(b, f);
  floodlights(f);
}
const wingTread = { u: -47.42, top: 2.86, thickness: 1.02, tint: 0xeee4d0 };

function westStand(b: Builder, f: Facade) {
  const standEnd = b.beginFeature("podium");
  const seat = [0x7c9ab6, 0x7c9ab6, 0x85a9bf, 0xefdcb7, 0xededdd];
  for (const side of [-1, 1]) {
    const north = revisedGround && side < 0;
    const d = (north ? northWingEnd : 75.5) - rostrum.edge,
      z = side * (rostrum.edge + d / 2);
    const seatWidth = north ? d / 5 - 0.7 : 10.6;
    f("block", 0xcdbfa9, -53.6, -0.05, z, 13, 1.2, d, "stone");
    for (let i = 0; i < 12; i++) {
      const y = wingTread.top + 0.286 * i,
        x = wingTread.u - i * 0.95;
      if (i) f("block", wingTread.tint, x, 0, z, wingTread.thickness, y, d, "stone");
      for (let j = 0; j < 5; j++) {
        const row = side * (rostrum.edge + (d * (j + 0.5)) / 5);
        const color = seat[(i + j) % seat.length]!;
        f("block", color, x + 0.02, y, row, 0.53, 0.18, seatWidth);
        if (!b.low)
          for (let k = -4; k <= 4; k++) {
            const spacing = north ? seatWidth / 9 : 1.12;
            f(
              "block",
              color,
              x - 0.18,
              y + 0.16,
              row + k * spacing,
              0.13,
              0.31,
              north ? spacing - 0.06 : 1.06,
            );
          }
      }
    }
    standWingWall(f, side, d, north ? d / 10 - 1.29 : 4.72);
  }
  standDeck(b);
  const { eaves, u, depth, width } = stageRoof;
  if (revisedGround) standRoofTrusses(b);
  else legacyRoof(f, eaves);
  f("block", 0x6094bb, u, eaves, 0, depth, 0.3, width, "roof");
  f("block", white, -44.5, 11.89, 0, 0.33, 0.45, 36);
  if (!revisedGround) f("block", white, -59.4, 5.46, 0, 0.31, 1.37, 152);
  standEnd();
}

export function standWingWall(f: Facade, side: number, length: number, span: number) {
  const { u, top, thickness: depth, tint: concrete } = wingTread;
  const v = side * (rostrum.edge + length / 2);
  const brick = 0xc58068;
  const sill = 0.69;
  const windowHeight = 1.67;
  const head = sill + windowHeight;
  const lintel = 2.63;
  const facing = 0.035;

  if (revisedGround) {
    // 7e1f0c37b2d1 shows pale concrete below and above the red-brown window band.
    // Recess the backing only through that band, inside the existing tread face.
    f("block", concrete, u, 0, v, depth, sill, length, "stone");
    f("block", concrete, u - facing / 2, sill, v, depth - facing, lintel - sill, length, "stone");
    f("block", concrete, u, lintel, v, depth, top - lintel, length, "stone");
  } else f("block", concrete, u, 0, v, depth, top, length, "stone");

  const divider = 0.34;
  const reveal = (length / 10 - span - divider) / 2;
  const face = u + (depth - facing) / 2;
  for (let j = 0; j < 10; j++) {
    const row = side * (rostrum.edge + (length * (j + 0.5)) / 10);
    f("block", 0x65787b, -46.87, sill, row, 0.15, windowHeight, span, "glass");
    f("block", white, -46.78, 0.49, row, 0.31, 0.17, span + 0.35);
    f("block", white, -46.78, 0.6, row, 0.18, revisedGround ? head - 0.6 : 1.91, 0.068);
    if (!revisedGround) continue;
    f("block", brick, face, head, row, facing, lintel - head, span + 2 * reveal, "brick");
    for (const edge of [-1, 1]) {
      const jamb = row + (edge * (span + reveal)) / 2;
      f("block", brick, face, sill, jamb, facing, windowHeight, reveal, "brick");
    }
  }
}

function legacyRoof(f: ReturnType<typeof facade>, eaves: number) {
  for (let j = -2; j <= 2; j++) {
    f("pillar", white, -57.8, 3.5, j * 7.6, 0.62, 7.7, 0.64);
    f("canopy", 0x8f9aaa, -52.7, 10.45, j * 7.6, 14.4, 1.52, 0.48);
    f("truss", white, -53, 10.95, j * 7.6, 13.1, 0.66, 0.22);
    // The canopy section slopes towards the rear beneath the horizontal roof.
    for (const [x, seatY] of [
      [-57.8, 11.45],
      [-52.7, 11.73],
      [-46.3, 11.91],
    ] as const)
      f("block", metal, x, seatY, j * 7.6, 0.24, eaves - seatY + 0.02, 0.31);
  }
}

function floodlights(f: ReturnType<typeof facade>) {
  for (const sign of [-1, 1]) {
    for (const x of [-46.5, 46.5]) {
      const z = x > 0 && sign > 0 ? 44 : sign * 57;
      f("column", metal, x, 0, z, 0.36, 18, 0.36);
      for (let j = -2; j <= 2; j++)
        for (let k = 0; k < 2; k++) {
          f("block", 0x777778, x, 17.6 + k * 0.73, z + j * 0.74, 0.55, 0.7, 0.73);
          f(
            "block",
            0xfff9e6,
            x - Math.sign(x) * 0.27,
            17.67 + k * 0.73,
            z + j * 0.74,
            0.11,
            0.56,
            0.54,
          );
        }
    }
  }
}
export function arena(b: Builder) {
  const f = facade(b, -46.6, 9, pi);
  gymRoom(b);
  for (const [x, z, w, d, h] of [
    [2.6, -27, 73.3, 31.5, 15],
    [-2.6, -47.6, 63, 11.1, 12.5],
  ] as const) {
    if (laterBend && z < -40) {
      f("block", white, x, h - 0.1, z, w + 0.5, 0.48, d + 0.45);
      f("block", 0x548fbe, x, h + 0.36, z, w + 0.61, 0.19, d + 0.55, "roof");
      continue;
    }
    if (z < -40) {
      f("block", 0xdcd6c9, x, 0, z, w, h, d, "stone");
    }
    f("block", 0x9d938a, x, 0.04, z, w + 0.45, 0.75, d + 0.48, "stone");
    f("block", white, x, h - 0.1, z, w + 0.5, 0.48, d + 0.45);
    if (laterBend) gymRoof(b);
    else f("hip", roof, x, h + 0.36, z, w + 1.05, 2.31, d + 1.2, "roof");
  }
  // Clerestory, folded perimeter flashing and a raised ventilation strip.
  for (const dir of [-1, 1]) {
    const z = -27 + dir * 15.915;
    f("block", 0x667e8d, 2.6, 13.28, z, 72.18, 1.44, 0.17, "glass");
    for (let j = -14; j <= 14; j++)
      f("block", 0xeeeae2, 2.6 + j * 2.51, 13.12, z + dir * 0.131, 0.12, 1.96, 0.19);
    f("block", 0xbab8b2, 2.6, 13.02, z + dir * 0.14, 73.52, 0.24, 0.33);
    f("block", 0x808996, 2.6, 14.68, z + dir * 0.31, 73.92, 0.38, 0.32);
    if (!laterBend)
      for (let j = -6; j <= 6; j++)
        f("block", metal, 2.4 + 4.57 * j, 16.94, -27 + dir * 3.245, 0.163, 1.33, 0.14);
  }
  if (!laterBend) {
    f("block", 0x6b8598, 2.4, 16.83, -27, 60.3, 1.36, 6.4, "glass");
    f("block", 0xaac4d8, 2.4, 18.15, -27, 61.35, 0.36, 7);
  }
  for (const side of [-1, 1]) {
    const e = facade(b, side === 1 ? -12.53 : -86.18, 36, (side * pi) / 2);
    for (let i = -3; i <= 3; i++) {
      e("block", 0x899fab, 4 * i, 3.65, 0, 2.96, 5.25, 0.21, "glass");
      e("block", white, 4 * i, 3.46, 0.06, 3.22, 0.25, 0.7);
      e("block", white, 4 * i, 6.55, 0.14, 3.1, 0.16, 0.17);
      e("block", 0x5b717d, 4 * i, 12.37, 0.27, 3.86, 1.67, 0.22, "glass");
      e("pillar", white, 4 * i + 1.95, 0.14, 0.06, 0.4, 14.68, 0.68);
    }
  }
  gymEntry(b, (t) => inscription(t, "#513d36", "#ffe597", 228));
  if (laterBend) {
    gymSouth(b, (t) => inscription(t, "#513d36", "#ffe597", 228));
    return;
  }
  // Side walls at the back of the hall.
  const r = facade(b, -44, 62.17, 0);
  for (let i = -7; i <= 7; i++)
    for (const y of [1.32, 6.98]) {
      r("block", 0x82a1ac, 4 * i, y, 0, 3.05, 3.67, 0.33, "glass");
      r("block", white, i * 4, y - 0.15, 0.11, 3.5, 0.17, 0.53);
      r("block", white, i * 4 + 1.98, 0.04, 0.1, 0.29, 12.53, 0.58);
    }
}
export function sportsLayout(b: Builder) {
  b.atLevel(-drop, stands);
  if (!originalPlan && !beforeStand) trackFrontage(b);
  terraces(b);
  courts(b);
  const arenaEnd = b.beginFeature("gym");
  arena(b);
  arenaEnd();
}
// Southwest of the pitch, outside the athletics track. The map
// establishes a play area but not a specific competitive sport.
export function playYard(b: Builder) {
  apron(b);
  if (!originalPlan) {
    exercise(b);
    if (laterBend) return;
    // Keep the early rows on grass. The later angular building has a
    // pale apron open to the public passage along its south side.
    b.add(
      "southYard",
      earlyBend ? 0x739967 : 0xede9da,
      -112.6,
      0.008,
      37.76,
      49.2,
      0.05,
      34.8,
      0,
      earlyBend ? "grass" : "paving",
    );
    return;
  }
  const f = facade(b, -114, 34, 0);
  for (let i = 0; i < 8; i++) {
    const width = 43 - 3.25 * i;
    f(
      "block",
      i < 2 ? 0xaf6951 : 0x699580,
      18 - width / 2,
      0.006,
      -8.4 + i * 2.735,
      width,
      0.068,
      2.735,
      "paving",
    );
  }
  for (const x of [-10, 0, 10]) {
    f("hoop", 0xf1dca8, x, 0.075, -3.45, 4.65, 0.007, 4.65);
    f("column", 0xd29263, x, 0.074, -3.45, 3.77, 0.006, 3.77);
  }
  for (let i = 0; i < 6; i++) f("block", 0xf2debc, -21 + i * 6, 0.074, -8.38, 4.61, 0.006, 0.104);
}
export function buildSports(b: Builder) {
  playYard(b);
  sportsLayout(b);
  return b.build("田径场与怀求体育馆");
}
