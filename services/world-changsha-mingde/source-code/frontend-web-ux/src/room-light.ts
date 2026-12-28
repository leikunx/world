import * as T from "three";
import { paint } from "./materials";
import type { Builder } from "./kit";
import { deskPlan, type Room } from "./desk-plan";
import { clearHeight } from "./school-plan";

const smooth = (x: number) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};

// Two diffuse banks along the spans of the ceiling lamps. These lights
// neither request shadow maps nor keep a still page rendering.
export function classroomLight(scene: T.Scene, low: boolean) {
  // Direct the broad cones downwards like the real opal diffusers. A point
  // source here shines back through its housing and burns out the soffit.
  const banks = Array.from({ length: low ? 1 : 2 }, () => {
    const light = new T.SpotLight(0xfffaf1, 0, 7, 1.49, 0.54, 1.8);
    light.target.position.set(0, -1, 0);
    light.add(light.target);
    scene.add(light);
    return light;
  });
  let active: Room | undefined;
  const fields = new Map<string, T.MeshBasicMaterial>();
  const shadow = (key: string, draw: (p: CanvasRenderingContext2D, n: number) => void) => {
    if (fields.has(key)) return fields.get(key)!;
    const map = paint(384, 384, draw);
    const mat = new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    mat.name = "shadow";
    fields.set(key, mat);
    return mat;
  };
  function vignette(p: CanvasRenderingContext2D, n: number) {
    for (let i = 0; i < 4; i++) {
      const edge = p.createLinearGradient(0, 0, 0, n * 0.135);
      edge.addColorStop(0, "#40261f6b");
      edge.addColorStop(0.12, "#462f2332");
      edge.addColorStop(0.54, "#50433911");
      edge.addColorStop(1, "#5f584400");
      p.fillStyle = edge;
      p.fillRect(0, 0, n, n * 0.135);
      p.translate(n, 0);
      p.rotate(Math.PI / 2);
    }
  }
  const ceiling = shadow("soffit", (p, n) => {
    vignette(p, n);
    // A soft return on the slab above each of the nine hanging fittings.
    // Share their normalized grid with the furniture, at no extra draw cost.
    for (const i of [-1, 0, 1]) {
      for (const j of [-1, 0, 1]) {
        p.save();
        p.translate(n * (0.5 + 0.29 * i), n * (0.5 + 0.32 * j));
        p.scale(1.45, 1);
        const falloff = p.createRadialGradient(0, 0, 0, 0, 0, n * 0.124);
        falloff.addColorStop(0, "#fff9e750");
        falloff.addColorStop(0.55, "#fff6d81d");
        falloff.addColorStop(1, "#fff8ed00");
        p.fillStyle = falloff;
        p.fillRect(-n / 8, -n / 8, n / 4, n / 4);
        p.restore();
      }
    }
  });
  function contacts(b: Builder, r: Room) {
    const w = r.right - r.left,
      d = r.back - r.front,
      mx = (r.right + r.left) / 2,
      mz = (r.front + r.back) / 2;
    const field = shadow(w.toFixed(3) + "/" + d.toFixed(3) + "/" + (r.fitOut ?? ""), (p, n) => {
      vignette(p, n);
      const { banks, start, end, xs, platform, storage, equipment } = deskPlan(r);
      function patch(x: number, z: number, a: number, c: number, blur: number, color: string) {
        p.shadowColor = color;
        p.fillStyle = color;
        p.shadowBlur = blur;
        p.fillRect(
          (n * (x - a / 2 - r.left)) / w,
          (n * (z - c / 2 - r.front)) / d,
          (n * a) / w,
          (n * c) / d,
        );
      }
      for (const bank of banks) {
        patch((start + end) / 2, bank.z, end - start, bank.width, 16, "#412c172c");
        for (const x of xs) patch(x + 0.161, bank.z, 0.44, bank.width, 6, "#27190724");
      }
      for (const { x, z, w, d } of equipment ? [equipment] : [platform, storage])
        patch(x, z, w, d, 9, "#341b0a90");
    });
    b.add("panel", 0xffffff, mx, r.y + 0.001, mz, w, 0.001, d, 0, field);
    b.add("panel", 0xffffff, mx, r.y + clearHeight - 0.003, mz, w, 0.001, d, 0, ceiling);
    for (const sign of [-1, 1]) {
      // Short shadow cast by each exposed beam. Avoid painting over windows.
      const x = mx + sign * w * 0.242;
      b.box(0xf4f2e9, x, r.y + clearHeight - 0.178, mz, 0.235, 0.179, d);
      b.box(0xe3e1d6, x, r.y + clearHeight - 0.155, mz, 0.285, 0.154, d);
    }
  }
  function illuminate(r: Room | undefined, x: number, z: number, y: number, dusk: boolean) {
    const changed = active !== r;
    active = r;
    for (const [i, l] of banks.entries()) {
      if (!r) {
        l.intensity = 0;
        continue;
      }
      const { left, right, front, back } = r;
      const fade =
        smooth(1 - Math.max(0, left - x, x - right, front - z, z - back) / 3.4) *
        smooth(1 - Math.abs(r.y - y) / 1.9);
      l.color.setHex(dusk ? 0xfff2db : 0xfffaf1);
      l.intensity = fade * (low ? 1.43 : 1) * (dusk ? 9.5 : 5.4);
      if (changed)
        l.position.set(
          left + (right - left) * (low ? 0.5 : i === 0 ? 0.26 : 0.745),
          r.y + 2.845,
          (front + back) / 2,
        );
    }
  }
  return { illuminate, contacts };
}
