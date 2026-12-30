---
name: world-setup-project-env
description: Set up a World checkout or fork, onboard contributors, check Bun and service dependencies, set up ego lite for browser tasks, launch a local game, or prepare Blender, Sculta, Python and GLB export.
---

# Set up the World development environment

For a new checkout or fork, start with [contributor onboarding](references/onboarding.md). For an existing checkout, check only the requested tools and services. For model work, see [modeling](references/modeling.md) and [Blender installation](references/blender.md). Running the game with checked-in GLBs needs no Blender, private plugins, production data or cloud account.

Work on the development machine. Find the repository root with `git rev-parse --show-toplevel`, go there, read `AGENTS.md`, and check `git status -sb`. Preserve existing edits. The Azure host receives verified artifacts only. Setup does not include deployment.

## Check the tools you need

1. Compare `bun --version` with `packageManager` in the root `package.json`. The current version is **Bun 1.4.2**. If Bun is missing, check `$HOME/.bun/bin/bun` and `PATH`. If you need another version, download the matching [official Bun release](https://github.com/oven-sh/bun/releases/tag/bun-v1.4.2) for the OS and CPU. Verify it and extract it into a separate directory. Put the directory containing the executable first on this terminal's `PATH` and check again. Keep other projects' tools intact.
2. Run the [check script](scripts/check.ts) from the root. It uses only Bun's built-in modules. By default it neither installs packages nor runs project scripts. Fix any reported issue and repeat the check. You can still read the guides while a tool is unavailable.

| Stage | Command and expected result |
| --- | --- |
| New service with no package yet | `bun .agents/skills/world-setup-project-env/scripts/check.ts` checks the root Bun version. Then run `bun run build:plan` to review existing services. The new name will appear only after registration. |
| Existing service or new package | Run `bun .agents/skills/world-setup-project-env/scripts/check.ts world-xmu` with the target package name. For a first install, missing dependencies, or changes to a local package, [install service dependencies](#install-javascript-dependencies-in-each-service) and check again. This works before deployment registration. |
| Build the whole repository | `bun .agents/skills/world-setup-project-env/scripts/check.ts --all` checks every service in `nginx-routing/production.json`. Install only where needed, then repeat. |
| Make or edit models | Read [modeling setup](references/modeling.md). Start new buildings with Blender using [$world-create-blender-model](../world-create-blender-model/SKILL.md). Run `bun .agents/skills/world-setup-project-env/scripts/check.ts --blender`. Add the service name before the flag if the package exists. Skip modeling tools when the page uses existing GLBs. |

## ego lite

Use the [app's own skill](https://lite.ego.app/document/en/docs/codex) for browser work. Start with `ego-browser skill` and use `ego-browser nodejs` as directed. Skip browser setup for unrelated tasks. If the command or skill is missing, run `bun --silent run ego:ensure` from the repository root on a Mac or Windows workstation. For a read-only check, run `bun --silent run ego:check`. Both use the [same helper](scripts/ego-browser.ts).

| Result | Action |
| --- | --- |
| `OK` (0) | The CLI can print its guide and the user skill file exists. If Codex cannot see it, check that the app's `ego-browser` skill is enabled and open a new session. |
| `MISSING` (1) | Only the check reports this. The ensure command installs the signed download from ego lite. |
| `SETUP` (2) | Follow the printed instructions. Let the user finish first launch and choose any profile import. Restart the terminal and Codex for PATH and skill discovery, then check again. |
| `ERROR` (1) | Check the reported cause. Leave a broken installation in place. If the signature, platform or local policy prevents installation, consult the [vendor guide](https://lite.ego.app/document/en/docs/quick-start). |

On macOS the helper checks the Citro Labs signing identity and Gatekeeper before placing the app in `~/Applications`. On Windows use a non-elevated terminal. The [PowerShell helper](scripts/ego-windows.ps1) checks Authenticode and the publisher. Only the user can respond to a Windows permission prompt. Do not repeat a declined installation. Neither command changes Codex settings or browser profiles.

## Install JavaScript dependencies in each service

The root package only coordinates commands. **Keep dependencies and lockfiles out of the repository root.** Replace the Siming service name in this example with your target.

```sh
service=world-xmu
bun install --cwd "services/$service" --frozen-lockfile
bun .agents/skills/world-setup-project-env/scripts/check.ts "$service"
```

- **New package.** In `services/<name>/package.json`, use the directory name as the package name. Set the matching `packageManager` and declare runtime and development dependencies. Bun deletes empty lockfiles for packages without dependencies. Use the root check until you add real dependencies. For a new package with no lockfile, run `bun install` inside its directory to create `bun.lock`. Review the changes and repeat with the frozen command above. If an existing service lacks its lockfile, check the checkout and revision first.
- **Shared packages.** Use `@libraries/<name>` and `file:../../services-libraries/<name>`. Check the source directory, package name, and exports. After a change, reinstall in every affected service. This matters when adding files, switching worktrees, or copying old `node_modules`. If dependency declarations change intentionally, update and review the lockfile in the affected service only.
- **Troubleshooting.** The script compares declarations, lockfiles, direct dependencies, and shared package exports. If a frozen install fails, check Bun, the checkout, network access, and registry permissions. Keep credentials private and preserve the lockfile. Avoid global installs. Check missing maps, models, and GLBs in the source tree. Include `services/world-xmu/artifacts/rebuild/ground.json` in a partial checkout for the Siming sandbox. Installing JavaScript packages cannot supply those files.

## Verify the local service

Run the checks that fit the request. The environment check covers only the dependencies it inspects. Before starting a game, read the target's `scripts`, ports, and data directory settings. The root `dev` command starts Siming by default. Give each game test a fresh save directory. Use separate data directories for other services. For Siming, follow [local startup, ports, API and browser checks](references/onboarding.md#start-and-check-the-game). For other services use their own Playwright configuration and health endpoint.

- For iOS, check full Xcode and Simulator. If the shell points to Command Line Tools, set `export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer` for this session. Use `xcrun simctl list runtimes` to check available iOS versions. If the service defines `test:ios`, prepare the required local build or URL. For Changsha, run `bun run --cwd services/world-changsha build` then `bun run --cwd services/world-changsha test:ios`. Its script uses a disposable simulator. Report Chrome mobile viewport checks separately from Safari on iOS.
- Before publication, run `bun run build:dev` at the root with isolated saves. A full build can generate models. Check its output paths first. An environment check alone needs no rebuild.

Report the service, tool versions, checks completed, and missing inputs. List any modeling, browser, or simulator checks left undone. Keep saves, environment files, virtual environments, and temporary output out of Git.

## Evolution contract

Keep run outcomes in local goal state and separate proposed improvements from verified lessons. Update this skill only after a later run proves an improvement or confirms a stable operational or safety requirement. Record the trigger, exact change, evidence and rollback condition, then validate the new instructions before relying on them. Changes never expand permissions.
