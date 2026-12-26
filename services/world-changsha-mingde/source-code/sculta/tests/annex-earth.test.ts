import { expect, test } from "bun:test";
import { loadSculta } from "sculta-3d";
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { annexRim, trackWallDepth } from "../../frontend-web-ux/src/annex-plan";
import { pitchY } from "../../frontend-web-ux/src/field-plan";
import { scultaSolids } from "../../frontend-web-ux/src/sculta-solids";
import { c, s } from "../../frontend-web-ux/src/site";
import { massing, source, sportKit, terrainKit } from "../compile";

test("the 080 soil cut meets both walls behind their facade and seals the historical apron", async () => {
  const kits = [
    [terrainKit(await Bun.file(source("architecture")).text()), "parcel", false],
    [massing(), "w470107989", true],
    [sportKit(await Bun.file(source("sports")).text()), "apronFill", false],
  ] as const;
  const engine = await loadSculta();
  const material = new MeshBasicMaterial({ side: DoubleSide });
  try {
    for (const [code, id, north] of kits) {
      const session = engine.createSession();
      try {
        const part = code.split("\n").find((line) => line.startsWith(id + " = "))!;
        const result = session.eval('units("m")\n' + part, { strict: true, unit: "m" });
        expect(result.ok, result.text).toBeTrue();
        expect(result.boolean_approximate).toBeFalse();
        expect(result.parts[id]?.watertight).toBeTrue();
        const bytes = Uint8Array.from(session.exportSceneBytes("glb"));
        const geometry = scultaSolids(bytes.buffer).get(id)!;
        const mesh = new Mesh(geometry, material);
        const point = (x: number, y: number, z: number) =>
          north ? new Vector3(c * x - s * z, y, s * x + c * z) : new Vector3(x, y, z);
        const heights = id === "apronFill" ? [-0.5] : [pitchY + 0.02, -1.5, -0.05];
        for (const [[u, v], [x, z]] of annexRim
          .slice(1)
          .map((b, i) => [annexRim[i]!, b] as const)) {
          const length = Math.hypot(x - u, z - v);
          const nx = (z - v) / length;
          const nz = (u - x) / length;
          for (const t of [0.2, 0.5, 0.8]) {
            const a = u + t * (x - u);
            const b = v + t * (z - v);
            for (const y of heights) {
              const start = point(a - nx, y, b - nz);
              const ray = new Raycaster(start, point(a, y, b).sub(start).normalize());
              const distance = ray.intersectObject(mesh)[0]?.distance;
              expect(distance, `${id} at ${a},${y},${b}`).toBeCloseTo(1.08, 3);
              expect(distance!).toBeLessThan(1 + trackWallDepth / 2);
            }
          }
        }
        geometry.dispose();
      } finally {
        session.free();
      }
    }
  } finally {
    material.dispose();
  }
});
