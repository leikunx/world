# Shared libraries for World services

Start with the feature you need. Each row links to a public entry point or its guide and two services that import it. Check the package's `exports` for other entry points.

| Example import | Use this entry point to | See it in use |
| --- | --- | --- |
| [`@libraries/campus-ui/route-queue`](campus-ui/README.md) | Order pathfinding candidates while preserving the same tie breaks. | [suzhou-nju](../services/world-suzhou-nju/source-code/frontend-web-ux/directions.ts), [xmu-malaysia](../services/world-xmu-malaysia/source-code/frontend-web-ux/src/footpath.ts) |
| [`@libraries/city-runtime/resources`](city-runtime/README.md) | Load city map selections from ordered URLs and check decoded sizes. | [changsha](../services/world-changsha/source-code/frontend-web-ux/src/collection.ts), [suzhou](../services/world-suzhou/source-code/frontend-web-ux/src/region/overview.ts) |
| [`@libraries/world-resources`](world-resources/README.md) | Load content-addressed parts from a manifest and share downloads across views. | [sjtu](../services/world-sjtu/source-code/frontend-web-ux/resources.ts), [suzhou-nju](../services/world-suzhou-nju/source-code/frontend-web-ux/resources.ts) |
| [`@libraries/world-performance`](world-performance/quality.ts) | Choose a rendering tier, WebGL options and a pixel budget. | [sjtu](../services/world-sjtu/source-code/frontend-web-ux/renderer.ts), [ujs](../services/world-ujs/source-code/frontend-web-ux/world.js) |
| [`@libraries/world-actors/drive`](world-actors/drive.ts) | Compute vehicle pitch and roll from speed and steering. | [ujs](../services/world-ujs/source-code/frontend-web-ux/world.js), [xmu](../services/world-xmu/source-code/frontend-web-ux/src/pages/home/drive-motion.ts) |
| [`@libraries/xmu-traveler/player`](xmu-traveler/README.md) | Animate a traveler rig from local movement and elapsed time. | [changsha-mingde](../services/world-changsha-mingde/source-code/frontend-web-ux/src/load-actor.ts), [sjtu](../services/world-sjtu/source-code/frontend-web-ux/rig.ts) |
| [`@libraries/xmu-campus-switch`](xmu-campus-switch/src/index.ts) | Let players switch between configured Xiamen University campuses. | [xmu-zhangzhou](../services/world-xmu-zhangzhou/source-code/frontend-web-ux/src/main.ts), [xmu-xiangan](../services/world-xmu-xiangan/source-code/frontend-web-ux/campus.ts) |
| [`@libraries/xmu-multiplayer/mount`](xmu-multiplayer/README.md) | Start live presence and chat when a compatible campus becomes playable. | [xmu-xiangan](../services/world-xmu-xiangan/source-code/frontend-web-ux/game.ts), [xmu-malaysia](../services/world-xmu-malaysia/source-code/frontend-web-ux/src/main.ts) |
| [`@libraries/telemetry`](telemetry/src/index.ts) | Start analytics after an eligible public view has rendered. | [sjtu](../services/world-sjtu/source-code/frontend-web-ux/main.ts), [suzhou](../services/world-suzhou/source-code/frontend-web-ux/src/main.ts) |
| [`@libraries/development-automation/asset-parts`](development-automation/README.md) | Split build assets into named or indexed parts and compute content hashes. | [changsha](../services/world-changsha/source-code/development-automation/assets.ts), [xmu-zhangzhou](../services/world-xmu-zhangzhou/source-code/development-automation/parts.ts) |

For other tasks, see the [campus controls and styles](campus-ui/README.md), [city geometry and rendering](city-runtime/README.md) and [build and preview tools](development-automation/README.md).

## Add a library to one service

1. In `services/<name>/package.json`, add the local package to `dependencies`. For example, the [Malaysia campus](../services/world-xmu-malaysia/package.json) uses `"@libraries/campus-ui": "file:../../services-libraries/campus-ui"`. Put build and test tools such as `@libraries/development-automation` in `devDependencies`. Keep the repository root free of dependencies.
2. Check the library's `peerDependencies`. For example, [city-runtime](city-runtime/package.json) expects the service to provide `three` at `0.187.0`. Run `bun install` with Bun 1.4.2 **in the service directory**. Review its `bun.lock` and commit the dependency and lock changes with the import.
3. Keep the import in the feature that uses it. For example, the route planner can import `{ pushNode, popNode }` from `@libraries/campus-ui/route-queue` inside its lazily loaded module. Opening a page should still work without downloading the planner. Keep map data, save formats, labels and server configuration in the service.

## Check service dependencies

Run this read-only check from the repository root. With no service names it lists every world and its declared libraries. It checks local package references, Bun lock entries, peer versions and the source files for explicit exports. The spelling and case of every directory and filename in an export must match the files on disk, even on a case-insensitive volume. It does not scan imports or run application code.

```sh
bun services-libraries/development-automation/tools/check-libraries.ts
bun services-libraries/development-automation/tools/check-libraries.ts --installed world-suzhou-nju world-xmu-xiangan
```

Use `--installed` after refreshing dependencies in the selected services. It also compares installed manifests, peer versions and the bytes of each public entry as resolved from the service. For packages listing `src` in `files`, it also checks for missing, extra or stale TypeScript and CSS files under `src/`. For example, editing a lazy module in `city-runtime` can leave the installed cockpit entry unchanged. Refresh the package in each affected service and repeat the check. Other file types and bundled output still need the service checks below.

## Verify a change

- After editing a library, run `bun install --frozen-lockfile` in each affected service to refresh its local copy. Check that the service resolves the exported path. If dependency metadata changed, update and review the lock first.
- Run the relevant package contracts from the service. For the queue, use `bun run --cwd ../../services-libraries/campus-ui test:route-queue`. Run the service's own checks, tests and build as well. See the [Nanjing University Suzhou campus scripts](../services/world-suzhou-nju/package.json) for an example.
- Exercise the affected routes with isolated test data. Compare the opening downloads, first interaction, repeat visits and largest asset with the previous build. Verify cancellation and late results when switching views.
- To roll back a shared change, revert dependent service integrations first, including their manifests and locks. Restore the package, refresh each service's local copy and repeat the affected checks.
