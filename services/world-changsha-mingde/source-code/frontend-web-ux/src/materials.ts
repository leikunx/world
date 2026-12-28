import { originalPlan } from "./edition";
import * as T from "three";
import { seeded } from "./site";
import { pavements } from "./pavement";
export { configurePaving } from "./pavement";
type Pen = CanvasRenderingContext2D;
type Painter = (ctx: Pen, w: number, h: number) => void;

function texture(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function paint(width: number, height: number, draw: Painter) {
  const map = texture(width, height);
  draw(map.image.getContext("2d")!, width, height);
  return map;
}

// Opaque faces can cast shadows without reading their colours. Reserve
// the final map for shader compilation and paint it once, before it is
// sampled. Keep alpha-tested foliage and editable signs on the eager path.
const pending = new WeakMap<T.Material, () => void>();
function onFirstDraw<M extends T.Material>(mat: M, map: T.CanvasTexture, draw: Painter) {
  const original = mat.onBeforeRender;
  const finish = () => {
    const canvas = map.image;
    draw(canvas.getContext("2d")!, canvas.width, canvas.height);
    map.needsUpdate = true;
    mat.onBeforeRender = original;
    pending.delete(mat);
  };
  pending.set(mat, finish);
  mat.onBeforeRender = finish;
  return mat;
}
// CAD plates sample the paint on the CPU without a WebGL draw call.
export function preparePaint(material: T.Material) {
  pending.get(material)?.();
}
// Paint only visible opaque surfaces while the GPU links the first
// programs. A later turn can still prepare a missing material on demand.
export function paintVisible(scene: T.Scene, camera: T.Camera) {
  const frustum = new T.Frustum();
  camera.updateMatrixWorld();
  scene.updateMatrixWorld();
  frustum.setFromProjectionMatrix(
    new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  scene.traverseVisible((node) => {
    if (!(node instanceof T.Mesh) || Array.isArray(node.material)) return;
    const draw = pending.get(node.material);
    if (draw && frustum.intersectsObject(node)) draw();
  });
}
export function label(width: number, height: number, draw: Painter, lit = true) {
  const map = texture(width, height);
  return onFirstDraw(decal(map, lit), map, draw);
}
export function decal(map: T.Texture, lit = true) {
  const mat = lit ? new T.MeshLambertMaterial({ map }) : new T.MeshBasicMaterial({ map });
  mat.name = "decal";
  return mat;
}
export function inscription(
  words: string,
  bg: string,
  fg: string,
  size = 182,
  style = "STKaiti, Kaiti SC, KaiTi, STSong, serif",
) {
  return label(Math.max(256, words.length * size), 256, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold " + Math.min(size * 0.88, 212) + "px " + style;
    ctx.shadowColor = "#140d08a0";
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 5;
    ctx.fillStyle = fg;
    const a = Array.from(words);
    for (let i = 0; i < a.length; i++) ctx.fillText(a[i]!, (w * (i + 0.5)) / a.length, h * 0.53);
  });
}
// The same seeded variation belongs to all three channels. Keep alpha
// intact and let ImageData clamp each result, including the highlights.
export function grain(ctx: Pen, w: number, h: number, rnd: () => number, amount: number) {
  const pixels = ctx.getImageData(0, 0, w, h);
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const d = (rnd() - 0.5) * amount;
    data[i] = data[i]! + d;
    data[i + 1] = data[i + 1]! + d;
    data[i + 2] = data[i + 2]! + d;
  }
  ctx.putImageData(pixels, 0, 0);
}
export function tiled(
  name: string,
  metres: number,
  draw: (c: Pen, r: () => number) => void,
  amount = 22,
) {
  const rnd = seeded(23001 + name.length);
  const map = texture(256, 256);
  const tile: Painter = (ctx, w, h) => {
    ctx.fillStyle = "#f6f6f6";
    ctx.fillRect(0, 0, w, h);
    draw(ctx, rnd);
    grain(ctx, w, h, rnd, amount);
  };
  map.wrapS = map.wrapT = T.RepeatWrapping;
  const mat = new T.MeshLambertMaterial({ map });
  mat.name = name;
  mat.customProgramCacheKey = () => "mingde-planar";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.tileSize = { value: metres };
    shader.vertexShader =
      "uniform float tileSize;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
  #include <uv_vertex>
  vec4 localPosition = vec4(position, 1.0);
  vec3 direction = normal;
  #ifdef USE_INSTANCING
    localPosition = instanceMatrix * localPosition;
    // Correct for non-uniform dimensions before choosing the dominant plane.
    mat3 axesMatrix = mat3(instanceMatrix);
    vec3 squareScale = vec3(dot(axesMatrix[0],axesMatrix[0]), dot(axesMatrix[1],axesMatrix[1]), dot(axesMatrix[2],axesMatrix[2]));
    direction = normalize(axesMatrix * (normal / max(squareScale,vec3(1e-12))));
  #endif
  // Keep UVs anchored in the campus grid when reviewing a rotated building.
  vec3 coord = localPosition.xyz;
  vec3 axes = abs(direction);
  vMapUv = (axes.y > max(axes.x,axes.z) ? coord.xz : (axes.x > axes.z ? coord.zy : coord.xy)) / tileSize;
  `,
      );
  };
  return onFirstDraw(mat, map, tile);
}
function paving(rows: number, cols: number, stagger: boolean, base = 222, variation = 29) {
  return (ctx: Pen, r: () => number) => {
    ctx.fillStyle = "#b6b1a9";
    ctx.fillRect(0, 0, 256, 256);
    const w = 256 / cols,
      h = 256 / rows;
    for (let j = 0; j < rows; j++)
      for (let i = -1; i < cols; i++) {
        const v = base + r() * variation,
          x = (i + (stagger && j % 2 ? 0.5 : 0)) * w,
          y = j * h;
        ctx.fillStyle = "rgb(" + v + "," + v + "," + (v - 1) + ")";
        ctx.fillRect(x + 1, y + 1, w - 1.1, h - 1.3);
        ctx.fillStyle = "#ffffff82";
        ctx.fillRect(x + 1, y + 1, w - 2, 1);
      }
  };
}
// A pane is a single thin, closed Sculta solid. The outward faces are
// sufficient from either side. Depth writing would hide the far window.
// Use the same sky/ground split as the hemisphere light without a cube pass.
function reflections(mat: T.MeshPhongMaterial, inside: boolean, smoked = false) {
  mat.name = "glass";
  mat.customProgramCacheKey = () =>
    smoked ? "mingde-arts-glass" : inside ? "mingde-casement" : "mingde-glass";
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      vec3 sight = normalize(vViewPosition);
      vec3 reflected = inverseTransformDirection(reflect(-sight, normal), viewMatrix);
      float incidence = clamp(dot(sight,normal),0.,1.);
      float rim = pow(1. - incidence, 4.);
      float horizon = smoothstep(-0.12,0.16,reflected.y);
      float sunset = smoothstep(0.002,0.022,emissive.r);
      vec3 sky = mix(vec3(0.58,0.78,0.93),vec3(0.09,0.36,0.69),clamp(1.3*reflected.y,0.,1.));
      sky = mix(sky, mix(vec3(0.91,0.53,0.25),vec3(0.15,0.17,0.29),clamp(1.65*reflected.y,0.,1.)), sunset);
      vec3 glow = mix(vec3(.12,.155,.14),sky,horizon);
      outgoingLight=mix(outgoingLight,glow,${inside ? "0.36+0.53*rim" : "0.08+0.45*rim"});
      ${
        smoked
          ? `
         // Foyer glass stays darker head-on and picks up more of the
         // sky toward the edges of the curved facade.
         vec3 lawn = mix(vec3(.21,.195,.157),vec3(.052,.071,.045),smoothstep(-.25,-.03,reflected.y));
         vec3 outdoors = mix(lawn,sky*.63,horizon);
         outgoingLight = mix(outgoingLight*.26,outdoors,.16+.66*rim);
         diffuseColor.a = .59+.11*horizon+.24*rim;
      `
          : inside
            ? "diffuseColor.a = 0.13 + 0.13*horizon + 0.59*rim;"
            : ""
      }
      #include <opaque_fragment>
    `,
    );
  };
  return mat;
}

