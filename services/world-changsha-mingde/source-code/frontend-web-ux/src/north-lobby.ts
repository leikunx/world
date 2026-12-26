import { type Builder, type Material, pi } from "./kit";
import { label } from "./materials";
import { hallLevel, hallX, northLobby } from "./shuren-plan";
import { seeded } from "./site";

const concrete = 0x858986,
  eaveEdge = 0xb2b5b0,
  brick = 0xa7624b,
  sash = 0x414948,
  mullion = 0x879491,
  glazingColor = 0x62787a;

function plaque(glyph: string): Material {
  if (typeof document === "undefined") return "plain";
  return label(256, 256, (p, w, h) => {
    const wood = p.createLinearGradient(0, 0, w, h);
    wood.addColorStop(0, "#221a17");
    wood.addColorStop(0.42, "#48372f");
    wood.addColorStop(1, "#28201d");
    p.fillStyle = wood;
    p.fillRect(0, 0, w, h);
    const random = seeded(glyph.charCodeAt(0));
    for (let i = 0; i < 76; i++) {
      p.fillStyle = random() < 0.5 ? "#9a715c18" : "#120c0a19";
      p.fillRect(random() * w, 0, 0.5 + 2 * random(), h);
    }
    p.textAlign = "center";
    p.textBaseline = "middle";
    p.font = "bold 154px STKaiti, Kaiti SC, KaiTi, STSong, serif";
    p.fillStyle = "#192a26";
    p.fillText(glyph, w / 2 + 1.5, h * 0.53 + 2);
    p.fillStyle = "#53a89c";
    p.fillText(glyph, w / 2, h * 0.53);
  });
}

function honourWall(b: Builder, left: number, right: number, z: number, top: number) {
  const bottom = 0.21;
  const windows = [117.2, 120.13, 123.03];
  let start = left;
  for (const x of windows) {
    const edge = x - 0.51;
    b.box(brick, (start + edge) / 2, bottom, z, edge - start, top - bottom, 0.37, 0, "brick");
    start = x + 0.51;
    for (const [base, height] of [
      [bottom, 0.55],
      [3.8, 0.39],
      [4.58, top - 4.58],
    ] as const)
      b.box(brick, x, base, z, 1.02, height, 0.37, 0, "brick");
    b.box(sash, x, 0.76, z - 0.102, 1.02, 3.04, 0.12);
    b.box(glazingColor, x, 0.83, z - 0.173, 0.84, 2.89, 0.035, 0, "glass");
    for (const y of [1.68, 2.55, 3.32]) b.box(mullion, x, y, z - 0.197, 0.9, 0.052, 0.043);
    b.box(sash, x, 4.19, z - 0.106, 1.02, 0.39, 0.11);
    b.box(glazingColor, x, 4.23, z - 0.168, 0.87, 0.3, 0.04, 0, "glass");
  }
  b.box(brick, (start + right) / 2, bottom, z, right - start, top - bottom, 0.37, 0, "brick");
  b.box(0x968f83, (left + right) / 2, 0.04, z, right - left, bottom, 0.43, 0, "stone");
  // Photograph B resolves groups of brass, grey and dark boards between the windows.
  // The captions are too small to read in the source.
  const rows = [
    [0.52, [115.13, 115.86, 118.25, 118.98, 121.18, 121.91, 124.13]],
    [0.88, [115.13, 115.86, 118.25, 118.98, 121.18, 121.91, 124.13]],
    [1.25, [115.13, 115.86, 118.25, 118.98, 121.18, 121.91, 124.13]],
    [1.62, [115.13, 115.86, 118.25, 118.98, 121.18, 124.13]],
    [1.98, [115.13, 115.86, 118.25, 121.18, 124.13]],
  ] as const;
  const finishes = [0xb7a377, 0xb7b6a4, 0x75614c, 0xa1916f];
  for (const [i, [y, columns]] of rows.entries()) {
    for (const [j, x] of columns.entries()) {
      b.box(0x62513d, x, y, z - 0.2, 0.64, 0.275, 0.041);
      b.box(finishes[(i * 3 + j) % finishes.length]!, x, y + 0.021, z - 0.224, 0.565, 0.23, 0.013);
    }
  }
}

