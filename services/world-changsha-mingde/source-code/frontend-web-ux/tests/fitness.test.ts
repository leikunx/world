import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MeshLambertMaterial, Vector3, type Matrix4 } from "three";
import ref from "../../../test/实景增补/2012西南健身区.json";
import { arrivalAt, spotsFor } from "../src/photo-spots";
import { bars } from "../src/cultural-stops";
import { apron } from "../src/apron-model";
import { beforeStand, laterBend, revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed, cameraBlocked } from "../src/navigation";

test("Y12 records a single dated source and does not silently change the S31 views", () => {
  const file = join(import.meta.dir, "../../../test/实景增补/2012西南健身区.json");
  expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(
    "e98a0be2b737d786e56a2700f3dcfdd3d098d6c9c3abbc887fa1415d1f313daa",
  );
  expect(ref.相机.锚点).toHaveLength(10);
  expect(ref.视角).toHaveLength(5);
  if (!beforeStand) {
    expect(arrivalAt(bars, "film")).toBe(bars);
    expect(spotsFor("bars").map((s) => s.id)).toEqual([
      "",
      "parallel",
      "side",
      "across",
      "overhead",
    ]);
  }
});

test("2012 film stations, the terrace steps and saved-pose recovery in an independent edition", () => {
  const child = Bun.spawnSync(
    [
      process.execPath,
      "--preload",
      join(import.meta.dir, "dataset/memory.mjs"),
      join(import.meta.dir, "fitness-check.mjs"),
    ],
    { env: { ...process.env, MINGDE_EDITION: "2012" } },
  );
  expect(child.exitCode, child.stderr.toString()).toBe(0);
});

test("both quality levels join seven transverse rungs to each current ladder", () => {
  const materials = Object.fromEntries(
    ["plain", "path", "paving"].map((name) => [name, new MeshLambertMaterial({ name })]),
  );
  const end = (matrix: Matrix4, side: number) => new Vector3(0, side * 0.5, 0).applyMatrix4(matrix);
  for (const low of [true, false]) {
    const builder = new Builder({ materials } as unknown as Library, low);
    apron(builder);
    const tops = [...builder.items.values()].find(({ shape }) => shape === "block")?.matrices ?? [];
    expect(tops).toHaveLength(revisedGround ? 18 : laterBend ? 4 : 0);
    if (!revisedGround) continue;
    for (let frame = 0; frame < 2; frame++) {
      const first = tops[2 * frame]!;
      const second = tops[2 * frame + 1]!;
      for (let i = 0; i < 7; i++) {
        const rung = tops[4 + 7 * frame + i]!;
        const progress = (i + 1) / 8;
        expect(end(rung, -1).distanceTo(end(first, -1).lerp(end(first, 1), progress))).toBeLessThan(
          1e-8,
        );
        expect(
          end(rung, 1).distanceTo(end(second, -1).lerp(end(second, 1), progress)),
        ).toBeLessThan(1e-8);
        const center = new Vector3().setFromMatrixPosition(rung);
        const { x, y, z } = center;
        expect(cameraBlocked(x, y, z)).toBeTrue();
        expect(cameraBlocked(x, y - 0.3, z)).toBeFalse();
        expect(allowed(x, z)).toBeTrue();
        expect(allowed(x, z, 0.001)).toBeTrue();
        if (i > 0) {
          const previous = tops[4 + 7 * frame + i - 1]!;
          const gap = new Vector3().setFromMatrixPosition(previous).lerp(center, 0.5);
          expect(cameraBlocked(gap.x, gap.y, gap.z)).toBeFalse();
        }
      }
    }
  }
});
