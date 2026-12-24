# Package a coordinated selection on the workstation

Use the coordinator's original [`SCOPE` and `PLAN`](../../deploy-world-all-services/SKILL.md#resolve-the-requested-scope) in Bash. Keep one verified baseline per owner. Populate `PENDING` with exactly the canonical names that still need new archives, in order. Stop here if none do. The following example is for a two-city release.

```bash
PENDING=(world-suzhou world-changsha)
PREVIOUS=()
```

For a delta, append a verified local baseline such as `PREVIOUS+=("world-suzhou=$SUZHOU_BASE")`. Each path must contain that owner's `package.json` and `dist/client/assets`. Reconstruct the live revision locally and compare the manifest with its installed receipt first. Omit an entry for a full archive.

## Check the pending owners and build once

Run from the clean, reviewed **application** checkout with Bun 1.4.2. This uses `deployment/scripts/package-world.ts` where available. Older revisions can use the same verified build and individual collectors exported by [the native packagers](../../../../deployment/scripts/). The offline check rejects missing collectors before starting a build. Separately verify receiver, transport and rollback support for each selected service.

```bash
set -euo pipefail
umask 077
test "$(bun --version)" = 1.4.2
test -z "$(git status --porcelain)"
test "${#PENDING[@]}" -gt 0
SELECTION=$(bun --no-env-file "$PLAN" "${SCOPE[@]}")
REVISION=$(git rev-parse HEAD)
OUT=$(mktemp -d)
export WORLD_XMU_DATA_DIRECTORY="$OUT/test-data"
export SELECTION REVISION OUT
bun --no-env-file -e '
  import assert from "node:assert/strict";
  import { lstatSync, realpathSync } from "node:fs";
  import { join } from "node:path";
  import { checkPackages } from "./.agents/skills/deploy-world-all-services/scripts/plan.ts";
  const { SELECTION, REVISION: revision, OUT: out } = process.env;
  const allowed = JSON.parse(SELECTION).targets.map(s => s.name);
  const args = process.argv.slice(1);
  const split = args.indexOf("--previous");
  assert(split > 0, "Set the pending owners");
  const names = args.slice(0, split);
  assert(names.every(name => allowed.includes(name)), "Pending owner outside the selected group");
  assert(new Set(names).size === names.length, "Duplicate pending owner");
  const tool = await checkPackages(names);
  const bases = args.slice(split + 1);
  if (tool === "package-world.ts") {
    const { worldPlan, packageWorld } = await import("./deployment/scripts/package-world.ts");
    const plan = worldPlan(["--revision", revision, "--output", out,
      ...names.flatMap(name => ["--service", name]),
      ...bases.flatMap(entry => ["--previous", entry])]);
    console.log(await packageWorld(plan));
  } else {
    const { withReleaseBuild, releaseContents, readReleaseFile } = await import("./deployment/scripts/package-release.ts");
    const { zhangzhouContents } = await import("./deployment/scripts/package-zhangzhou.ts");
    const { cityContents } = await import("./deployment/scripts/package-city.ts");
    const { writeArchive } = await import("./deployment/scripts/release-archive.ts");
    const previous = new Map();
    for (const entry of bases) {
      const eq = entry.indexOf("=");
      const name = entry.slice(0, eq), path = entry.slice(eq + 1);
      assert(eq > 0 && names.includes(name) && !previous.has(name), "Invalid baseline owner: " + name);
      assert(path && lstatSync(path).isDirectory(), "Missing baseline directory");
      const dir = realpathSync(path), assets = join(dir, "dist/client/assets");
      assert(JSON.parse(readReleaseFile(dir, "package.json").toString()).name === name, "Wrong service baseline");
      assert(realpathSync(assets) === assets && lstatSync(assets).isDirectory(), "Missing or linked assets");
      previous.set(name, dir);
    }
    await withReleaseBuild(revision, async (source, epoch) => {
      for (const name of names) {
        const files = name === "world-xmu" ? releaseContents(source, revision, epoch)
          : name === "world-xmu-zhangzhou" ? zhangzhouContents(source, revision, epoch)
          : cityContents(source, name, revision, epoch);
        console.log(await writeArchive(files, epoch, out, revision, previous.get(name), name));
      }
    });
  }
' -- "${PENDING[@]}" --previous ${PREVIOUS[@]+"${PREVIOUS[@]}"}
for name in "${PENDING[@]}"; do
  (cd "$OUT" && shasum -a 256 -c "$name-$REVISION.tar.gz.sha256")
done
```

A nonzero exit invalidates this batch for handoff. Keep logs and reconcile artifacts before retrying. Replay each archive through its own local receiver, compare the reconstructed files against the build, check the 100,000-byte limit and test affected routes, saved state and old tabs. Return one verified archive and digest per pending owner to [the coordinator](../../deploy-world-all-services/SKILL.md#prepare-one-revision). This step grants no permission to upload or activate.
