import { Color, ExtrudeGeometry, InstancedMesh, Matrix4, MeshPhongMaterial, Shape } from "three";
import { type Builder, type Material, pi } from "./kit";
import { label, tiled } from "./materials";
import {
  northLobbyGlass,
  northLobbyGlyph,
  northLobbyMetal,
  northLobbyPlaque,
} from "./north-lobby-finish";
import { hallLevel, hallX, northLobby } from "./shuren-plan";
import { revisedGround } from "./edition";
import { seeded } from "./site";

const concrete = 0x858986,
  eaveEdge = 0xb2b5b0,
  brick = 0xa7624b,
  sash = 0x414948,
  mullion = 0x879491,
  glazingColor = 0x62787a;

const brickFinishes = new WeakMap<Builder["lib"], ReturnType<typeof tiled>>();

function northLobbyBrick(b: Builder): Material {
  if (!revisedGround || typeof document === "undefined") return "brick";
  const existing = brickFinishes.get(b.lib);
  if (existing) return existing;
  const material = tiled(
    "north lobby brick",
    1.92,
    (p, random) => {
      p.fillStyle = "#dccbbb";
      p.fillRect(0, 0, 256, 256);
      // Both oblique views show about twelve brick courses per plaque height.
      const courses = 28;
      for (let row = 0; row < courses; row++) {
        const y = Math.round((row * 256) / courses);
        const height = Math.round(((row + 1) * 256) / courses) - y;
        for (let column = 0; column < 8; column++) {
          const x = column * 32 + (row % 2) * 16;
          const shade = Math.round((random() - 0.5) * 24);
          p.fillStyle = `rgb(${174 + shade}, ${108 + shade}, ${92 + shade})`;
          p.fillRect(x + 1, y + 1, 31, height - 1);
          // Both ends of a staggered course share the same brick at the seam.
          if (x + 32 > 256) p.fillRect(0, y + 1, x + 32 - 256, height - 1);
        }
      }
    },
    14,
  );
  brickFinishes.set(b.lib, material);
  return material;
}

