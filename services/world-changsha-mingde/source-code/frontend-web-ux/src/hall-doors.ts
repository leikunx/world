import { Vector3, type MeshLambertMaterial } from "three";
import { pi, type Facade } from "./kit";
import { label, preparePaint } from "./materials";

// Recessed pair with both leaves turned inward. Keep the whole central
// span open from the threshold to the underside of the transom.
export function openLeaves(
  f: Facade,
  u: number,
  y: number,
  v: number,
  half: number,
  ceiling: number,
  sliding = false,
) {
  const dark = 0x544639,
    brass = 0xd7ad70;
  const soffit = y + 2.31;
  f("block", dark, u, soffit, v, half * 2 + 0.21, ceiling - soffit, 0.16);
  f(
    "block",
    0x8ba5aa,
    u,
    soffit + 0.08,
    v,
    half * 2 - 0.068,
    ceiling - soffit - 0.155,
    0.169,
    "glass",
  );
  // Recess the brass threshold into the level floor inside the doorway.
  f("block", brass, u, y - 0.008, v - 0.055, half * 2, 0.013, 0.1);
  for (const side of [-1, 1]) {
    const x = u + side * half;
    f("block", dark, x, y, v, 0.16, 2.31, 0.23);
    if (sliding) {
      const u = x + (side * half) / 2;
      f("block", dark, u, y, v - 0.19, half, 2.31, 0.093);
      f("block", 0x7b9699, u, y + 0.129, v - 0.19, half - 0.13, 2.078, 0.107, "glass");
      f("block", brass, x + side * 0.16, y + 0.78, v - 0.271, 0.056, 0.73, 0.056);
      continue;
    }
    f("block", dark, x, y, v - 0.565, 0.12, 2.31, 1.13);
    f("block", 0x7b9699, x, y + 0.129, v - 0.56, 0.13, 2.078, 0.99, "glass");
    f("block", brass, x - side * 0.087, y + 0.78, v - 0.962, 0.056, 0.73, 0.056);
    for (const top of [0.78, 1.47])
      f("block", brass, x - side * 0.05, y + top, v - 0.962, 0.125, 0.043, 0.044);
  }
}

// The exterior close-up shows pale mortar against the orange brick.
// Use the existing brick texture and lighten its joints at the jamb faces.
export function residenceEntryBrick(
  base: MeshLambertMaterial,
  west: number,
  door: number,
  opening: number,
) {
  const material = base.clone();
  material.name = "residenceEntryBrick";
  material.onBeforeRender = () => preparePaint(base);
  material.customProgramCacheKey = () => "residence-entry-brick";
  const entrance = new Vector3(west, door, opening);
  const point = "varying vec4 vEntryBrick;\n";
  material.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer);
    shader.uniforms.entryBrick = { value: entrance };
    shader.vertexShader =
      point +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        #include <project_vertex>
        vec4 brickPoint = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          brickPoint = instanceMatrix * brickPoint;
        #endif
        vEntryBrick = vec4(brickPoint.xyz, normal.x);
        `,
      );
    shader.fragmentShader =
      point +
      "uniform vec3 entryBrick;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        #include <map_fragment>
        #ifdef USE_MAP
          float exterior = step(vEntryBrick.w, -0.9)
            * (1.0 - step(0.001, abs(vEntryBrick.x - entryBrick.x)));
          float fromJamb = abs(vEntryBrick.z - entryBrick.y) - entryBrick.z;
          float besideDoor = 1.0 - smoothstep(0.68, 0.9, fromJamb);
          float mortar = 1.0 - smoothstep(0.43, 0.69, sampledDiffuseColor.g);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.52, 0.43, 0.35),
            exterior * besideDoor * mortar * 0.82);
        #endif
        `,
      );
  };
  return material;
}

function residencePlinth(f: Facade, floor: number, width: number) {
  f("block", 0xbdbbb4, 0, floor - 0.133, 0.019, width, 0.43, 0.055, "stone");
  f("block", 0x939089, 0, floor + 0.297, 0.009, width, 0.011, 0.043, "stone");
  f("block", 0xc6c3bc, 0, floor + 0.308, 0.019, width, 0.414, 0.055, "stone");
  f("block", 0xd3d0c8, 0, floor + 0.722, 0.031, width, 0.059, 0.083, "stone");
}

