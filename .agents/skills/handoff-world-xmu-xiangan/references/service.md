# Make Xiang’an a separate playable service

## Add the service to World

Read `AGENTS.md`, `package.json`, `deployment/scripts/inventory.ts`, and `deployment/scripts/tests/inventory.test.ts` at the repository root. Use the Xiang’an names below and check which ports and domains are available. You can add the code and register the service in the same change. Registration alone does not set up DNS.

| Location | What to do |
| --- | --- |
| `services/world-xmu-xiangan/` | Create a Bun package named `world-xmu-xiangan` with its own `bun.lock` and `tsconfig.json`. Bring over Siming tools and reusable code as needed. Keep `source-code/{frontend-web-ux,backend-service,development-automation,blender,osm}`, `models/`, `data/`, and `not-code/`. Avoid copying the Siming asset collection, old photos, runtime directories, or keys. |
| `services-libraries/` | Move code into an `@libraries/*` package only when both services use it. Install dependencies from each service. Keep school names, coordinates, and browser globals out of shared code. |
| `nginx-routing/production.json` | Add a `services` entry with a unique hostname, port, and unit. Set `mode: api`, `staticRoot`, `health`, `data`, and `originVariable`. Suggested variables are `WORLD_XMU_XIANGAN_ORIGIN` and `WORLD_XMU_XIANGAN_DATA_DIRECTORY`. Give Xiang’an its own save cookie, database, browser storage keys, and version ID. |
| `nginx-routing/` and the root `README.md` | Add a site in `nginx/sites-available`, a relative link in `sites-enabled`, and a `systemd` unit. Bind the API to loopback. Give it its own service path and data directory. Update commands, the site list, and verification tests. Preserve Siming's default commands, certificates, and verification files. |
| The new service's `source-code/` | Give Vite, the API, and Playwright their own ports. Avoid Siming's development ports 5298/3022 and test ports 5328/3138. Set up the proxy, `/api/health`, `/api/version`, and `/api/save`. Keep tests in the owning area's `tests/` directory. |

Run `bun install` in the new package to create its lockfile. Use `bun install --frozen-lockfile` on later installs. Keep support for Bun 1.4.2, Vite, Three.js r187, and WebGL 2. Siming's `source-code/development-automation/build.ts` reads `siming.glb`, and the backend checks depend on local landmarks. Replace those inputs and tests. Search for leftover Siming assets, map IDs, service names, paths, ports, domains, and environment variables. Xiang’an must run without another service's `dist/` or server process.

## Connect the model to gameplay

Review the Siming [game entry point](../../../../services/world-xmu/source-code/frontend-web-ux/src/pages/home/main.ts), [geography queries](../../../../services/world-xmu/source-code/frontend-web-ux/src/pages/home/geography.ts), [roofs](../../../../services/world-xmu/source-code/frontend-web-ux/src/pages/home/roof-surfaces.ts), and [campus overview](../../../../services/world-xmu/source-code/frontend-web-ux/src/campus/main.ts). Use Xiang’an's own terrain, roads, entrances, walkable surfaces, collision shapes, scenes, and camera settings. The player view and the overview must share locations and source IDs.

- Keep the original game name, XMU Campus Tour. Show Xiang’an Campus in the campus picker, share title, and map. Check the license for the university emblem and inspect it at each icon size. Support `/`, `/?place=…&angle=…`, `/campus?mode=sandbox&topic=…`, and redirects from `/campus.html`. Preserve parameters and test the fallback for an invalid place.
- On desktop, click the canvas to lock the pointer and move the mouse to look around. The first Esc releases the pointer. The next Esc opens the map. Handle buttons, dialogs, touch drags, and joystick input separately. At the starting gate, offer a drivable sports car with a green electric vehicle plate. Use the Fujian province character (U+95FD) followed by `D·168888`. Test WASD, E to enter or exit, F to take off or land, and B to switch powered flight modes.
- Tilt forward slightly and keep some horizontal speed during takeoff and landing. Slow down smoothly near the ground. For a parachute landing, detach from the powered vehicle first. Show only the player and chute. Stow the chute on contact and resume walking. Keep the chute out of the vehicle picker. Test actual roof heights, edges, masts, takeoff after landing, and save restoration on each building. Use Xiang’an references to check overhead clearance, two-way riding, and collisions with the upper level under arcades and underpasses. Siming's Furong Tunnel has its own geometry.
- Read how Siming [syncs saves](../../../../services/world-xmu/source-code/frontend-web-ux/src/pages/home/persistence.ts). Show the scene during a slow initial read and protect existing saves from default state writes. Test retries, conflicts, lost responses after successful writes, and recovery from offline use. Check that neither campus reads the other's coordinates or overwrites its saves.
- Follow the [quality rules](../../../../services/world-xmu/source-code/frontend-web-ux/src/shared/quality.ts). Use JavaScript to choose high quality on desktop and reduce pixel count, shadows, and distant detail on phones and tablets. Keep roads, collisions, and access the same. Test iPads with a desktop user agent and touchscreen laptops. Use instancing, loading by area, levels of detail, and shared assets. Load the spawn point or linked destination first so the player can act quickly.

