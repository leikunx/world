// Test-only object ID pass. Each instance is identified by its actual transform,
// not by assigning a screen region to the nearest tree. Retain opaque occluders,
// branch depth and the original alpha cutouts. No copies of reference media.
import * as T from "three";
import { tree } from "../src/grove";
import { photoTrees } from "../src/plantings";
import { rows } from "../src/sports-canopy";
import { earlyBend } from "../src/edition";
function key(x, y, z) {
  return [x, y, z].map(Math.fround).join(",");
}
function members(low) {
  const owners = new Map();
  const entries = photoTrees.filter(({ plot }) =>
    earlyBend ? ["bend", "verge", "straight"].includes(plot) : Object.hasOwn(rows, plot),
  );
  for (const [i, t] of entries.entries()) {
    tree(
      {
        low,
        beam() {},
        box() {},
        add(shape, color, x, y, z, w, h, d) {
          // Ignore the low clipped shrubs on the lips of the tree wells.
          if (shape !== "sprig" || d !== 0.24) return;
          const k = key(x, y + h / 2, z);
          if (owners.has(k)) throw Error("Duplicate instance " + k);
          owners.set(k, i + 1);
        },
      },
      t,
    );
  }
  return { owners, entries };
}

export function visibleCrowns(scene, camera, renderer, low, w, h) {
  const { owners, entries } = members(low);
  const identities = entries.map((t) => ({
    id: t.plot + t.number,
    pixels: 0,
    x: 0,
    y: 0,
    box: [w, h, 0, 0],
  }));
  if (entries.length > 254) throw Error("Too many IDs");
  const restore = [],
    materials = new Map(),
    bg = scene.background;
  const target = new T.WebGLRenderTarget(w, h, { colorSpace: T.LinearSRGBColorSpace });
  const data = new Uint8Array(w * h * 4);
  try {
    scene.background = new T.Color(0);
    scene.traverseVisible((o) => {
      if (!o.material) return;
      const mat = o.material;
      if (!mat.depthWrite || Array.isArray(mat)) {
        restore.push(() => {
          o.visible = true;
        });
        o.visible = false;
        return;
      }
      const leaves = o.isInstancedMesh && o.name.includes(" · sprig · leaves");
      const id = [!!leaves, mat.side, mat.alphaTest, mat.alphaTest ? mat.map?.uuid : ""].join("-");
      if (!materials.has(id)) {
        const m = new T.MeshBasicMaterial({
          color: leaves ? 0xffffff : 0,
          side: mat.side,
          alphaTest: mat.alphaTest,
          map: mat.alphaTest ? mat.map : null,
          fog: false,
          toneMapped: false,
        });
        m.onBeforeCompile = (s) => {
          s.fragmentShader = s.fragmentShader.replace(
            "#include <map_fragment>",
            "#ifdef USE_MAP\ndiffuseColor.a *= texture2D(map, vMapUv).a;\n#endif",
          );
        };
        materials.set(id, m);
      }
      o.material = materials.get(id);
      restore.push(() => {
        o.material = mat;
      });
      if (leaves) {
        const old = o.instanceColor;
        o.instanceColor = old.clone();
        const m = new T.Matrix4(),
          c = new T.Color();
        for (let j = 0; j < o.count; j++) {
          o.getMatrixAt(j, m);
          const k = key(...m.elements.slice(12, 15));
          const number = owners.get(k) ?? 0;
          o.setColorAt(j, c.setRGB(number / 255, 0, 0));
          owners.delete(k);
        }
        restore.push(() => {
          o.instanceColor = old;
        });
      }
    });
    if (owners.size) throw Error("Missing " + owners.size + " leaf transforms");
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, w, h, data);
  } finally {
    renderer.setRenderTarget(null);
    restore.reverse().forEach((f) => f());
    scene.background = bg;
    for (const m of materials.values()) m.dispose();
    target.dispose();
  }
  for (let i = 0; i < w * h; i++) {
    const n = data[i * 4];
    if (!n) continue;
    const item = identities[n - 1];
    if (!item) throw Error("Unknown render ID " + n);
    const x = i % w,
      y = h - 1 - Math.floor(i / w);
    item.pixels++;
    item.x += x;
    item.y += y;
    item.box = [
      Math.min(item.box[0], x),
      Math.min(item.box[1], y),
      Math.max(item.box[2], x),
      Math.max(item.box[3], y),
    ];
  }
  return identities.map(({ id, pixels, x, y, box }) => ({
    id,
    pixels,
    center: pixels ? [x / pixels, y / pixels] : null,
    box: pixels ? box : null,
  }));
}