// The north residence has red characters on four panes of a brass transom.
// Set the brass joinery behind the brick returns and leave both leaves open.
export function girlsResidenceEntry(
  f: Facade,
  floor: number,
  half: number,
  ceiling: number,
  { depth, mouth, pier }: { depth: number; mouth: number; pier: number },
) {
  const brass = 0xb99b5f;
  const soffit = floor + 2.31;
  const glassBottom = soffit + 0.064;
  const glassTop = ceiling - 0.06;
  const bay = half / 2;
  const front = -depth;
  // The photos show four door panels. Keep one folded leaf on either jamb
  // within the same longitudinal footprint, with the central span open.
  const leaf = 1.13 - depth;
  const leafCentre = front - leaf / 2;
  const pull = front - leaf + 0.168;
  f("block", brass, 0, floor - 0.008, front - 0.055, half * 2, 0.013, 0.1);
  // The visible red-brown tiles start just inside the glass line.
  f("block", 0xad715e, 0.42, floor - 0.006, front - 0.34, 0.9, 0.009, 0.47, "gallery");
  for (const y of [soffit, glassTop]) f("block", brass, 0, y, front, half * 2, 0.064, 0.16);
  for (const side of [-1, 1]) {
    const x = side * half;
    f("block", brass, x, floor, front, 0.16, ceiling - floor, 0.23);
    for (const v of [front - 0.09, front - leaf + 0.09])
      f("block", brass, x, floor, v, 0.12, 2.31, 0.18);
    for (const y of [floor, soffit - 0.064]) f("block", brass, x, y, leafCentre, 0.12, 0.064, leaf);
    f("block", 0x78928e, x, floor + 0.064, leafCentre, 0.04, 2.182, leaf - 0.358, "clear");
    f("block", brass, x - side * 0.087, floor + 0.78, pull, 0.056, 0.73, 0.056);
    for (const y of [floor + 0.78, floor + 1.47])
      f("block", brass, x - side * 0.05, y, pull, 0.125, 0.043, 0.044);

    const pierCentre = side * (mouth + pier / 2);
    f("block", 0xc8c6bf, pierCentre, floor + 0.781, 0.012, pier, ceiling - floor - 0.781, 0.04);
    residencePlinth(
      (s, c, u, y, v, w, h, d, m) => f(s, c, pierCentre + u, y, v, w, h, d, m),
      floor,
      pier,
    );
    residencePlinth(
      (s, c, u, y, v, w, h, d, m) =>
        f(s, c, side * (mouth - v), y, front / 2 + u, w, h, d, m, pi / 2),
      floor,
      depth,
    );
    const cheek = mouth - half - 0.07;
    residencePlinth(
      (s, c, u, y, v, w, h, d, m) =>
        f(s, c, side * (mouth - cheek / 2) + u, y, front + v, w, h, d, m),
      floor,
      cheek,
    );
  }
  for (const u of [-bay, 0, bay])
    f("block", brass, u, glassBottom, front, 0.05, glassTop - glassBottom, 0.107);
  for (let i = 0; i < 4; i++)
    f(
      "block",
      0x849c93,
      (i - 1.5) * bay,
      glassBottom,
      front,
      bay - 0.053,
      glassTop - glassBottom,
      0.046,
      "clear",
    );

  if (typeof document === "undefined") return;
  const lettering = label(672, 112, (ink, w, h) => {
    ink.fillStyle = "#b63a27";
    ink.font = "700 88px PingFang SC, Microsoft YaHei, SimHei, sans-serif";
    ink.textAlign = "center";
    ink.textBaseline = "middle";
    for (const [i, glyph] of [..."女生公寓"].entries())
      ink.fillText(glyph, ((i + 0.5) * w) / 4, h * 0.52);
  });
  lettering.alphaTest = 0.42;
  f(
    "block",
    0xffffff,
    0,
    glassBottom,
    front + 0.028,
    half * 2,
    glassTop - glassBottom,
    0.006,
    lettering,
  );
}