export function surfaces() {
  const plain = new T.MeshLambertMaterial();
  plain.name = "plain";
  const bronze = new T.MeshLambertMaterial();
  bronze.name = "bronze";
  // The heavy engraving maps arrive with the lake, after the wall is solid.
  const wallCast = new T.MeshLambertMaterial({ name: "wallCast" });
  const wallStone = new T.MeshLambertMaterial({ name: "wallStone" });
  const glass = new T.MeshPhongMaterial({
    map: paint(128, 256, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#657b86");
      grad.addColorStop(0.11, "#c6dce4");
      grad.addColorStop(0.54, "#9bb5c7");
      grad.addColorStop(0.7, "#82959b");
      grad.addColorStop(0.78, "#7f9094");
      grad.addColorStop(1, "#465158");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ffffff33";
      ctx.fillRect(0, 0, 14, 256);
      ctx.fillRect(110, 0, 6, 256);
      ctx.fillStyle = "#1c323d4c";
      ctx.fillRect(0, 0, 4, 256);
      ctx.fillRect(0, 0, 128, 9);
      // Edge reflections and pleats sit below the high transom. Their
      // contrast falls off towards the clear centre of each pane.
      for (let x = 0; x < w; x++) {
        const depth = Math.max(0, 1 - Math.min(x / 39, (w - x) / 27));
        const fold = 0.5 + 0.5 * Math.cos(x * 0.89 + Math.sin(x * 0.51));
        ctx.fillStyle = "rgba(254,247,223," + depth * (0.07 + 0.46 * fold) + ")";
        ctx.fillRect(x, 61, 1, 193);
      }
      const shade = ctx.createLinearGradient(0, 0, w, 0);
      shade.addColorStop(0, "#140f096f");
      shade.addColorStop(0.061, "#1b181200");
      shade.addColorStop(0.38, "#fffbe423");
      shade.addColorStop(0.43, "#fffbe404");
      shade.addColorStop(0.91, "#fffbe40a");
      shade.addColorStop(1, "#1920256a");
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
    }),
    specular: 0x647d8b,
    shininess: 17,
  });
  reflections(glass, false);
  const clear = reflections(
    new T.MeshPhongMaterial({
      specular: 0xa2abae,
      shininess: 74,
      transparent: true,
      depthWrite: false,
      opacity: 0.22,
    }),
    true,
  );
  const leaves = new T.MeshLambertMaterial({
    map: originalPlan
      ? paint(256, 256, (p, w, h) => {
          const r = seeded(8168);
          p.translate(w * 0.5, h * 0.5);
          for (let branch = 0; branch < 54; branch++) {
            p.save();
            p.rotate(r() * Math.PI * 2);
            const len = 38 + r() * 74;
            p.strokeStyle = "#6e754d";
            p.lineWidth = 1.7;
            p.beginPath();
            p.moveTo(0, 0);
            p.quadraticCurveTo(10, 30, 0, len);
            p.stroke();
            for (let j = 0; j < 12; j++) {
              p.save();
              p.translate((r() - 0.5) * 23, len * (0.32 + r() * 0.66));
              p.rotate((j % 2 ? 1 : -1) * (0.55 + r() * 1.7));
              const value = 129 + r() * 118;
              p.fillStyle = "rgb(" + value + "," + (value + 9) + "," + value * 0.85 + ")";
              p.beginPath();
              p.ellipse(0, 0, 3 + r() * 3, 8 + r() * 9, 0, 0, Math.PI * 2);
              p.fill();
              p.restore();
            }
            p.restore();
          }
        })
      : foliageTexture(),
    alphaTest: 0.35,
    side: T.DoubleSide,
  });
  leaves.name = "leaves";
  leaves.forceSinglePass = true;
  leaves.emissive.setHex(0x131a06);
  if (!originalPlan) {
    // A little light passes through the blade. Keep the back-lit sprays
    // from cutting sharp bright lines through a shaded crown.
    leaves.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        "outgoingLight = mix(outgoingLight,diffuseColor.rgb * .6,.235);\n#include <opaque_fragment>",
      );
    };
  }
  const shadow = new T.MeshBasicMaterial({
    map: paint(64, 64, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "#301e0f96");
      grad.addColorStop(0.48, "#382c183c");
      grad.addColorStop(1, "#382c1800");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }),
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  shadow.name = "shadow";
  const water = new T.MeshPhongMaterial({ specular: 0xdaf0f0, shininess: 55 });
  water.name = "water";
  const mark = new T.MeshLambertMaterial();
  mark.name = "mark";
  const lantern = new T.MeshLambertMaterial();
  lantern.name = "lantern";
  return {
    bronze,
    wallCast,
    wallStone,
    plain,
    glass,
    clear,
    foyerPane: reflections(
      new T.MeshPhongMaterial({
        specular: 0xa3b1b6,
        shininess: 78,
        transparent: true,
        depthWrite: false,
        opacity: 0.59,
      }),
      true,
      true,
    ),
    mark,
    leaves,
    shadow,
    water,
    lantern,
    lacquer: tiled(
      "lacquer",
      4.08,
      (p, r) => {
        for (let i = 0; i < 96; i++) {
          const x = r() * 256;
          p.fillStyle = i % 3 ? "#f4ebd60c" : "#441e2108";
          p.fillRect(x, 0, 1 + r() * 2.6, 256);
        }
        for (let i = 0; i < 4; i++) {
          p.fillStyle = "#2c100d26";
          p.fillRect(0, i * 64, 256, 1);
        }
      },
      7,
    ),
    bark: tiled(
      "bark",
      0.78,
      (p, r) => {
        for (let i = 0; i < 460; i++) {
          p.strokeStyle = r() > 0.55 ? "#36220b58" : "#faead98c";
          const x = 256 * r(),
            y = 256 * r(),
            d = r() * 74 + 6;
          p.lineWidth = 1 + r() * 3;
          p.beginPath();
          p.moveTo(x, y);
          p.quadraticCurveTo(x - 5, y + d * 0.4, x + 4, y + d);
          p.stroke();
        }
      },
      75,
    ),
    brick: tiled("brick", 1.92, paving(24, 8, true), 27),
    stone: tiled("stone", 2.4, paving(5, 4, false, 235, 12), 17),
    ...pavements(),
    grass: tiled(
      "grass",
      3.5,
      (p, r) => {
        for (let i = 0; i < 6600; i++) {
          p.fillStyle = r() > 0.5 ? "#82856561" : "#eef7c772";
          p.fillRect(r() * 256, r() * 256, 1 + r() * 2, r() * 6);
        }
      },
      68,
    ),
    roof: tiled(
      "roof",
      2.56,
      (p) => {
        for (let i = 0; i < 16; i++) {
          p.fillStyle = "#94999c";
          p.fillRect(i * 16, 0, 4, 256);
          p.fillStyle = "#666c71";
          p.fillRect(i * 16 + 4, 0, 1.5, 256);
          p.fillStyle = "#abaeb3";
          p.fillRect(0, i * 16, 256, 1);
        }
      },
      12,
    ),
  };
}
export type Finish = keyof ReturnType<typeof surfaces>;