export function sizhenNorthEntrance(b: Builder) {
  const {
    west,
    east,
    face,
    rear,
    head,
    eave,
    ridge,
    halfBay,
    glazing,
    transom,
    sideLight,
    sideLightWidth,
  } = northLobby;
  const x = (west + east) / 2;
  const z = (face + rear) / 2;
  const width = east - west;
  const depth = rear - face;
  b.box(brick, x, head, face, width - 0.85, eave - head, 0.37, 0, "brick");
  b.box(0x777b77, x, head - 0.08, z, width - 0.85, 0.08, depth);
  b.box(0x656b68, x, eave - 0.33, face, width, 0.15, 0.44);
  b.box(eaveEdge, x, eave - 0.18, z, width + 0.46, 0.28, depth + 0.5);
  b.add(
    "gable",
    0x6d747b,
    x,
    eave + 0.1,
    z,
    width + 0.46,
    ridge - eave - 0.1,
    depth + 0.5,
    0,
    b.lib.materials.roof ? "roof" : "plain",
  );
  for (const p of [west + 0.24, east - 0.24])
    b.box(concrete, p, 0.11, z, 0.48, eave, depth + 0.28, 0, "stone");
  honourWall(b, hallX + halfBay, east - 0.24, face, head);

  // The narrow west wall is behind the return of the entrance.
  const westJamb = hallX - halfBay;
  const recessX = (west + westJamb) / 2;
  b.box(brick, recessX, 0.22, 0.91, westJamb - west, head - 0.22, 0.36, 0, "brick");
  for (const [y, h] of [
    [0.75, 1.34],
    [3.66, 0.69],
  ] as const) {
    b.box(sash, recessX, y, 0.698, 1.42, h, 0.09);
    b.box(glazingColor, recessX, y + 0.06, 0.642, 1.28, h - 0.12, 0.048, 0, "glass");
    b.box(mullion, recessX, y + 0.06, 0.61, 0.052, h - 0.12, 0.059);
  }

  // Facing the north wall from the square, east is on the left.
  for (const [i, glyph] of Array.from("四箴堂").entries()) {
    const p = hallX + (1 - i) * 2.08;
    b.box(0x2c211d, p, head + 0.26, face - 0.245, 0.86, 0.92, 0.18);
    b.box(0x4a3831, p, head + 0.29, face - 0.332, 0.816, 0.86, 0.047);
    const material = plaque(glyph);
    b.box(
      material === "plain" ? 0x332722 : 0xffffff,
      p,
      head + 0.32,
      face - 0.361,
      0.756,
      0.8,
      0.015,
      pi,
      material,
    );
  }

  const bayWidth = halfBay * 2;
  const transomMid = (head + transom) / 2;
  const frameZ = glazing - 0.061;
  const doorMetal = 0xb2b5af;
  const halfDoor = sideLight - sideLightWidth / 2;
  b.box(0x536368, hallX, transom, glazing, bayWidth, transomMid - transom, 0.085, 0, "glass");
  b.box(0x38464a, hallX, transomMid, glazing, bayWidth, head - transomMid, 0.085, 0, "glass");
  for (let i = 0; i <= 10; i++)
    b.box(
      mullion,
      hallX + bayWidth * (i / 10 - 0.5),
      transom,
      frameZ,
      0.063,
      head - transom,
      0.091,
    );
  for (const y of [transomMid, head - 0.065])
    b.box(mullion, hallX, y, frameZ, bayWidth, 0.065, 0.091);
  b.box(doorMetal, hallX, transom, frameZ, halfDoor * 2, 0.112, 0.091);

  // The photographed door has a polished frame and a dark glass grid. The
  // leaves stay open within their existing solids to keep the three walk lanes.
  const lightHeight = transom - hallLevel;
  for (const side of [-1, 1]) {
    const window = hallX + side * sideLight;
    const leaf = hallX + side * halfDoor;
    const shoulder = hallX + (side * (halfBay + halfDoor)) / 2;
    b.box(mullion, shoulder, transom, frameZ, halfBay - halfDoor, 0.065, 0.091);
    b.box(0x4c5d60, window, hallLevel, glazing, sideLightWidth, lightHeight, 0.07, 0, "glass");
    b.box(doorMetal, leaf, hallLevel, glazing, 0.071, lightHeight, 0.117);
    b.box(
      sash,
      window + (side * sideLightWidth) / 2,
      hallLevel,
      glazing,
      0.071,
      lightHeight,
      0.117,
    );
    b.box(mullion, window, hallLevel, glazing - 0.042, 0.048, lightHeight, 0.062);
    for (const y of [hallLevel, hallLevel + lightHeight / 3, hallLevel + (2 * lightHeight) / 3])
      b.box(mullion, window, y, glazing - 0.05, sideLightWidth, 0.055, 0.1);
    b.box(0x354343, leaf, hallLevel, glazing + 0.58, 0.075, lightHeight, 1.16, 0, "glass");
    for (const end of [0.04, 1.12])
      b.box(doorMetal, leaf, hallLevel, glazing + end, 0.09, lightHeight, 0.076);
    for (const h of [0, lightHeight - 0.077])
      b.box(doorMetal, leaf, hallLevel + h, glazing + 0.58, 0.09, 0.077, 1.16);
    b.box(doorMetal, leaf - side * 0.057, hallLevel + 0.86, glazing + 1.015, 0.048, 0.68, 0.054);
  }
}