function previousPlaque(glyph: string): Material {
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

function northLobbyHonours(b: Builder, z: number) {
  const metal = northLobbyMetal();
  const gold = 0xd4b85e;
  const silver = 0xb5bfbe;
  const paleGold = 0xe1c77d;
  const face = z - 0.221;
  const bottom = 0.77;
  const pitch = 0.34;
  function board(x: number, y: number, width: number, colour: number) {
    b.box(0x574437, x, y, face + 0.017, width, 0.313, 0.045);
    b.box(colour, x, y + 0.012, face - 0.012, width - 0.018, 0.289, 0.018, 0, metal);
  }

  // Leave the partially screened outer groups sparse. The clear bay next
  // to the opening resolves six columns, with five bowed feet on its base row.
  const groups = [
    { centres: [124.14, 123.75], width: 0.34, rows: ["sg", "gs", " g"] },
    { centres: [121.91, 121.18], width: 0.56, rows: ["gs", "ss", "sg", "gs", "s "] },
    { centres: [118.98, 118.25], width: 0.56, rows: ["gg", "ss", " g", "sg", "ss", "gg"] },
  ] as const;
  for (const { centres, rows, width } of groups)
    for (const [i, row] of rows.entries())
      for (const [j, colour] of Array.from(row).entries())
        if (colour !== " ")
          board(centres[j]!, bottom + i * pitch, width, colour === "g" ? gold : silver);

  const columns = [116.46, 116.12, 115.78, 115.44, 115.1, 114.76];
  // Read the rows from the top and each row from the outer window to the doorway.
  const nearRows = ["gggssp", "ssssss", "ssgssg", "sggsgs", "gggsss", "g     "];
  const finishes: Record<string, number | undefined> = { g: gold, s: silver, p: paleGold };
  for (const [i, row] of nearRows.entries()) {
    const y = bottom + (nearRows.length - 1 - i) * pitch;
    for (const [j, code] of Array.from(row).entries()) {
      const colour = finishes[code];
      if (colour !== undefined) board(columns[j]!, y, 0.318, colour);
    }
  }

  const profile = new Shape();
  profile.moveTo(-0.159, 0.313);
  profile.lineTo(-0.159, 0.107);
  profile.quadraticCurveTo(-0.137, 0.04, 0, 0.006);
  profile.quadraticCurveTo(0.137, 0.04, 0.159, 0.107);
  profile.lineTo(0.159, 0.313);
  profile.closePath();
  const bow = new ExtrudeGeometry(profile, { depth: 0.043, curveSegments: 6, bevelEnabled: false });
  const boards = new InstancedMesh(bow, metal, columns.length - 1);
  boards.name = "四箴堂 · 荣誉墙弧底挂牌";
  const matrix = new Matrix4();
  const shade = new Color(gold);
  for (const [i, x] of columns.slice(1).entries()) {
    boards.setMatrixAt(i, matrix.makeTranslation(x, bottom, face - 0.022));
    boards.setColorAt(i, shade);
  }
  boards.receiveShadow = true;
  b.root.add(boards);
}

function honourWall(b: Builder, left: number, right: number, z: number, top: number) {
  const bottom = 0.21;
  const brickFinish = northLobbyBrick(b);
  const brickColour = brickFinish === "brick" ? brick : 0xffffff;
  const windows = [117.2, 120.13, 123.03];
  let start = left;
  for (const x of windows) {
    const edge = x - 0.51;
    b.box(
      brickColour,
      (start + edge) / 2,
      bottom,
      z,
      edge - start,
      top - bottom,
      0.37,
      0,
      brickFinish,
    );
    start = x + 0.51;
    for (const [base, height] of [
      [bottom, 0.55],
      [3.8, 0.39],
      [4.58, top - 4.58],
    ] as const)
      b.box(brickColour, x, base, z, 1.02, height, 0.37, 0, brickFinish);
    b.box(sash, x, 0.76, z - 0.102, 1.02, 3.04, 0.12);
    b.box(glazingColor, x, 0.83, z - 0.173, 0.84, 2.89, 0.035, 0, "glass");
    for (const y of [1.68, 2.55, 3.32]) b.box(mullion, x, y, z - 0.197, 0.9, 0.052, 0.043);
    b.box(sash, x, 4.19, z - 0.106, 1.02, 0.39, 0.11);
    b.box(glazingColor, x, 4.23, z - 0.168, 0.87, 0.3, 0.04, 0, "glass");
  }
  b.box(
    brickColour,
    (start + right) / 2,
    bottom,
    z,
    right - start,
    top - bottom,
    0.37,
    0,
    brickFinish,
  );
  b.box(0x968f83, (left + right) / 2, 0.04, z, right - left, bottom, 0.43, 0, "stone");
  if (revisedGround) {
    northLobbyHonours(b, z);
    return;
  }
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
  const brickFinish = northLobbyBrick(b);
  const brickColour = brickFinish === "brick" ? brick : 0xffffff;
  const masonryWidth = width - 0.85;
  const fasciaBase = eave - 0.18;
  const wallTrimHeight = revisedGround ? 0.42 : 0.15;
  const wallTrimBase = fasciaBase - wallTrimHeight;
  const masonryTop = revisedGround ? wallTrimBase : eave;
  // The door lintel and the trim under the overhang bound one brick face.
  b.box(brickColour, x, head, face, masonryWidth, masonryTop - head, 0.37, 0, brickFinish);
  b.box(0x777b77, x, head - 0.08, z, masonryWidth, 0.08, depth);
  b.box(
    0x656b68,
    x,
    wallTrimBase,
    face,
    revisedGround ? masonryWidth : width,
    wallTrimHeight,
    0.44,
  );
  b.box(eaveEdge, x, fasciaBase, z, width + 0.46, 0.28, depth + 0.5);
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
  b.box(brickColour, recessX, 0.22, 0.91, westJamb - west, head - 0.22, 0.36, 0, brickFinish);
  for (const [y, h] of [
    [0.75, 1.34],
    [3.66, 0.69],
  ] as const) {
    b.box(sash, recessX, y, 0.698, 1.42, h, 0.09);
    b.box(glazingColor, recessX, y + 0.06, 0.642, 1.28, h - 0.12, 0.048, 0, "glass");
    b.box(mullion, recessX, y + 0.06, 0.61, 0.052, h - 0.12, 0.059);
  }

  // The title centres on the full recess, which extends past the glazing
  // to the west. Facing the north wall from the square, east is on the left.
  // Keep the survey pitch while the distant front view and oblique close-ups disagree.
  const plaquePitch = revisedGround ? northLobbyPlaque.width * (1 + 1.17) : 2.08;
  const plaqueCentre = revisedGround ? hallX - 0.9 : hallX;
  for (const [i, glyph] of (["四", "箴", "堂"] as const).entries()) {
    const p = plaqueCentre + (1 - i) * plaquePitch;
    const base = revisedGround ? head + 0.28 : head + 0.26;
    b.box(
      0x2c211d,
      p,
      base,
      face - 0.245,
      northLobbyPlaque.width,
      revisedGround ? 0.87 : 0.92,
      0.18,
    );
    b.box(
      0x4a3831,
      p,
      base + 0.03,
      face - 0.332,
      northLobbyPlaque.faceWidth,
      revisedGround ? northLobbyPlaque.faceHeight : 0.86,
      0.047,
    );
    const material = revisedGround ? northLobbyGlyph(glyph) : previousPlaque(glyph);
    b.box(
      material === "plain" ? 0x332722 : 0xffffff,
      p,
      base + 0.06,
      face - 0.361,
      revisedGround ? northLobbyPlaque.paintedWidth : 0.756,
      revisedGround ? northLobbyPlaque.paintedHeight : 0.8,
      0.015,
      pi,
      material,
    );
  }

  const bayWidth = halfBay * 2;
  const transomMid = (head + transom) / 2;
  const frameZ = glazing - 0.061;
  const doorMetal = 0xb2b5af;
  const metal = revisedGround ? northLobbyMetal() : "plain";
  const baseGlass = b.lib.materials.glass;
  const glass =
    revisedGround && baseGlass instanceof MeshPhongMaterial ? northLobbyGlass(baseGlass) : "glass";
  const halfDoor = sideLight - sideLightWidth / 2;
  const jambWidth = 0.071;
  const doorJambWidth = revisedGround ? 0.105 : jambWidth;
  // Widen the silver face over the fixed pane, keeping its opening edge.
  const jambInset = (doorJambWidth - jambWidth) / 2;
  const jambOverlap = revisedGround ? jambInset + doorJambWidth / 2 : 0;
  const lintelHalf = halfDoor + jambOverlap;
  // The dark leaves in the forecourt view line up with the upper bars.
  // Keep the three existing openings clear for a walk in either direction.
  const outer = sideLight + sideLightWidth / 2;
  const offsets = [0, halfDoor / 2, halfDoor, outer, (outer + halfBay) / 2, halfBay];
  b.box(
    revisedGround ? 0x48595c : 0x536368,
    hallX,
    transom,
    glazing,
    bayWidth,
    transomMid - transom,
    0.085,
    0,
    glass,
  );
  b.box(
    revisedGround ? 0x334246 : 0x38464a,
    hallX,
    transomMid,
    glazing,
    bayWidth,
    head - transomMid,
    0.085,
    0,
    glass,
  );
  for (let i = 0; i <= 10; i++)
    b.box(
      mullion,
      hallX +
        (revisedGround ? Math.sign(i - 5) * offsets[Math.abs(i - 5)]! : bayWidth * (i / 10 - 0.5)),
      transom,
      frameZ,
      0.063,
      head - transom,
      0.091,
    );
  for (const y of [transomMid, head - 0.065])
    b.box(mullion, hallX, y, frameZ, bayWidth, 0.065, 0.091);
  b.box(doorMetal, hallX, transom, frameZ, lintelHalf * 2, 0.112, 0.091, 0, metal);

  // The photographed door has a polished frame and a dark glass grid. The
  // leaves stay open within their existing solids to keep the three walk lanes.
  const lightHeight = transom - hallLevel;
  const rowHeight = lightHeight / 3;
  // Vary the fixed glazing between the existing rails to suggest reflected light.
  const paneTints = revisedGround ? [0x303b3c, 0x394648, 0x485456] : [0x4c5d60];
  const paneHeight = lightHeight / paneTints.length;
  // Expose both faces of the lower grid. Keep the divider's forecourt edge
  // and offset its rear face 2 mm from the rails to avoid coplanar faces.
  const dividerDepth = revisedGround ? 0.118 : 0.062;
  const dividerZ = revisedGround ? glazing - 0.014 : glazing - 0.042;
  const railDepth = revisedGround ? 0.094 : 0.1;
  const railZ = revisedGround ? glazing : glazing - 0.05;
  const railHeight = 0.055;
  const railCenterOffset = revisedGround ? railHeight / 2 : 0;
  for (const side of [-1, 1]) {
    const window = hallX + side * sideLight;
    const leaf = hallX + side * halfDoor;
    const shoulder = hallX + (side * (halfBay + lintelHalf)) / 2;
    b.box(mullion, shoulder, transom, frameZ, halfBay - lintelHalf, 0.065, 0.091);
    for (const [row, tint] of paneTints.entries())
      b.box(
        tint,
        window,
        hallLevel + row * paneHeight,
        glazing,
        sideLightWidth,
        paneHeight,
        0.07,
        0,
        glass,
      );
    b.box(
      doorMetal,
      leaf + side * jambInset,
      hallLevel,
      glazing,
      doorJambWidth,
      lightHeight,
      0.117,
      0,
      metal,
    );
    b.box(
      revisedGround ? 0x687370 : sash,
      window + (side * sideLightWidth) / 2,
      hallLevel,
      glazing,
      jambWidth,
      lightHeight,
      0.117,
    );
    b.box(mullion, window, hallLevel, dividerZ, 0.048, lightHeight, dividerDepth);
    for (const y of [
      hallLevel,
      hallLevel + rowHeight - railCenterOffset,
      hallLevel + 2 * rowHeight - railCenterOffset,
    ])
      b.box(
        mullion,
        window + (side * jambOverlap) / 2,
        y,
        railZ,
        sideLightWidth - jambOverlap,
        railHeight,
        railDepth,
      );
    b.box(
      revisedGround ? 0x192223 : 0x354343,
      leaf,
      hallLevel,
      glazing + 0.58,
      0.075,
      lightHeight,
      1.16,
      0,
      glass,
    );
    for (const end of [0.04, 1.12])
      b.box(
        revisedGround ? 0x494c49 : doorMetal,
        leaf,
        hallLevel,
        glazing + end,
        0.09,
        lightHeight,
        0.076,
      );
    for (const h of [0, lightHeight - 0.077])
      b.box(doorMetal, leaf, hallLevel + h, glazing + 0.58, 0.09, 0.077, 1.16, 0, metal);
    if (revisedGround)
      b.box(
        doorMetal,
        leaf + side * 0.057,
        hallLevel + 0.86,
        glazing + 1.015,
        0.048,
        0.68,
        0.054,
        0,
        metal,
      );
    b.box(
      doorMetal,
      leaf - side * 0.057,
      hallLevel + 0.86,
      glazing + 1.015,
      0.048,
      0.68,
      0.054,
      0,
      metal,
    );
  }
}
