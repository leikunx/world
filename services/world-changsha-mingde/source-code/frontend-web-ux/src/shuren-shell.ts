import { type Builder, pi, type Material } from "./kit";
import * as T from "three";
import { edition, revisedGround, previousGround } from "./edition";
import { gilt, stairGranite } from "./shuren-finish";
import { porticoVault } from "./shuren-vault";
import { inscription } from "./materials";
import { sizhenNorthEntrance } from "./north-lobby";
import {
  hallX as x,
  northFace,
  halfLanding,
  hallLevel as y,
  deckHalf,
  galleryLevel,
  northLanding,
  northRamp,
  northRampTop,
  northStairs,
  returnLength,
  returnRun,
  returnStairs,
  letterX,
  letterZ,
  letterY,
  ceiling,
  endPost,
  lipWidth as width,
  postOffset,
} from "./shuren-plan";

function stoneSlope(
  b: Builder,
  color: number,
  start: number,
  end: number,
  startY: number,
  endY: number,
  z: number,
  depth: number,
) {
  const rise = endY - startY;
  const slope = Math.atan2(rise, end - start);
  const thick = Math.abs(rise) + 0.09;
  b.add(
    "block",
    color,
    (start + end) / 2 + (thick * Math.sin(slope)) / 2,
    (startY + endY - thick * (1 + Math.cos(slope))) / 2,
    z,
    Math.hypot(end - start, rise),
    thick,
    depth,
    0,
    "stone",
    0,
    slope,
  );
}

function sizhenNorthSteps(b: Builder) {
  const { apron, front, base } = northLanding;
  const west = revisedGround ? northLanding.west : x - halfLanding;
  const east = revisedGround ? northLanding.east : x + halfLanding;
  const center = (west + east) / 2;
  const width = east - west;
  const sideBase = 0.062;
  for (const [i, tread] of northStairs.entries()) {
    const end = northStairs[i + 1]?.edge ?? northFace;
    const depth = end - tread.edge;
    const z = (end + tread.edge) / 2;
    b.box(0xb2b5af, center, 0.046, z, width, tread.top - 0.046, depth, 0, "stone");
    b.box(0xc9cbc4, center, tread.top - 0.028, tread.edge + 0.012, width, 0.026, 0.026);
    const edges =
      previousGround || end <= northRamp.front + 1e-6 ? [west - 0.12, east + 0.12] : [east + 0.12];
    for (const edge of edges)
      b.box(0x9ea29e, edge, sideBase, z, 0.24, tread.top + 0.035 - sideBase, depth, 0, "stone");
  }
  if (previousGround) {
    b.box(0xa6a9a3, x, 0.088, -3.59, halfLanding * 2, 0.04, 2.8, 0, "stone");
    return;
  }
  b.box(
    0xa6a9a3,
    center,
    0.083,
    (apron + front) / 2,
    width,
    base - 0.083,
    front - apron,
    0,
    "stone",
  );
  const { west: start, east: end, front: near, back: far, rail } = northRamp;
  stoneSlope(b, 0xa6a9a3, start, end, base, y, (near + far) / 2, far - near);
  for (const z of [near, far]) {
    for (const height of [rail * 0.55, rail])
      b.beam("column", 0xacb0ab, [start, base + height, z], [end, y + height, z], 0.046);
    for (let i = 0; i <= 4; i++) {
      const px = start + ((end - start) * i) / 4;
      b.add("column", 0x90958f, px, northRampTop(px), z, 0.057, rail, 0.057);
    }
  }
}

