import {
  portalBack,
  portalCore,
  portalGuardHeight,
  portalGuardWidth,
  portalLeft,
  portalRear,
  portalStairGuard,
  portalSteps,
  stairLeft,
  type PortalPoint,
} from "./annex-plan";
import type { Facade, Material } from "./kit";

export type PortalBeam = (color: number, from: PortalPoint, to: PortalPoint, width: number) => void;

const plaqueHeight = 5.77;
const plaqueWidth = 0.89;
const plaquePitch = (plaqueHeight - plaqueWidth) / 3;
const plaqueBase = 4.14;
export const plaquePixels = [96, 624] as const;

// The outer return carries four separate dark plaques with green script.
export function paintTheaterPlaques(pen: CanvasRenderingContext2D, w: number, h: number) {
  const size = (plaqueWidth / plaqueHeight) * h;
  pen.font = 'bold 70px "Kaiti SC", STKaiti, KaiTi, "Songti SC", serif';
  pen.textAlign = "center";
  pen.textBaseline = "middle";
  for (const [i, glyph] of [..."天华剧场"].entries()) {
    const y = (i * plaquePitch * h) / plaqueHeight;
    pen.fillStyle = "#38312d";
    pen.beginPath();
    pen.roundRect(1, y + 1, w - 2, size - 2, 7);
    pen.fill();
    pen.fillStyle = "#4c9e83";
    pen.fillText(glyph, w / 2, y + size * 0.54);
  }
}

export function portalPlaques(f: Facade, lettering?: Material) {
  const z = portalBack + 1.88;
  for (let i = 0; i < 4; i++) {
    f(
      "block",
      0x51423a,
      portalLeft - 0.04,
      plaqueBase + i * plaquePitch,
      z,
      0.085,
      plaqueWidth,
      plaqueWidth,
    );
  }
  if (lettering) {
    f(
      "block",
      0xffffff,
      portalLeft - 0.098,
      plaqueBase,
      z,
      plaqueWidth,
      plaqueHeight,
      0.006,
      lettering,
      -Math.PI / 2,
    );
  }
}

export function portalSoffitLight(f: Facade, ceiling: number) {
  // cfbe65: the four-by-three grille sits within the pale underside of the canopy.
  const x = (portalLeft + portalCore) / 2 - 0.12;
  const z = -0.55;
  const length = 3.58;
  const width = 4.08;
  f("block", 0x34322d, x, ceiling - 0.092, z, length, 0.097, width);
  for (let u = 0; u < 3; u++) {
    for (let v = 0; v < 4; v++) {
      f(
        "block",
        0xcfc5a2,
        x + ((u - 1) * length) / 3,
        ceiling - 0.106,
        z + ((v - 1.5) * width) / 4,
        length / 3 - 0.112,
        0.023,
        width / 4 - 0.112,
      );
    }
  }
}

export function portalStairEdges(f: Facade, pitch: number, low: boolean, beam?: PortalBeam) {
  const iron = 0xaeb4b0;
  const edgeStone = 0xbeb8af;
  // The railing sits outside the broad flight and returns towards the brick wall.
  const [start, turn, landing, end] = portalStairGuard(pitch);
  const z = start[2];
  for (const { from, to, rise } of portalSteps) {
    f("block", edgeStone, (from + to) / 2, pitch - 0.02, z, to - from, rise + 0.02, 0.15, "stone");
  }
  const last = portalSteps[portalSteps.length - 1]!;
  f(
    "block",
    edgeStone,
    end[0],
    pitch - 0.02,
    (z + end[2]) / 2,
    last.to - last.from - 0.03,
    last.rise + 0.02,
    z - end[2] + 0.1,
    "stone",
  );
  if (beam) {
    for (const [a, b] of [
      [start, turn],
      [turn, landing],
      [landing, end],
    ] as const) {
      const lift = (p: PortalPoint, y: number): PortalPoint => [p[0], p[1] + y, p[2]];
      beam(iron, lift(a, 0.9), lift(b, 0.9), 0.065);
      beam(iron, lift(a, 0.14), lift(b, 0.14), 0.034);
      const count = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / (low ? 0.33 : 0.17));
      for (let i = 1; i < count; i++) {
        const t = i / count;
        f(
          "column",
          iron,
          a[0] + t * (b[0] - a[0]),
          a[1] + t * (b[1] - a[1]) + 0.14,
          a[2] + t * (b[2] - a[2]),
          0.031,
          0.76,
          0.031,
        );
      }
    }
  }
  for (const [x, y, v] of [start, turn, landing, end]) {
    f("column", iron, x, y - 0.01, v, portalGuardWidth, portalGuardHeight, portalGuardWidth);
  }
}

export function portalPlanting(f: Facade, pitch: number, apronRise: number, low: boolean) {
  const concrete = 0xa9a59e;
  const earth = 0x5b5643;
  const green = 0x798147;
  const red = 0xa74740;
  const foliage = (x: number, y: number, z: number, w: number, h: number, color: number) => {
    f("sprig", color, x, y, z, w, h, 0.15, "leaves", 0.2);
    if (!low) f("sprig", color, x, y, z, w, h, 0.15, "leaves", Math.PI / 2);
  };

  // Stepped beds follow the exposed stair edge on the track side. Both beds
  // end before they reach the clear approach or the central treads.
  for (const [from, to, rise] of [
    [-3.0, -2.16, 0.18],
    [-2.16, -1.39, 0.36],
    [-1.39, -0.74, 0.58],
  ] as const) {
    const x = (from + to) / 2;
    const v = stairLeft - 0.47;
    f("block", concrete, x, pitch - 0.025, v, to - from, rise + 0.025, 0.62, "stone");
    f("block", earth, x, pitch + rise - 0.005, v, to - from - 0.12, 0.026, 0.5);
    foliage(x, pitch + rise, v, 0.54, 0.26, green);
  }

  const x = portalLeft - 0.167;
  const width = portalRear - portalBack - 0.22;
  const v = (portalBack + portalRear) / 2;
  const y = pitch + apronRise;
  f("block", concrete, x, y - 0.02, v, 0.334, 0.225, width, "stone");
  f("block", earth, x, y + 0.2, v, 0.31, 0.025, width - 0.13);
  for (let i = 0; i < 7; i++) {
    const s = v + ((i - 3) * width) / 7;
    foliage(x + 0.055, y + 0.21, s, 0.45, i % 2 ? 0.47 : 0.39, green);
    foliage(x - 0.09, y + 0.2, s, 0.38, 0.18, red);
  }
}
