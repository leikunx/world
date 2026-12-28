# Package a coordinated selection on the workstation

Use the coordinator's original [`SCOPE` and `PLAN`](../multiple.md#resolve-the-requested-scope) in Bash. Keep one verified baseline per owner. Populate `PENDING` with exactly the canonical names that still need new archives, in order. Stop here if none do. The following example is for a two-city release.

```bash
PENDING=(world-suzhou world-changsha)
PREVIOUS=()
```

For a delta, append a verified local baseline such as `PREVIOUS+=("world-suzhou=$SUZHOU_BASE")`. Each path must contain that owner's `package.json` and `dist/client/assets`. Reuse a local replay matching the pinned live revision and installed manifest. Reconstruct only missing baselines and check their receipts. Omit an entry for a full archive.

## Check the pending owners and build once

Run from the clean, reviewed **application** checkout with Bun 1.4.2. The [shared packager](../../../../deployment/scripts/package-world.ts) installs just the pending owners and passes one `--service NAME` per owner to root `bun run build:dev`. Expect one deployment suite and a complete service gate per pending owner. Skip separate manual gates. The offline check rejects missing collectors. Separately verify receiver, transport and rollback support for each selected service.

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
  import { checkPackages } from "./.agents/skills/world-deploy-services/scripts/plan.ts";
  const { SELECTION, REVISION: revision, OUT: out } = process.env;
  const allowed = JSON.parse(SELECTION).targets.map(s => s.name);
  const args = process.argv.slice(1);
  const split = args.indexOf("--previous");
  assert(split > 0, "Set the pending owners");
  const names = args.slice(0, split);
  assert(names.every(name => allowed.includes(name)), "Pending owner outside the selected group");
  assert(new Set(names).size === names.length, "Duplicate pending owner");
  assert.deepEqual(names, allowed.filter(name => names.includes(name)), "Pending owner order changed");
  await checkPackages(names);
  const { worldPlan, packageWorld } = await import("./deployment/scripts/package-world.ts");
  const plan = worldPlan(["--revision", revision, "--output", out,
    ...names.flatMap(name => ["--service", name]),
    ...args.slice(split + 1).flatMap(entry => ["--previous", entry])]);
  console.log(await packageWorld(plan));
' -- "${PENDING[@]}" --previous ${PREVIOUS[@]+"${PREVIOUS[@]}"}
for name in "${PENDING[@]}"; do
  (cd "$OUT" && shasum -a 256 -c "$name-$REVISION.tar.gz.sha256")
done
```

A nonzero exit invalidates this batch for handoff. Keep logs and reconcile artifacts before retrying. Replay each archive through its own local receiver, compare the reconstructed files against the build, check the 100,000-byte limit and test affected routes, saved state and old tabs. Return one verified archive and digest per pending owner to [the coordinator](../multiple.md#prepare-one-revision). This step grants no permission to upload or activate.