// Exterior stonework is present even before the interior pack arrives.
// All supports and tread edges use the same coordinates as the walk.
export function shurenDeck(b: Builder) {
  const back = 19.25,
    deep = back - northFace;
  b.box(0xbeb6aa, x, ceiling, 10.2, 24, 0.23, deep + 0.03);
  b.box(0x644141, x, galleryLevel, 10.2, 2 * deckHalf, y - galleryLevel, deep, 0, "stone");
  if (revisedGround) {
    stoneSlope(b, 0x784e48, x - deckHalf - returnLength, x - deckHalf, galleryLevel, y, 10.2, deep);
    stoneSlope(b, 0x784e48, x + deckHalf, x + deckHalf + returnLength, y, galleryLevel, 10.2, deep);
    sizhenNorthSteps(b);
    return;
  }
  for (const side of [-1, 1]) {
    for (const s of returnStairs.slice(0, -1)) {
      const px = x + side * (s.edge + returnRun / 2);
      b.box(0x784e48, px, galleryLevel, 10.2, returnRun, s.top - galleryLevel, deep, 0, "stone");
      b.box(0xc6af95, px + side * (returnRun / 2 - 0.022), s.top - 0.012, 10.2, 0.044, 0.014, deep);
    }
  }
  if (previousGround) {
    sizhenNorthSteps(b);
    return;
  }
  const granite: Material = typeof document === "undefined" ? "stone" : stairGranite();
  for (const side of [-1, 1]) {
    // Wide solid sides to the entrance steps, with narrow coping.
    for (const [i, tread] of northStairs.entries()) {
      const end = northStairs[i + 1]?.edge ?? northFace;
      const z = (end + tread.edge) * 0.5,
        d = end - tread.edge;
      b.box(
        0x795355,
        x + side * (halfLanding + 0.12),
        0.062,
        z,
        0.24,
        tread.top + 0.102,
        d,
        0,
        "stone",
      );
      b.box(
        0xbca799,
        x + side * (halfLanding + 0.12),
        tread.top + 0.156,
        z,
        0.28,
        0.037,
        d + 0.003,
      );
    }
  }
  for (const [i, s] of northStairs.entries()) {
    const front = s.edge,
      h = s.top,
      d = (northStairs[i + 1]?.edge ?? northFace) - front;
    const z = front + d / 2;
    b.box(0x8e6668, x, 0.046, z, halfLanding * 2, h - 0.047, d);
    // Saw-cut staggered joints, flamed risers and honed tread nosings.
    for (let j = -5; j <= 5; j++) {
      const left = Math.max(-halfLanding, j * 1.22 - 0.61 + (i % 2) * 0.48);
      const right = Math.min(halfLanding, j * 1.22 + 0.61 + (i % 2) * 0.48);
      if (right <= left) continue;
      const center = x + (left + right) * 0.5,
        wide = right - left - 0.01;
      const red = [0x987c7d, 0x9f7a7d, 0x98797b, 0x927478][(j * 3 + i * 5 + 16) % 4]!;
      b.box(red, center, h - 0.164, front - 0.006, wide, 0.149, 0.012, 0, granite);
      b.box(0xa99496, center, h - 0.014, z, wide, 0.015, d - 0.002, 0, granite);
      b.box(0xa88b8e, center, h - 0.018, front - 0.009, wide, 0.019, 0.019, 0, granite);
      // The worn edge catches light below the overhang. Vertical
      // joints on adjacent steps are staggered.
      b.box(0xc4adb0, center, h - 0.042, front - 0.0124, wide, 0.024, 0.003, 0, granite);
      if (left > -halfLanding)
        b.box(0xc2afa9, x + left, h - 0.163, front - 0.006, 0.008, 0.15, 0.013);
    }
  }
  // The two paving inlays stop at the first riser.
  b.box(0x6e5859, x, 0.088, -3.59, halfLanding * 2, 0.04, 2.8, 0, "stone");
  for (const off of [-4.54, -2.84, -1.14, 0.42, 2.12, 3.82])
    b.box(0x362d31, x + off, 0.128, -3.59, 0.066, 0.004, 2.8);
}

