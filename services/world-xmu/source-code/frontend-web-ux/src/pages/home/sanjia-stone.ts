import * as T from "three";
import { type Campus, ridge } from "./campus";
import { noise } from "./noise";

// Hand-drawn stroke boundaries in one coordinate frame. The reference is
// dataset 334, A080, wahaha2003's 700 × 466 plaza photograph (2018-03-27).
// The colour mask is drawn from these outlines without photograph pixels.
// prettier-ignore
export const sanjiaLettering = [
  {
    character: "三",
    rings: [
      [178, 174, 186, 170, 189, 171, 189, 174, 185, 177, 177, 177],
      [175, 184, 181, 181, 188, 180, 189, 183, 185, 188, 178, 188],
      [170, 198, 180, 194, 192, 192, 195, 194, 194, 197, 182, 199, 167, 201],
    ],
  },
  {
    character: "家",
    rings: [
      [218, 165, 221, 166, 223, 170, 223, 175, 219, 177, 220, 172],
      [205, 172, 208, 174, 206, 180, 203, 184, 203, 182],
      [207, 176, 216, 175, 231, 171, 236, 171, 237, 174, 234, 178, 227, 179, 232, 175, 218, 178, 208, 179],
      [208, 187, 214, 185, 219, 181, 221, 183, 220, 186, 216, 190, 210, 191],
      [217, 188, 218, 191, 212, 195, 210, 197, 211, 201, 208, 207, 203, 215, 200, 216, 201, 213, 206, 206, 208, 198, 205, 200, 202, 206, 199, 209, 203, 201, 207, 193],
      [226, 188, 230, 186, 230, 189, 223, 194, 219, 195],
      [215, 194, 216, 196, 212, 202, 208, 208, 204, 212, 205, 208, 211, 198],
      [217, 200, 223, 202, 228, 206, 231, 210, 227, 211, 222, 206, 215, 203],
    ],
  },
  {
    character: "村",
    rings: [
      [248, 175, 253, 171, 255, 173, 252, 179, 250, 184, 249, 190, 246, 196, 243, 206, 239, 213, 239, 205, 244, 195, 247, 185],
      [248, 182, 250, 185, 246, 189, 239, 191, 233, 192, 235, 189, 241, 187],
      [245, 191, 245, 194, 241, 199, 235, 202, 233, 201, 236, 197, 240, 193],
      [247, 192, 253, 195, 255, 199, 253, 200, 249, 198],
      [256, 186, 264, 183, 273, 180, 275, 181, 271, 185, 262, 187],
      [266, 169, 269, 170, 271, 174, 268, 180, 265, 193, 262, 206, 258, 215, 255, 216, 253, 210, 257, 211, 260, 203, 262, 191, 266, 177],
      [252, 192, 254, 194, 256, 198, 255, 201, 252, 199, 250, 195],
    ],
  },
  {
    character: "學",
    rings: [
      [284, 176, 286, 176, 286, 180, 283, 189, 282, 194, 279, 195, 280, 188],
      [287, 177, 291, 175, 292, 177, 288, 180, 283, 182, 283, 180],
      [285, 184, 291, 181, 292, 182, 290, 185, 284, 188],
      [297, 168, 299, 170, 298, 176, 294, 183, 290, 188, 289, 185, 294, 178],
      [290, 177, 292, 176, 297, 181, 298, 185, 295, 184],
      [300, 176, 304, 172, 307, 174, 306, 179, 302, 188, 298, 192, 299, 188, 303, 178],
      [294, 190, 298, 187, 303, 187, 302, 190, 296, 191],
      [278, 190, 280, 192, 280, 197, 277, 202, 276, 199],
      [281, 195, 291, 194, 300, 191, 305, 191, 308, 194, 304, 197, 302, 197, 303, 194, 295, 197, 282, 198],
      [296, 195, 298, 197, 295, 201, 289, 205, 290, 208, 288, 214, 283, 219, 280, 219, 282, 215, 286, 212, 288, 206, 286, 204, 291, 201],
      [283, 207, 289, 205, 302, 204, 304, 206, 302, 208, 290, 208, 281, 209],
    ],
  },
  {
    character: "生",
    rings: [
      [319, 190, 322, 189, 325, 192, 329, 191, 338, 187, 341, 183, 342, 184, 342, 188, 338, 192, 330, 195, 323, 195],
      [336, 173, 339, 174, 339, 178, 337, 185, 334, 195, 330, 205, 326, 212, 322, 213, 323, 208, 327, 201, 330, 192, 334, 180],
      [323, 201, 328, 201, 336, 197, 339, 198, 336, 202, 328, 205, 323, 204],
      [319, 214, 324, 212, 331, 211, 336, 212, 332, 215, 322, 217],
    ],
  },
  {
    character: "廣",
    rings: [
      [381, 172, 383, 173, 385, 176, 382, 178, 379, 174],
      [367, 182, 375, 180, 388, 176, 396, 176, 398, 177, 395, 180, 384, 182, 372, 185],
      [376, 182, 379, 183, 376, 190, 368, 200, 359, 209, 351, 220, 343, 229, 339, 230, 339, 226, 345, 222, 354, 213, 365, 201, 372, 191],
      [371, 195, 378, 193, 388, 190, 391, 191, 389, 194, 382, 196, 373, 198],
      [372, 190, 374, 191, 372, 197, 368, 202, 367, 200],
      [385, 182, 388, 184, 388, 188, 384, 193, 380, 197, 380, 194, 384, 189],
      [367, 201, 375, 199, 388, 197, 396, 197, 396, 199, 391, 201, 375, 205, 367, 204],
      [367, 206, 370, 207, 369, 213, 371, 218, 374, 220, 368, 220, 365, 218, 364, 213],
      [371, 206, 380, 204, 387, 203, 390, 206, 389, 213, 385, 219, 379, 222, 370, 221, 370, 218, 380, 218, 385, 214, 386, 207, 374, 209],
      [375, 203, 377, 202, 379, 205, 378, 210, 376, 219, 373, 218, 375, 211],
      [369, 212, 377, 210, 386, 210, 385, 213, 377, 214, 371, 215],
      [363, 220, 367, 221, 366, 226, 362, 231, 359, 229],
      [382, 221, 385, 221, 387, 225, 388, 233, 386, 235, 383, 229],
    ],
  },
  {
    character: "場",
    rings: [
      [422, 181, 425, 182, 426, 187, 424, 192, 421, 202, 417, 211, 412, 220, 409, 224, 406, 223, 408, 218, 413, 210, 417, 203, 421, 191],
      [411, 197, 420, 194, 428, 192, 430, 193, 428, 196, 420, 199, 412, 200],
      [410, 209, 418, 208, 425, 206, 431, 202, 431, 205, 424, 211, 412, 213],
      [438, 185, 441, 186, 441, 192, 438, 198, 434, 204, 432, 203, 436, 195],
      [440, 185, 446, 184, 449, 187, 449, 192, 444, 202, 439, 207, 435, 208, 436, 204, 441, 198, 445, 188, 440, 189],
      [438, 194, 443, 192, 445, 194, 442, 197, 436, 198],
      [432, 207, 440, 205, 447, 204, 450, 206, 449, 208, 442, 210, 433, 211],
      [437, 209, 440, 209, 439, 214, 433, 218, 423, 222, 422, 219, 430, 215],
      [434, 218, 439, 214, 447, 214, 451, 217, 452, 221, 449, 229, 444, 235, 437, 237, 431, 234, 430, 230, 433, 229, 436, 233, 442, 232, 447, 226, 449, 220, 445, 218, 438, 220],
      [441, 218, 444, 219, 443, 223, 437, 228, 432, 230, 432, 227, 437, 224],
    ],
  },
] as const;

