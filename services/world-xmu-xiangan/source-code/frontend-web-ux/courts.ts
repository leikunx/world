import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { elevation } from "./elevation";

// XA14, approximate dimensions from the z19 orthographic map.
export function courts(model: T.Group) {
  for (const mesh of [...model.children])
    if (mesh.name.startsWith("XA14_Courts")) model.remove(mesh);
  const parts = new Map<string, T.BufferGeometry[]>();
  function add(c: string, g: T.BufferGeometry, overhead = false) {
    if (overhead) c += ":overhead";
    if (!parts.has(c)) parts.set(c, []);
    parts.get(c)!.push(g);
  }
  function box(c: string, x: number, z: number, w: number, d: number, y: number, h: number) {
    add(c, new T.BoxGeometry(w, h, d).translate(x, y + h / 2, z), y > 3);
  }
  const white = "f2f4ed",
    steel = "42666a";
  function lines(x: number, z: number, w: number, d: number, width: number) {
    for (const s of [-1, 1]) {
      box(white, x + (s * w) / 2, z, width, d, 0.51, 0.015);
      box(white, x, z + (s * d) / 2, w, width, 0.51, 0.015);
    }
  }
  box("4096ce", 514, -216, 88, 96, 0, 0.44);
  for (let i = -2; i <= 2; i++)
    for (let j = -1; j <= 1; j++) {
      const x = 514 + i * 17.5,
        z = -216 + j * 32;
      box("489d78", x, z, 15.4, 28.4, 0.44, 0.07);
      lines(x, z, 15, 28, 0.095);
      box(white, x, z, 15, 0.095, 0.51, 0.015);
      add(white, new T.RingGeometry(1.75, 1.85, 40).rotateX(-Math.PI / 2).translate(x, 0.53, z));
      for (const s of [-1, 1]) {
        box("467ec0", x, z + s * 11.1, 4.9, 5.8, 0.51, 0.012);
        box(steel, x, z + s * 15.1, 0.14, 0.14, 0.44, 3.4);
        box(steel, x, z + s * 14, 0.12, 2.25, 3.7, 0.14);
        box(white, x, z + s * 12.85, 1.8, 0.07, 3.41, 1.05);
        add(
          "e56531",
          new T.TorusGeometry(0.23, 0.025, 6, 24)
            .rotateX(Math.PI / 2)
            .translate(x, 3.56, z + s * 12.56),
          true,
        );
      }
    }
  // Two banks of five tennis courts. The six shorter red rectangles immediately
  // north of them are the volleyball group on the campus plan.
  for (const z of [-319, -356, -387]) {
    const volley = z === -387;
    const w = volley ? 9 : 10.97,
      d = volley ? 18 : 23.77;
    box(volley ? "b96652" : "528565", 514, z, 86, volley ? 23 : 35, 0, 0.44);
    for (let i = 0; i < (volley ? 6 : 5); i++) {
      const x = volley ? 514 + (i - 2.5) * 14 : 514 + (i - 2) * 17;
      box(volley ? "689677" : "365e91", x, z, w + 0.65, d + 0.65, 0.44, 0.07);
      lines(x, z, w, d, 0.075);
      if (volley) box(white, x, z, w, 0.065, 0.51, 0.015);
      else box(white, x, z, 0.065, 12.8, 0.51, 0.015);
      for (const s of [-1, 1]) {
        if (volley) {
          box(white, x, z + s * 3, w, 0.075, 0.51, 0.015);
          for (const edge of [-1, 1])
            for (let j = 0; j < 4; j++)
              box(white, x + edge * (4.65 + j * 0.3), z + s * 3, 0.14, 0.07, 0.44, 0.02);
        } else {
          box(white, x + s * 4.115, z, 0.06, d, 0.51, 0.015);
          box(white, x, z + s * 6.4, 8.23, 0.06, 0.51, 0.015);
          box(white, x, z + s * (d / 2 - 0.05), 0.07, 0.1, 0.51, 0.015);
        }
      }
      const top = 0.51 + (volley ? 2.43 : 1.07),
        span = volley ? 10 : 12.8;
      for (const s of [-1, 1]) {
        box(steel, x + (s * span) / 2, z, 0.1, 0.1, 0.44, top - 0.37);
        if (volley) box("c34e3a", x + s * 4.5, z, 0.05, 0.05, top, 0.8);
      }
      const segments = volley ? 1 : 12;
      for (let j = 0; j < segments; j++) {
        const u = (j + 0.5) / segments - 0.5;
        const y = top - (volley ? 0 : 0.156 * (1 - 4 * u * u));
        box(white, x + span * u, z, span / segments + 0.012, 0.04, y - 0.05, 0.05);
        for (let k = 1; k <= 8; k++)
          box(steel, x + span * u, z, span / segments, 0.023, y - k * 0.115, 0.021);
      }
      for (let k = -16; k <= 16; k++) {
        const u = k / 32;
        const y = top - (volley ? 0 : 0.156 * (1 - 4 * u * u));
        box(steel, x + span * u, z, 0.019, 0.021, y - 0.92, 0.92);
      }
    }
    for (const s of [-1, 1]) {
      const x = 514 + 42.9 * s;
      const depth = volley ? 11.5 : 17.5;
      for (const t of [-1, 1]) {
        for (let k = 2; k <= depth; k += 3) box(steel, x, z + t * k, 0.087, 0.087, 0.44, 3.6);
        for (let j = 1; j <= 10; j++)
          box(steel, x, z + (t * (depth + 2)) / 2, 0.026, depth - 2, 0.44 + j * 0.34, 0.026);
      }
    }
  }
  for (const [c, geos] of parts) {
    const mesh = new T.Mesh(
      mergeGeometries(geos),
      new T.MeshStandardMaterial({ color: "#" + c.split(":")[0] }),
    );
    mesh.userData.visualProxy = c.endsWith(":overhead");
    mesh.position.y = elevation(514, -216);
    mesh.name = "XA14_Courts_" + c;
    mesh.castShadow = mesh.receiveShadow = true;
    model.add(mesh);
  }
}
