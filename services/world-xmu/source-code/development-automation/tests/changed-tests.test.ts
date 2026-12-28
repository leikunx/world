import { expect, test } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { changedTests, testsForPaths, testFiles } from "../changed-tests";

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
  write("camera.ts", "export const eye = 1");
  write("scene/index.ts", 'export { eye } from "../camera"');
  write("tests/scene.test.ts", 'import { eye } from "../scene"; console.log(eye)');
  write("tests/worker.test.ts", 'new Worker(new URL("../camera.ts", import.meta.url))');
  write("tests/runtime.test.ts", 'await import("../camera")');
  write("tests/types.test.ts", 'import type { eye } from "../camera"');
  write("tests/unrelated.test.mjs");
  return {
    write,
    git,
    commit,
    service,
    plan: (base = "HEAD") => changedTests(service, base),
    [Symbol.dispose]() {
      rmSync(root, { recursive: true, force: true });
    },
  };
}

test("runtime imports, re-exports and raw source reads select consumers but type-only imports do not", () => {
  using project = fixture();
  const plan = testsForPaths(project.service, ["services/world-xmu/source-code/camera.ts"], "HEAD");
  expect(plan.tests).toEqual([
    "source-code/tests/runtime.test.ts",
    "source-code/tests/scene.test.ts",
    "source-code/tests/worker.test.ts",
  ]);
});

test("Git includes staged, unstaged and new files and excludes reports and other services", () => {
  using project = fixture();
  project.git("init", "-q");
  project.commit();
  project.write("../not-code/reviewer_reports/report.md");
  project.write("../../../services/other-service/package.json");
  project.write("camera.ts", "export const eye = 2");
  project.git("add", "services/world-xmu/source-code/camera.ts");
  project.write("tests/new case.test.ts");
  project.write("tests/unrelated.test.mjs", "// unstaged");
  expect(project.plan().tests).toEqual([
    "source-code/tests/new case.test.ts",
    "source-code/tests/runtime.test.ts",
    "source-code/tests/scene.test.ts",
    "source-code/tests/unrelated.test.mjs",
    "source-code/tests/worker.test.ts",
  ]);
});

test("a comparison against the previous commit sees the deleted side of a rename", () => {
  using project = fixture();
  project.git("init", "-q");
  project.commit();
  renameSync(
    join(project.service, "source-code/camera.ts"),
    join(project.service, "source-code/tests/moved.test.ts"),
  );
  project.commit();
  expect(project.plan().tests).toEqual([]);
  expect(project.plan("HEAD^").full).toBe(true);
  expect(() => project.plan("missing-base")).toThrow();
});

test("a second unmapped change, asset or shared library requires the full suite", () => {
  using project = fixture();
  project.write("unused.ts");
  const edit = "services/world-xmu/source-code/tests/unrelated.test.mjs";
  const plan = (...extra: string[]) => testsForPaths(project.service, [edit, ...extra], "HEAD");
  expect(plan().tests).toEqual(["source-code/tests/unrelated.test.mjs"]);
  for (const file of [
    "services/world-xmu/source-code/unused.ts",
    "services/world-xmu/source-code/terrain.glb",
    "services/world-xmu/bun.lock",
    "services-libraries/engine.ts",
  ]) {
    expect(plan(file).full).toBe(true);
  }
});

test("the full suite finds Bun test and spec names and leaves Playwright to test:e2e", () => {
  using project = fixture();
  const expected = [];
  for (const suffix of [".test", ".spec", "_test", "_spec"]) {
    for (const ext of ["js", "jsx", "ts", "tsx", "cjs", "mjs", "cts", "mts"]) {
      const file = "naming/example" + suffix + "." + ext;
      project.write(file);
      expected.push("source-code/" + file);
    }
  }
  project.write("naming/example.e2e.ts");
  project.write("naming/example-test.ts");
  project.write("naming/test.ts");
  expect(testFiles(project.service).filter((file) => file.includes("/naming/"))).toEqual(
    expected.sort(),
  );
});