function previousShurenCanopy(b: Builder) {
  const edge = 0xeee7dc;
  for (const sign of [-1, 1]) {
    for (const off of [postOffset, 6.63])
      for (const z of off > 5 ? [-1.02] : endPost) {
        const px = x + sign * off,
          w = off > 5 ? 0.69 : 0.56;
        b.box(0xe1d5bf, px, 0.11, z, w, ceiling - 0.1, w, 0, "stone");
        b.box(0x9c887b, px, 0.09, z, w + 0.063, y + 0.105, w + 0.063);
        b.box(edge, px, 3.84, z, w + 0.1, 0.25, w + 0.115);
      }
  }
  // Indirect daylight from the open square catches the lip, the
  // vertical fascia and the lower side of the first soffit.
  const plaster = new T.MeshLambertMaterial({ emissive: 0xc4cace, emissiveIntensity: 0.36 });
  plaster.name = "stucco";
  plaster.customProgramCacheKey = () => "gallery-plaster";
  plaster.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 porch;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      #include <project_vertex>
      porch=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`,
      );
    shader.fragmentShader =
      "varying vec3 porch;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      float u=abs(porch.x-${x.toFixed(2)});
      float vault=smoothstep(6.0,6.34,porch.y);
      float occlusion=1.-.275*smoothstep(2.3,3.91,u);
      float daylight=mix(.394,.222,smoothstep(-1.25,.18,porch.z));
      float reflected=smoothstep(6.43,6.89,porch.y);
      vec3 vaultTint=vec3(1.117,1.015,.917)*occlusion*daylight;
      outgoingLight*=mix(vec3(1.),vaultTint, vault);
      outgoingLight*=1.+.18*reflected;
      float lip=1.-smoothstep(4.02,4.13,porch.y);
      outgoingLight*=1.+lip*(.155*smoothstep(-1.21,-.41,porch.z)-.089);
      #include <opaque_fragment>`,
      );
  };
  // The far view resolves the ends of the cladding and the
  // narrower underside between the two rows of piers.
  const face = 8.366;
  // The square lamps sit behind the deep, pale leading edge. The five
  // small pairs above it are set in a separate overhang.
  b.box(0xa2a4a6, x, 4.032, -1.11, width, 0.252, 0.214);
  b.box(0xfffefd, x, 3.981, -0.79, width, 0.065, 0.84, 0, plaster);
  b.box(0x6c6d70, x, 3.981, 0.054, width, 0.074, 0.85);
  b.box(0x525255, x, 3.974, -0.374, width, 0.024, 0.026);
  b.box(0xdedfe0, x, 4.024, -1.217, width, 0.024, 0.025);
  b.box(0xbdbfc3, x, 4.038, -1.213, width, 0.064, 0.027);
  b.box(0xb0b0b0, x, 4.101, -1.219, width, 0.063, 0.023);
  for (let j = -2; j <= 2; j++) {
    for (const d of [-0.031, 0.031])
      b.add("column", 0x4b433b, x + j * 1.575 + d - 0.107, 4.111, -1.245, 0.032, 0.024, 0.038);
  }
  b.box(0xe4e5e9, x, 4.27, 0.005, face, 1.14, 2.41);
  const tile = new T.MeshLambertMaterial({ emissive: 0xf5d3a8, emissiveIntensity: 0.268 });
  tile.name = "stucco";
  b.box(0xfbf6e4, x, 4.432, -1.201, face, 0.971, 0.052, 0, tile);
  b.box(0x716856, x, 4.868, -1.233, face, 0.155, 0.029, 0, tile);
  for (let i = -5; i <= 4; i++)
    b.box(0xfbeed4, x + i * 0.827 + 0.12, 4.45, -1.233, 0.004, 0.954, 0.015);
  b.box(0xfbfbfa, x, 4.386, -1.235, face + 0.07, 0.073, 0.144, 0, plaster);
  b.box(0xc3bcb9, x, 4.45, -1.232, face + 0.072, 0.019, 0.156);
  b.box(0xbababd, x, 4.347, -1.246, face + 0.083, 0.025, 0.136);

  b.box(0xd4d4da, x, 4.246, -1.238, face + 0.04, 0.134, 0.121, 0, plaster);
  // The narrow underside return ends inside the upper fascia, clear of the couplet crowns.
  b.box(0xa3a19f, x, 4.133, -1.25, 8.12, 0.113, 0.114);
  // Low parapet and polished handrail with a fine bright upper rim.
  b.box(0xd9cab4, x, 5.396, -1.186, face + 0.061, 0.051, 0.18);
  b.box(0xcac3b1, x, 5.394, -1.297, face, 0.036, 0.065);
  b.box(0x8e7d67, x, 5.409, -1.336, face, 0.021, 0.028);
  b.box(0x31291f, x, 5.476, -1.31, face, 0.087, 0.067);
  b.box(0xfffdf3, x, 5.529, -1.347, face, 0.025, 0.022, 0, plaster);
  for (let j = -4; j <= 5; j++) {
    b.box(0x514b45, x + j * 0.819 - 0.238, 5.417, -1.329, 0.036, 0.139, 0.044);
    b.box(0xcac4b1, x + j * 0.819 - 0.228, 5.419, -1.353, 0.012, 0.135, 0.017);
  }
  b.box(0xbfb29e, x, 5.956, 0.37, 15.38, 0.141, 2.37);
  for (const sign of [-1, 1]) {
    b.box(0xb7a384, x + sign * 4.154, 4.49, -0.53, 0.18, 1.45, 1.317);
    b.box(0x887864, x + sign * 4.16, 4.28, -0.53, 0.18, 0.226, 1.3);
    // Leave the strip of pier above each board clear of the side fascia.
    b.box(0xb09d88, x + sign * 5.564, 4.657, -0.387, 2.63, 1.32, 1.719);
    b.box(0xd0bfa5, x + sign * 5.564, 4.605, -0.387, 2.63, 0.053, 1.72);
    b.box(0x8d7766, x + sign * 5.566, 4.593, -0.367, 2.63, 0.016, 1.76);
  }
  porticoVault(b, plaster);
  // Square lacquer signs in the archived reconstruction.
  for (const [i, glyph] of Array.from("人树德明").entries()) {
    const px = x - letterX[i]!;
    b.box(0x49261c, px, letterY - 0.342, letterZ + 0.003, 0.658, 0.684, 0.074);
    b.box(
      0xffffff,
      px,
      letterY - 0.338,
      letterZ - 0.039,
      0.656,
      0.676,
      0.018,
      pi,
      typeof document === "undefined" ? "plain" : gilt(glyph),
    );
  }
}

