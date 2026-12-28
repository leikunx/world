import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { changedTests } from "../changed-tests";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "xmu-change-fixture-"));
  const service = join(root, "services/world-xmu");
  const source = join(service, "source-code");
  // Never inherit a parent hook's index or write to the developer's working tree.
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "core.hooksPath=/dev/null", ...args], {
      cwd: root,
      env: { PATH: process.env.PATH, HOME: root },
      stdio: "pipe",
    });
  function write(file: string, content = "") {
    const path = join(source, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  function commit() {
    git("add", ".");
    git(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@localhost",
      "commit",
      "--no-gpg-sign",
      "-qm",
      "fixture",
    );
  }
  git("init", "-q");
  write("camera.ts", "export const eye = 1");
  write("scene/index.ts", 'export { eye } from "../camera"');
  write("tests/scene.test.ts", 'import { eye } from "../scene"; console.log(eye)');
  write("tests/worker.test.ts", 'new Worker(new URL("../camera.ts", import.meta.url))');
  write("tests/runtime.test.ts", 'await import("../camera")');
  write("tests/types.test.ts", 'import type { eye } from "../camera"');
  write("tests/unrelated.test.mjs");
  commit();
  return {
    write,
    git,
    commit,
    source,
    plan: (base = "HEAD") => changedTests(service, base),
    [Symbol.dispose]() {
      rmSync(root, { recursive: true, force: true });
    },
  };
}

test("select runtime imports, re-exports and raw source reads across Git states", () => {
  using project = fixture();
  project.write("../not-code/reviewer_reports/report.md");
  project.write("../../../services/other-service/package.json");
  expect(project.plan().tests).toEqual([]);
  project.write("camera.ts", "export const eye = 2");
  const expected = [
    "source-code/tests/runtime.test.ts",
    "source-code/tests/scene.test.ts",
    "source-code/tests/worker.test.ts",
  ];
  expect(project.plan().tests).toEqual(expected);
  project.git("add", "services/world-xmu/source-code/camera.ts");
  project.write("tests/new case.test.ts");
  expect(project.plan().tests).toEqual(["source-code/tests/new case.test.ts", ...expected]);
  project.commit();
  expect(project.plan().tests).toEqual([]);
  expect(project.plan("HEAD^").tests).toEqual(["source-code/tests/new case.test.ts", ...expected]);
  expect(() => project.plan("missing-base")).toThrow();
});

test("a second unmapped change, asset, shared library or rename requires the full suite", () => {
  using project = fixture();
  project.write("tests/unrelated.test.mjs", "// edit");
  expect(project.plan().tests).toEqual(["source-code/tests/unrelated.test.mjs"]);
  for (const file of [
    "unused.ts",
    "terrain.glb",
    "../bun.lock",
    "../../../services-libraries/engine.ts",
  ]) {
    project.write(file);
    expect(project.plan().full).toBe(true);
    rmSync(join(project.source, file));
  }
  renameSync(join(project.source, "camera.ts"), join(project.source, "moved.ts"));
  expect(project.plan().full).toBe(true);
});
