import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, readdirSync, realpathSync } from "node:fs";
import { join, sep } from "node:path";
import { buildPlan, root } from "./inventory";
import { checkRevision, releaseContents } from "./package-release";
import { writeArchive } from "./release-archive";

// Called inside the packager's frozen checkout by the root build:dev command.
// Only asset verification can produce a pending archive. The caller must also
// observe the entire build:dev process succeed before importing from cache.
export async function prepareSiming(revision: string, output: string, previous: string) {
  checkRevision(root, revision);
  assert(realpathSync(output) === output && !output.startsWith(realpathSync(root) + sep));
  assert(!readdirSync(output).length, "Expected an empty candidate directory");
  const epoch = Number(
    execFileSync("git", ["show", "-s", "--format=%ct", revision], { cwd: root }),
  );
  const service = buildPlan("world-xmu")[0]!;
  const env = { ...process.env, [service.originVariable]: service.origin };
  const bun = (...args: string[]) =>
    execFileSync(process.execPath, args, { cwd: service.directory, env, stdio: "inherit" });
  bun("run", "build");
  bun("source-code/development-automation/verify-build.ts");
  checkRevision(root, revision);
  // Local browser tests need the private model index. It never enters the archive.
  copyFileSync(join(service.directory, "dist/models.json"), join(output, "models.json"));
  const candidate = await writeArchive(
    releaseContents(root, revision, epoch),
    epoch,
    output,
    revision,
    previous,
    "world-xmu",
  );
  console.log("Pending Siming archive", candidate.sha256);
  bun("run", "--parallel", "--no-exit-on-error", "check", "test");
}