export const sanjiaInkField = {
  left: 158,
  top: 162,
  width: 300,
  height: 81,
  span: 2.78,
  rise: 0.75,
  y: 0.39,
};
export const sanjiaStonePlacement = { x: -484.6, z: -100.8, yaw: -1.49 };
const radii = [1.82, 1.11, 0.92] as const;
const stoneColor = "#a3a49d";
let stone: T.BufferGeometry | undefined;

export function drawSanjiaStone(c: Campus) {
  if (c.scene.userData.recordLot) c.add(ridge, 0, 0.72, 0, ...radii, "#978f83");
  else if (!c.lot) {
    if (!stone) {
      stone = ridge.clone();
      // BufferGeometry.clone shares userData with the original ridge in r187.
      stone.userData = { finish: stoneMaterial() };
    }
    c.add(stone, 0, 0.72, 0, ...radii, stoneColor);
  }
  c.solid(0, 0, 3.42, 1.68, 1.83);
}

// The campus export stores the original stone as a singleton ridge batch.
// Its terrain-graded vertical position and instance transform stay intact.
export function sanjiaStoneFinish(mesh: T.InstancedMesh): T.MeshLambertMaterial | undefined {
  if (mesh.userData.kind !== "ridge" || mesh.count !== 1) return;
  const matrix = mesh.instanceMatrix.array;
  const { x, z, yaw } = sanjiaStonePlacement;
  if (
    Math.abs(matrix[12]! - x) < 0.003 &&
    Math.abs(matrix[14]! - z) < 0.003 &&
    Math.abs(Math.atan2(matrix[8]!, matrix[10]!) - yaw) < 0.003
  )
    return stoneMaterial();
}

