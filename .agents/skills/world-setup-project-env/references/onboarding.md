# Set up a contributor checkout

## Find the checkout

Use `git rev-parse --show-toplevel` and run the commands below from that directory, even if Codex opened in `services/world-xmu`. Read `AGENTS.md`. Check `git status --short --branch` and preserve existing edits, remotes and branches. Both upstream and fork checkouts are valid. If a checkout is needed, clone the contributor's fork or `https://github.com/leikunx/world.git` into an unused directory.

On Windows, Git can check out links as text. The routing tests check a symlink. If the machine permits symlinks, a fresh `git clone -c core.symlinks=true https://github.com/leikunx/world.git` preserves the routing link. Otherwise use a Linux filesystem in WSL for the complete build, or run the service checks locally and report the missing routing check. Keep the original checkout intact.

## Verify the checkout

Follow the [Bun and dependency checks](../SKILL.md#check-the-tools-you-need) from the checkout root. For Siming alone, check and install dependencies for `world-xmu` and run `bun run --cwd services/world-xmu build:dev` with isolated saves. For full onboarding, check all services with `--all`, repair any missing dependencies and run the root build below. Include [Blender installation](blender.md) and [modeling checks](modeling.md) for full onboarding or model work. Skip these for web-only work.

```sh
WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)" bun run build:dev
```

In PowerShell, the isolated directory also applies to subsequent commands in this terminal.

```powershell
$env:WORLD_XMU_DATA_DIRECTORY = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
bun run build:dev
```

The root build checks deployment and registered services. Siming writes its client to `services/world-xmu/dist/client/`.

## Start and check the game

Start `WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)" bun run dev` in a managed terminal for a disposable profile. For a contributor who wants persistent local saves, use `bun run dev` with the default ignored directory `services/world-xmu/not-code/runtime/`. Use loopback only.

- Open [the game](http://127.0.0.1:5298/) and [the campus viewer](http://127.0.0.1:5298/campus.html?mode=sandbox) in a WebGL 2 browser when available. Confirm a rendered scene and working controls. Report HTTP-only checks separately if a browser is unavailable.
- Run `bun run services:status` in another terminal. Request [the proxied health endpoint](http://127.0.0.1:5298/api/health) and confirm `service` is `world-xmu` and `status` is `ok`.
- Vite uses 5298 and Bun uses 3022. If occupied, leave existing processes alone and set free `VITE_PORT` and `PORT` values together. Check `/api/health` on both selected ports directly since `services:status` checks the default backend. For a built game use `bun run preview` with the same ports. The standalone `bun run start` serves only the API on port 3022.
- For a browser smoke test with Node.js and Google Chrome installed, run `bun run --cwd services/world-xmu test:e2e quality.e2e.ts`. Playwright starts its own servers on 5328 and 3138 with isolated saves. Omit the filename to run the full suite.

Compare Git status with the initial state. Report the Bun version, actual URLs, verified checks, any blockers and how to stop or restart the server. Stop only processes started for verification. Leave the development server running if the contributor wants to use it.

## Contribute

For a code change, use a topic branch. Contributors with write access can push their branch to the shared repository. Others can push to a personal fork and target `leikunx/world:main` in a pull request. Check the destination before any push. Use normal fast-forward pushes and follow the commit format in `AGENTS.md`. Setup alone grants no permission to publish, deploy, change access or rewrite history.

Keep tests in the affected area's `tests/` directory. Before submitting, run the root development build and browser tests for changed routes. Include test results and desktop and mobile screenshots for visual changes. Keep saves, credentials, generated builds and unlicensed reference photos out of commits.