function foliageTexture() {
  const size = 512;
  const map = texture(size, size);
  // Chromium's default raster backends can round the same transparent
  // leaf strokes differently. Use one raster path for the seeded texture.
  const pen = map.image.getContext("2d", { willReadFrequently: true })!;
  foliage(pen, size, size);
  return map;
}

// A spray is a bundle of arched twigs, with alternating, folded leaves.
// Coarser mip levels retain the masses and gaps between the tips. Up
// close, the two halves of a blade meet along a lighter central vein.
function foliage(p: Pen, w: number, h: number) {
  const rnd = seeded(8168);
  p.translate(w / 2, h / 2);
  const side = new Path2D();
  side.moveTo(0, 0);
  side.bezierCurveTo(-1.22, -0.24, -0.87, -0.72, 0, -1);
  side.quadraticCurveTo(-0.05, -0.5, 0, 0);
  const fold = new Path2D();
  fold.moveTo(0, 0);
  fold.bezierCurveTo(1.19, -0.26, 0.93, -0.53, 0, -1);
  fold.quadraticCurveTo(-0.05, -0.5, 0, 0);
  const colour = (v: number) =>
    "rgb(" + Math.round(v * 0.968) + "," + Math.round(v) + "," + Math.round(v * 0.894) + ")";
  for (let twig = 0; twig < 76; twig++) {
    p.save();
    p.rotate(twig * 2.399963 + rnd() * 0.36);
    const length = 64 + 141 * Math.sqrt(rnd());
    const bend = (rnd() - 0.5) * 46;
    const light = 0.84 + 0.24 * rnd();
    p.strokeStyle = "#87835b";
    p.lineWidth = 1.6;
    p.beginPath();
    p.moveTo(0, 0);
    p.quadraticCurveTo(bend, -length * 0.47, 0, -length);
    p.stroke();
    for (let n = 0; n < 18; n++) {
      const v = 0.14 + (n + rnd() * 0.4) * 0.05;
      const face = n % 2 === 0 ? -1 : 1;
      p.save();
      p.translate(2 * bend * v * (1 - v), -v * length);
      p.rotate(face * (0.54 + 0.76 * rnd()) + (bend * (1 - 2 * v)) / length);
      const span = 23 + rnd() * 20;
      p.scale(6 + rnd() * 7, span);
      const tone = light * (125 + v * 48 + 75 * rnd());
      p.fillStyle = colour(tone);
      p.fill(side);
      p.fillStyle = colour(tone * (0.72 + 0.33 * rnd()));
      p.fill(fold);
      p.lineWidth = 0.071;
      p.strokeStyle = "#e6edbb9e";
      p.beginPath();
      p.moveTo(0, 0.04);
      p.quadraticCurveTo(-0.046, -0.54, 0, -0.94);
      p.stroke();
      p.restore();
    }
    p.restore();
  }
}
