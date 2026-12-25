import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import ref from "../../../test/实景增补/2012西南健身区.json";
import { arrivalAt, spotsFor } from "../src/photo-spots";
import { bars } from "../src/cultural-stops";
import { beforeStand } from "../src/edition";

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