export function shurenCanopy(b: Builder) {
  if (edition) previousShurenCanopy(b);
  else sizhenNorthEntrance(b);

  // Keep the building's name at the western entrance, facing the covered walk.
  b.box(0x915d33, 78.22, 2.787, 16.25, 1.32, 0.51, 0.098, -pi / 2);
  const westPlaque =
    typeof document === "undefined" ? "plain" : inscription("四箴堂", "#52271e", "#ffe193", 168);
  b.box(0xffffff, 78.157, 2.816, 16.25, 1.26, 0.452, 0.032, -pi / 2, westPlaque);
  for (const [z, base, depth] of [
    [0.19, 4.07, 1.08],
    [1.42, 4.15, 0.62],
    [3.79, 4.82, 0.58],
    [6.78, 4.86, 0.5],
    [9.52, 5.12, 0.44],
  ] as const) {
    if (!edition && z < 1) continue;
    b.box(
      z === 1.42 ? 0xb6b8b7 : z === 6.78 ? 0x585a5c : 0x8f9495,
      x,
      base,
      z,
      z < 1 ? 8.41 : 9.66,
      ceiling - base,
      depth,
    );
    b.box(
      z === 1.42 ? 0xe2e5e5 : 0x878c8c,
      x,
      base - 0.018,
      z,
      z < 1 ? 8.42 : 9.67,
      0.019,
      depth + 0.022,
    );
    if (z > 1) continue;
    // Four square downlights set into the deep entrance soffit.
    for (let i = -1.5; i < 2; i++) {
      b.box(0x52524f, x + i * 1.7, 3.958, -0.047, 0.464, 0.024, 0.35);
      b.box(0xcdcdc7, x + i * 1.7, 3.949, -0.047, 0.401, 0.014, 0.291, 0, "lantern");
    }
  }
}
