import { expect, test } from "bun:test";
import { join } from "node:path";

for (const revision of [8, 9]) {
  test(`the aligned library entrance on ground ${revision}`, () => {
    // The game reads the edition when its modules load. Start a fresh process
    // for each preload and run the shared checks by their exact path.
    const child = Bun.spawnSync([
      process.execPath,
      "--no-env-file",
      "test",
      "--preload",
      join(import.meta.dir, `locations/aligned-ground${revision}.ts`),
      join(import.meta.dir, "aligned-library-check.ts"),
    ]);
    const log = child.stdout.toString() + child.stderr.toString();
    expect(child.exitCode, log).toBe(0);
  });
}