function drawInk() {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 208;
  const context = canvas.getContext("2d")!;
  context.scale(canvas.width / sanjiaInkField.width, canvas.height / sanjiaInkField.height);
  context.translate(-sanjiaInkField.left, -sanjiaInkField.top);
  context.fillStyle = "#fff";
  for (const { rings } of sanjiaLettering) {
    for (const ring of rings) {
      context.beginPath();
      for (let i = 0; i < ring.length; i += 2) {
        const prev = (i + ring.length - 2) % ring.length;
        const next = (i + 2) % ring.length;
        const x = ring[i]!,
          y = ring[i + 1]!;
        const startX = x + (ring[prev]! - x) * 0.18;
        const startY = y + (ring[prev + 1]! - y) * 0.18;
        if (i === 0) context.moveTo(startX, startY);
        else context.lineTo(startX, startY);
        context.quadraticCurveTo(
          x,
          y,
          x + (ring[next]! - x) * 0.18,
          y + (ring[next + 1]! - y) * 0.18,
        );
      }
      context.closePath();
      context.fill();
    }
  }
  return new T.CanvasTexture(canvas);
}

function stoneMaterial() {
  const material = new T.MeshLambertMaterial({ color: stoneColor });
  const ink = { value: null as T.CanvasTexture | null };
  const pigment = new T.Color("#a03034");
  material.name = "Sanjia mottled stone";
  material.onBeforeRender = () => {
    ink.value ??= drawInk();
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sanjiaInk = ink;
    shader.uniforms.sanjiaGrain = { value: noise };
    shader.uniforms.sanjiaPigment = { value: pigment };
    shader.uniforms.sanjiaMap = {
      value: new T.Vector3(sanjiaInkField.span, sanjiaInkField.rise, sanjiaInkField.y),
    };
    shader.uniforms.sanjiaScale = { value: new T.Vector3(...radii) };
    shader.vertexShader =
      "varying vec3 sanjiaSurface;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n sanjiaSurface = transformed;",
      );
    shader.fragmentShader =
      `varying vec3 sanjiaSurface;
       uniform sampler2D sanjiaInk, sanjiaGrain;
       uniform vec3 sanjiaPigment, sanjiaMap, sanjiaScale;
       float sanjiaSample(vec3 p, vec3 weight) {
         return dot(weight, vec3(texture2D(sanjiaGrain, p.yz).r,
                                 texture2D(sanjiaGrain, p.xz).r,
                                 texture2D(sanjiaGrain, p.xy).r));
       }\n` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         vec3 p = sanjiaSurface * sanjiaScale;
         vec3 weight = pow(abs(normalize(sanjiaSurface / sanjiaScale)), vec3(3.0));
         weight /= weight.x + weight.y + weight.z;
         float mottling = sanjiaSample(p * 0.023, weight);
         float grain = sanjiaSample(p * 0.132, weight);
         float speck = sanjiaSample(p * 0.425, weight);
         float chips = smoothstep(0.29, 0.68, 0.64 * speck + 0.36 * grain);
         vec3 stone = diffuse * (0.59 + 0.27 * mottling + 0.44 * chips);
         stone *= mix(vec3(0.86, 0.95, 1.0), vec3(1.10, 1.03, 0.95), mottling);
         vec2 uv = vec2(p.x, p.y - sanjiaMap.z) / sanjiaMap.xy + 0.5;
         float red = texture2D(sanjiaInk, uv).a * step(0.1, sanjiaSurface.z);
         diffuseColor.rgb = mix(stone, sanjiaPigment * (0.78 + 0.28 * grain), red);
        `,
      );
  };
  return material;
}