## Verify and deliver

Run these commands from the repository root **after implementing and registering the new service**. Include type checks, formatting, the build, unit tests, and output checks in the service's `build:dev`. The root `dev`, `test`, and `start` commands may still default to Siming.

```sh
export WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)"
export WORLD_XMU_XIANGAN_DATA_DIRECTORY="$(mktemp -d)"
bun run build:plan
bun run build --service world-xmu-xiangan
bun run build:dev
bun run --cwd services/world-xmu-xiangan test:e2e
bun run --cwd services/world-xmu test:e2e quality.e2e.ts flight.e2e.ts persistence.e2e.ts
```

Check that each service appears once in the plan. Run `bun run --cwd services/world-xmu-xiangan dev` to check the new ports and API identity. Test the built output separately. In desktop Chrome and on a touch device, travel from the gate to a school, the lake, and a rooftop. Restore a save and select a place in the overview. On a Mac, use Safari in iOS Simulator to check both orientations, safe areas, and touch input.

Record the device, network, cold-cache time to the first frame and first input, bytes transferred, frame times, memory, resource errors, and before-and-after images from matching viewpoints. Run Siming regression tests for affected features. List automated checks, visual checks, and gaps separately.

## Release only when authorized

- Serve static HTML, JS, CSS, and models directly from `dist/client/` through Nginx. Keep just the entry point and essential metadata in HTML. Use Bun only for APIs. Do not use server-side rendering. Generate and check Brotli, gzip, and the asset manifest on the workstation. Return a real 404 for a missing static file. Use separate cache rules for pages and versioned assets.
- Read `nginx-routing/README.md`. Check `deployment/scripts/package-release.ts`, `send-release.py`, `receive-release.py`, `activate-release.sh`, and `deploy-production.sh` for Siming-specific service names, file lists, or target checks. Adapt and test packaging, receipt, activation, and rollback for the selected service before using these scripts for Xiang’an. Give each service its own release directories, runtime user, and data paths.
- Use the workstation for checkout, dependency installation, model generation, tests, builds, compression, and packaging. Verify a clean commit, the target repository, a normal fast-forward, and the current live version. Send only verified artifacts to the Azure VM. Verify hashes and the current version there, activate the release, check health, and roll back on failure. Preserve saves and old releases. If the transfer or activation result is unclear, inspect `/api/version` and the actual link target before retrying.
- Check HTTPS, the service name at `/api/health`, the commit at `/api/version`, actual JS and model downloads, gameplay on both device types, and saves. Check CPU, memory, disk, and processes per host. Avoid registering the same host twice. Keep separate evidence of the release and the GitHub push.
- For analytics, check the [shared frontend code](../../../../services/world-xmu/source-code/frontend-web-ux/src/shared/) for `telemetry.ts` if your version includes it. Load the analytics client once per visit to `/` or `/campus` on the production domain and respect Do Not Track. Proxy `/_telemetry/client.js`, `/_telemetry/config`, and `/_telemetry/v2/track` separately in Nginx. If authorized to maintain `leikunx-website`, check the new site and allowed origins in `services/analytics/source-code/backend-service/sites.json` and `nginx-routing/nginx/conf.d/leikunx-telemetry.conf`. Exclude query strings, URL fragments, and saves. With a normal visit, verify the collection request, the received count, and the stored event on the [seven-day dashboard](https://analytics.leikunx.com/?timeRange=7d). A listed site can still have zero events.
