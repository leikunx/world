import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

test("the 2012 west row, entrance overview and equipment evidence have separate immutable sources", () => {
  for (const [name, hash] of [
    ["S36-西侧树列", "b5bf62ac0ff143a04aa9513b698beae7dbff6fbb140a06e03ef96b5eddd9f60e"],
    ["S32-门廊全幅", "4667a329868aa4b7337da55b368777aed5ad3f4224445d46b630f44acdd41543"],
    ["S31-操场影像复查", "6687e1fb3aff5d864e2717183eb31de83fa09de04e4f5994d50dbbf4877869a7"],
  ] as const) {
    const file = join(import.meta.dir, "../../../test/实景增补", name + ".json");
    expect(createHash("sha256").update(readFileSync(file)).digest("hex")).toBe(hash);
  }
});
for (const date of ["2012", "memory"])
  test("the western straight and the bend share the correct phase in " + date, () => {
    const child = Bun.spawnSync(
      [
        process.execPath,
        "--preload",
        join(import.meta.dir, "dataset/memory.mjs"),
        join(import.meta.dir, "west-row-check.mjs"),
      ],
      { env: { ...process.env, MINGDE_EDITION: date } },
    );
    expect(child.exitCode, child.stderr.toString()).toBe(0);
  });
