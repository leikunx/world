import { expect, test } from "bun:test";
import sharp from "sharp";
import { Material } from "three";
import { preparePaint } from "../src/materials";
import { northLobbyGlyph } from "../src/north-lobby-finish";

type Glyph = Parameters<typeof northLobbyGlyph>[0];
type Transform = [scaleX: number, scaleY: number, offsetX: number, offsetY: number];

function paintedPaths(glyph: Glyph) {
  class RecordedPath {
    constructor(readonly path: string) {}
  }
  const originals = [
    Object.getOwnPropertyDescriptor(globalThis, "document"),
    Object.getOwnPropertyDescriptor(globalThis, "Path2D"),
  ];
  const brush: string[] = [];
  const pale: string[] = [];
  const stack: Transform[] = [];
  let transform: Transform = [1, 1, 0, 0];
  const context = {
    fillStyle: "" as string | object,
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    stroke() {},
    save() {
      stack.push([...transform]);
    },
    restore() {
      transform = stack.pop()!;
    },
    scale(x: number, y: number) {
      transform[0] *= x;
      transform[1] *= y;
    },
    translate(x: number, y: number) {
      transform[2] += x * transform[0];
      transform[3] += y * transform[1];
    },
    fill({ path }: RecordedPath) {
      const paths = typeof this.fillStyle === "string" ? pale : brush;
      const [sx, sy, tx, ty] = transform;
      paths.push(`<path transform="matrix(${sx} 0 0 ${sy} ${tx} ${ty})" d="${path}"/>`);
    },
  };
  const globals = {
    document: { createElement: () => ({ getContext: () => context }) },
    Path2D: RecordedPath,
  };
  try {
    for (const [name, value] of Object.entries(globals))
      Object.defineProperty(globalThis, name, { configurable: true, value });
    const material = northLobbyGlyph(glyph);
    expect(material).toBeInstanceOf(Material);
    if (material instanceof Material) preparePaint(material);
  } finally {
    for (const [i, name] of Object.keys(globals).entries()) {
      if (originals[i]) Object.defineProperty(globalThis, name, originals[i]!);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
  return { brush: brush.join(""), pale: pale.join("") };
}

// Compare the photographed face, with the smaller painted surface inset within it.
const size = 160;
const paintedX = (0.777 / 0.816) * size;
const paintedY = (0.75 / 0.81) * size;
const faceMatrix = `matrix(${paintedX / 256} 0 0 ${paintedY / 256} ${(size - paintedX) / 2} ${(size - paintedY) / 2})`;

function faceSvg(paths: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><g fill="white" transform="${faceMatrix}">${paths}</g></svg>`;
}

async function filledPixels(svg: string, width: number) {
  const pixels = await sharp(Buffer.from(svg)).resize(width, width).ensureAlpha().raw().toBuffer();
  return (x: number, y: number) => pixels[(y * width + x) * 4 + 3]! >= 128;
}

test("the painted north entrance glyphs keep their photographed outlines and read at forecourt distance", async () => {
  const reference = [
    {
      glyph: "四",
      bounds: [21, 57, 131, 126],
      ink: [
        [32, 90],
        [64, 90],
        [85, 90],
        [116, 90],
      ],
      wood: [
        [48, 90],
        [75, 90],
        [101, 90],
      ],
      farInk: [
        [4, 13],
        [9, 13],
        [13, 13],
        [18, 13],
      ],
      farWood: [
        [6, 13],
        [11, 13],
        [15, 13],
      ],
    },
    {
      glyph: "箴",
      bounds: [24, 14, 142, 151],
      minimumTopMargin: 13,
      ink: [
        [59, 37],
        [78, 24],
        [50, 34],
        [87, 27],
        [28, 133],
        [133, 148],
      ],
      wood: [
        [71, 33],
        [30, 139],
        [54, 126],
        [108, 140],
      ],
      farInk: [
        [7, 4],
        [13, 4],
        [4, 20],
        [21, 22],
      ],
      farWood: [
        [10, 4],
        [16, 20],
      ],
    },
    {
      glyph: "堂",
      bounds: [26, 15, 123, 143],
      minimumTopMargin: 13,
      minimumAspect: 0.73,
      ink: [
        [69, 20],
        [58, 75],
        [85, 75],
        [85, 87],
        [70, 92],
        [76, 106],
        [71, 119],
        [48, 135],
      ],
      wood: [
        [71, 75],
        [87, 93],
        [67, 99],
        [72, 99],
        [77, 99],
        [57, 121],
      ],
      farInk: [
        [9, 11],
        [13, 11],
        [12, 17],
        [7, 21],
        [15, 21],
      ],
      farWood: [
        [11, 12],
        [10, 12],
      ],
    },
  ] as const;
  for (const shape of reference) {
    const { glyph, bounds, ink, wood, farInk, farWood } = shape;
    const svg = faceSvg(paintedPaths(glyph).brush);
    const filled = await filledPixels(svg, size);
    const found = [size, size, 0, 0];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (!filled(x, y)) continue;
        found[0] = Math.min(found[0]!, x);
        found[1] = Math.min(found[1]!, y);
        found[2] = Math.max(found[2]!, x + 1);
        found[3] = Math.max(found[3]!, y + 1);
      }
    }
    for (const [i, edge] of bounds.entries())
      expect(Math.abs(found[i]! - edge), `${glyph} ink bounds ${found}`).toBeLessThanOrEqual(4);
    if ("minimumTopMargin" in shape)
      expect(found[1]!, `${glyph} top margin`).toBeGreaterThanOrEqual(shape.minimumTopMargin);
    if ("minimumAspect" in shape) {
      const width = found[2]! - found[0]!;
      const height = found[3]! - found[1]!;
      expect(width / height, `${glyph} width-to-height ratio`).toBeGreaterThanOrEqual(
        shape.minimumAspect,
      );
    }
    for (const [x, y] of ink) expect(filled(x, y), `${glyph} stroke at ${x},${y}`).toBeTrue();
    for (const [x, y] of wood) expect(filled(x, y), `${glyph} opening at ${x},${y}`).toBeFalse();

    // The frozen M005-01 frame projects each board to about 26 pixels.
    const farSize = 25;
    const farFilled = await filledPixels(svg, farSize);
    for (const [x, y] of farInk)
      expect(farFilled(x, y), `${glyph} far stroke at ${x},${y}`).toBeTrue();
    for (const [x, y] of farWood)
      expect(farFilled(x, y), `${glyph} far opening at ${x},${y}`).toBeFalse();
  }
});

test("堂 has a descending upper hook beside the three pale marks", async () => {
  const { brush, pale } = paintedPaths("堂");
  const [green, signature] = await Promise.all([
    filledPixels(faceSvg(brush), size),
    filledPixels(faceSvg(pale), size),
  ]);

  expect(green(61, 51), "the upper strokes join the cap").toBeTrue();
  expect(green(116, 54), "wood above the descending hook").toBeFalse();
  expect(green(114, 64), "angled hook").toBeTrue();
  expect(green(109, 68), "lower end of the hook").toBeTrue();

  expect(signature(143, 46), "wood above the first pale mark").toBeFalse();
  expect(signature(143, 53), "head of the first pale mark").toBeTrue();
  expect(signature(135, 62), "first pale downstroke").toBeTrue();
  expect(signature(143, 89), "second pale mark").toBeTrue();
  expect(signature(142, 112), "third pale mark").toBeTrue();
});
