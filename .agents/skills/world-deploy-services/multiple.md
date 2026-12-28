# Coordinate World releases

Own the **selection, shared revision, order and progress**. Use [single-service procedure](single.md) for each site's build inputs, package, transport, activation, checks and recovery. A request to build, inspect, test transfers or publish to GitHub never authorizes a production switch.

## Resolve the requested scope

Read [AGENTS.md](../../../AGENTS.md), the [runbook](../../../nginx-routing/README.md) and [inventory](../../../nginx-routing/production.json) at the reviewed revision. From its root on the workstation, use the [offline planner](scripts/plan.ts) with exact service names or hostnames. For example, if only Suzhou city and Changsha were requested, use Bash to select them together.

```bash
set -euo pipefail
PLAN=.agents/skills/world-deploy-services/scripts/plan.ts
SCOPE=(--service world-suzhou --service world-changsha)
bun --no-env-file "$PLAN" "${SCOPE[@]}"
bun run build:plan --service world-suzhou --service world-changsha
```

- Replace the example with the requested services in order. Use `SCOPE=(--all)` **only when the user explicitly includes every service**. Never infer all from the skill name, a shared dependency, a root build or an empty selection. Resolve ambiguous names before any write.
- Compare the selected owners with the build plan. Pass each resolved owner name once in order to `build:plan`. Only for an explicit `--all`, use bare `bun run build:plan` to list the inventory. Treat a secondary domain such as the issue board as a route of its owner. For one distinct owner, use the single-service workflow directly. A single remaining retry still belongs to the original group.
- For local planning or packaging alone, stay offline from production. Use supplied verified baselines or build full archives. For a status request, check only the requested sites' health, `/api/version` and routes and report without packaging, publishing, uploading or switching. For recovery, go to [Recover and report](#recover-and-report).

## Prepare one revision

1. Pin `git rev-parse HEAD` and `git ls-remote origin refs/heads/main`. Use [the per-site checks](single.md#establish-the-release) to record one private row per owner with its domains, live commit, target, previous and active links, site guide, transfer eligibility, archive digest, receipts, checks and outcome. Track publication and activation approval separately. Verify sites already at the target and exclude them from new packages.
2. Check all remaining sites before any production write. Reuse verified archives matching the owner, revision, baseline and digest. Pass only owners needing a new archive to [the shared build](references/shared-build.md), in order. It checks collectors, installs the pending services and runs one scoped root gate. Skip per-site packagers and duplicate manual gates. Keep [shared dependency checks](single.md#build-locally), receiver checks, baselines and replay results for each affected site. A missing guide, unsupported collector or uncertain live version blocks the handoff.
3. Publish the tested commit once if authorized. Recheck main and the inventory before each switch. If either changes, pause, reconcile [the reviewed revision](single.md#when-main-advances) and retest affected packages. Account for sites already switched. A new inventory entry never silently joins an approved rollout.

## Activate one service at a time

Follow the requested order and dependencies. Otherwise start with a low-risk selected site and use inventory order for the rest. Reuse the verified pinned SSH connection to `vm-world-leikunx`. Serialize cache jobs and privileged operations under the existing host lock. Apply the same [80% single-CPU limit](single.md#establish-the-release) to each selected service in turn, including cleanup and rollback. Keep the host load thresholds unchanged.

For each pending owner, run [the per-site procedure](single.md#coordinated-handoff). Wait for its installed receipt, active link, public revision, route checks, shared health and delayed CPU checks. Record the result before starting the next site. Refresh the cohost revision after a Siming switch. Check unselected services for unexpected changes without writing to them.

## Recover and report

Pause the group on any failed check or uncertain switch. Reconcile the affected site's journal, stage, lock, links, receipt and public version through [single-site recovery](single.md#verify-or-recover). Keep healthy releases in place. For an authorized coordinated rollback, restore the affected owners to their own compatible prior versions in reverse activation order unless dependencies require another order.

On resume, reconcile every recorded row with the live state. Reuse matching verified artifacts. If rebuilding is necessary, pass only unfinished owners as repeated `--service NAME` arguments, even after an original `--all`. Never replay an uncertain activation.

Finish with `bun run services:status --public --json` for a rollout and compare each selected public `commitId` with its target. Health alone cannot prove the version. Report each selected URL, old and observed revision, checks and outcome. Distinguish verified updates, already-current sites, restored sites, failures and pending work. Call out any unexplained change outside the selection.

## Evolution Contract

Keep task results and proposals in private goal state. Update guidance only after a later run proves an improvement or confirms a stable operational or safety requirement. Record the trigger, change, evidence, scope and rollback condition in the task record and [evolution log](references/multiple-history.md). Check links and run `bun --no-env-file test ./.agents/skills/world-deploy-services/tests/plan.test.ts` against the reviewed inventory before relying on changes. Skill edits grant no release authority.
