import type * as T from "three";
import type { Mount } from "./fixtures";
import type { meshPrimitives } from "./mesh";
import type { Vec } from "./planar";

export type Sign = {
  label: string;
  p: Vec;
  angle: number;
  width: number;
  height: number;
  dark: boolean;
};

export function createWorkshop<Part extends string>(
  Batch: ReturnType<typeof meshPrimitives>["Batch"],
  Group: typeof T.Group,
) {
  return class Workshop extends Batch {
    readonly mounts: Mount<Part>[] = [];
    readonly signs: Sign[] = [];
    part(part: Part, p: Vec, angle: number, color: number, size = 1, flip = false) {
      this.mounts.push({ part, p, angle, color, size, flip });
    }
    plaque(label: string, p: Vec, angle: number, width: number, height: number, dark = true) {
      const [x, y, z] = p;
      this.box(
        x + Math.sin(angle) * 0.055,
        y,
        z - Math.cos(angle) * 0.055,
        width + 0.062,
        height + 0.06,
        0.094,
        dark ? 0x271d19 : 0xe8dac4,
        angle,
      );
      this.signs.push({ label, p, angle, width, height, dark });
    }
    build(name: string, material: T.Material) {
      const group = new Group();
      group.name = name;
      if (this.count) group.add(this.finish(name + "-shell", material));
      group.userData.fixtures = { mounts: this.mounts, signs: this.signs };
      return group;
    }
  };
}

type Lettering = {
  resolution: number;
  background?: string;
  color: string;
  font?: string;
};

function paint({ label, width, height, dark }: Sign, style: Lettering) {
  const c = document.createElement("canvas");
  c.width = Math.round(style.resolution * Math.min(1, width / height));
  c.height = Math.round(style.resolution * Math.min(1, height / width));
  const g = c.getContext("2d")!,
    v = height > width;
  if (style.background !== undefined) {
    g.fillStyle = style.background;
    g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = dark ? "#bd8d49" : "#544438";
    g.lineWidth = 2;
    g.strokeRect(6, 6, c.width - 12, c.height - 12);
  }
  g.fillStyle = style.color;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font =
    "bold " +
    Math.min((v ? c.width : c.height) * 0.77, ((v ? c.height : c.width) * 0.89) / label.length) +
    "px " +
    (style.font ?? '"Kaiti SC",STKaiti,KaiTi,serif');
  Array.from(label).forEach((l, i) => {
    const t = 0.057 + (0.886 * (i + 0.5)) / label.length;
    g.fillText(l, c.width * (v ? 0.5 : t), c.height * (v ? t : 0.52));
  });
  return c;
}

export function createSignRenderer<S extends Sign>(
  T: Pick<typeof import("three"), "CanvasTexture" | "SRGBColorSpace" | "Mesh" | "PlaneGeometry">,
  options: {
    key(sign: S): string;
    style(sign: S): Lettering;
    material(sign: S, texture: T.CanvasTexture): T.Material;
  },
) {
  const cache = new Map<string, T.Material>();
  return function hangSigns(root: T.Group) {
    const fixtures = root.userData.fixtures as { signs: S[] } | undefined;
    if (!fixtures?.signs.length || root.userData.lettered) return;
    root.userData.lettered = true;
    for (const sign of fixtures.signs) {
      const key = options.key(sign);
      let mat = cache.get(key);
      if (!mat) {
        const texture = new T.CanvasTexture(paint(sign, options.style(sign)));
        texture.colorSpace = T.SRGBColorSpace;
        texture.anisotropy = 4;
        mat = options.material(sign, texture);
        cache.set(key, mat);
      }
      const mesh = new T.Mesh(new T.PlaneGeometry(sign.width, sign.height), mat);
      mesh.name = sign.label;
      mesh.position.set(...sign.p);
      mesh.rotation.y = -sign.angle;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  };
}
