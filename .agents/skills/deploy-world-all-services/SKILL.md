---
name: deploy-world-all-services
description: Coordinate a release, status check, resume or rollback for two or more named World services or an explicit full inventory. Use for a selected group even when other sites share its VM. One service and its secondary domains use deploy-world-service.
---

# Coordinate World releases

Own the **selection, shared revision, order and progress**. Use [`$deploy-world-service`](../deploy-world-service/SKILL.md) for each site's build inputs, package, transport, activation, checks and recovery. A request to build, inspect, test transfers or publish to GitHub never authorizes a production switch.

## Resolve the requested scope

Read [AGENTS.md](../../../AGENTS.md), the [runbook](../../../nginx-routing/README.md) and [inventory](../../../nginx-routing/production.json) at the reviewed revision. From its root on the workstation, use the [offline planner](scripts/plan.ts) with exact service names or hostnames. For example, if only Suzhou city and Changsha were requested, use Bash to select them together.

```bash
set -euo pipefail
PLAN=.agents/skills/deploy-world-all-services/scripts/plan.ts
SCOPE=(--service world-suzhou --service world-changsha)
bun --no-env-file "$PLAN" "${SCOPE[@]}"
bun run build:plan
```

- Replace the example with the requested services in order. Use `SCOPE=(--all)` **only when the user explicitly includes every service**. Never infer all from the skill name, a shared dependency, a root build or an empty selection. Resolve ambiguous names before any write.
- Compare the selected owners with the build plan. Include every `services` key exactly once for `--all`. Treat a secondary domain such as the issue board as a route of its owner. For one distinct owner, use the single-service workflow directly. A single remaining retry still belongs to the original group.
- For local planning or packaging alone, stay offline from production. Use supplied verified baselines or build full archives. For a status request, check only the requested sites' health, `/api/version` and routes and report without packaging, publishing, uploading or switching. For recovery, go to [Recover and report](#recover-and-report).

## Prepare one revision

1. Pin `git rev-parse HEAD` and `git ls-remote origin refs/heads/main`. Use [the per-site checks](../deploy-world-service/SKILL.md#establish-the-release) to record one private row per owner with its domains, live commit, target, previous and active links, site guide, transfer eligibility, archive digest, receipts, checks and outcome. Track publication and activation approval separately. Verify sites already at the target and exclude them from new packages.
2. Check all remaining sites before any production write. For the example pair, run `bun --no-env-file "$PLAN" --check-packages "${SCOPE[@]}"` if both still need packages. Otherwise replace the scope arguments with one `--service NAME` per pending owner. Keep the selected set fixed. A missing guide, unsupported collector or uncertain live version is a blocker to resolve, never a reason to drop a site. If packages are needed, pass the pending names to [the shared build](../deploy-world-service/SKILL.md#build-locally) once. Keep archives, baselines and replay results separate. Do not rerun each site's packager for a verified shared build.
3. Publish the tested commit once if authorized. Recheck main and the inventory before each switch. If either changes, pause, reconcile [the reviewed revision](../deploy-world-service/SKILL.md#when-main-advances) and retest affected packages. Account for sites already switched. A new inventory entry never silently joins an approved rollout.

## Activate one service at a time

Follow the requested order and dependencies. Otherwise start with a low-risk selected site and use inventory order for the rest. Reuse the verified pinned SSH connection to `vm-world-leikunx`. Serialize cache jobs and privileged operations under the existing host lock.

For each pending owner, run [the per-site procedure](../deploy-world-service/SKILL.md#coordinated-handoff). Wait for its installed receipt, active link, public revision, route checks, shared health and delayed CPU checks. Record the result before starting the next site. Refresh the cohost revision after a Siming switch. Check unselected services for unexpected changes without writing to them.

## Recover and report

Pause the group on any failed check or uncertain switch. Reconcile the affected site's journal, stage, lock, links, receipt and public version through [single-site recovery](../deploy-world-service/SKILL.md#verify-or-recover). Keep healthy releases in place. For an authorized coordinated rollback, restore the affected owners to their own compatible prior versions in reverse activation order unless dependencies require another order.

On resume, reconcile every recorded row with the live state. Reuse matching verified artifacts. If rebuilding is necessary, pass only unfinished owners as repeated `--service NAME` arguments, even after an original `--all`. Never replay an uncertain activation.

Finish with `bun run services:status --public --json` for a rollout and compare each selected public `commitId` with its target. Health alone cannot prove the version. Report each selected URL, old and observed revision, checks and outcome. Distinguish verified updates, already-current sites, restored sites, failures and pending work. Call out any unexplained change outside the selection.

## Evolution Contract

Keep task results and proposals in private goal state. Update guidance only after a later run proves an improvement or confirms a stable operational or safety requirement. Record the trigger, change, evidence, scope and rollback condition in the task record and [evolution log](references/evolution-log.md). Check links and run `bun --no-env-file test ./.agents/skills/deploy-world-all-services/tests/plan.test.ts` against the reviewed inventory before relying on changes. Skill edits grant no release authority.
