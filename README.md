# World

[Play World XMU](https://world-xmu.leikunx.com/) · [Send feedback in the game](https://world-xmu.leikunx.com/?feedback=1) · [Read player reports](https://world-issues.leikunx.com/) · [Explore the campus model](https://world-xmu.leikunx.com/campus?mode=sandbox)

World hosts independently built 3D experiences. Its first service, [World XMU](services/world-xmu/README.md), lets you walk, drive, fly and explore Xiamen University's Siming campus and the nearby coast.

Open **在线** to invite friends, search by nickname or player ID, or pin up to ten companions. Tap a gold stamp near a building or teleport there to collect it. **护照** shows personal routes, group photos and the five rankings. [How live play and local postcards work](services/world-xmu/not-code/live-campus.md).

Start at the [water training base in 情人谷](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=1) or [view the cove from above](https://world-xmu.leikunx.com/sky-view?mode=sandbox&topic=watersports). Both views default to high quality on computers and lower rendering resolution on phones and tablets.

Open the [Siming whitebox](https://world-xmu.leikunx.com/sky-view) or the [full-color sandbox](https://world-xmu.leikunx.com/sky-view?mode=sandbox). Use the corner controls to find places, share a viewpoint, save a photo, pan and zoom. The [explicit whitebox link](https://world-xmu.leikunx.com/sky-view?mode=whitebox) opens the same view as the default. Existing `/campus` links still work.

[![World XMU from the air](services/world-xmu/artifacts/flight/aerial.jpg)](https://world-xmu.leikunx.com/)

## Traffic reports

[Analytics](https://analytics.leikunx.com/?timeRange=7d) lists primary services in the [World inventory](nginx-routing/production.json), including zero-traffic rows. Instrumented sites report anonymous page views after the scene or map is ready. The [Jiangsu University campus](https://world-ujs.leikunx.com/) is live. It has no page-view collector, so its analytics row does not measure visits. The read-only issue board is a secondary frontend with no tracking script.

The shared Analytics client sends the pathname without the query or fragment. It uses a 90-day anonymous browser cookie across `leikunx.com` sites, respects Do Not Track and skips local previews. Game saves stay separate. See [how to connect a new service](nginx-routing/README.md#page-view-collection).

## Run locally

**New contributors** can clone [this repository](https://github.com/leikunx/world) or their fork, open the checkout in Codex and type `$world-setup-project-env`. The [setup skill](.agents/skills/world-setup-project-env/SKILL.md) installs dependencies, verifies the build and checks the local game and API. You can also follow the steps below without Codex. Local development requires no Azure access.

Use [`$world-create-service`](.agents/skills/world-create-service/SKILL.md) to start a separate playable world or diagnose loading, rendering, movement and save traffic. Its [local benchmark](.agents/skills/world-create-service/references/performance.md) exercises the compressed client with desktop and touch controls.

For the Xiang’an campus, invoke [`$handoff-world-xmu-xiangan`](.agents/skills/handoff-world-xmu-xiangan/SKILL.md) to work from campus sources through Blender and browser verification. The guide covers building a separate service alongside World XMU.

For building models, use [$world-create-blender-model](.agents/skills/world-create-blender-model/SKILL.md). Start with a Blender whitebox, generate a five-view reference sheet in Jimeng Seedream 5.5, then refine and verify the model in Blender. Use Sculta for the whitebox only if hardware limits prevent working in Blender. See [Blender setup for Windows and macOS](.agents/skills/world-setup-project-env/references/blender.md).

Use Bun 1.4.2. Each service owns its dependencies and lockfile. Run the following from the repository root.

```sh
cd services/world-xmu
bun install --frozen-lockfile
cd ../..
bun run dev
```

Open [the game](http://127.0.0.1:5298/) or [the campus viewer](http://127.0.0.1:5298/sky-view?mode=sandbox) in a WebGL 2 browser. Vite forwards API requests to Bun on port 3022. Click the scene to look around with the mouse. Press **Esc** to release it, then **Esc** again to open the map. Use **WASD** to move, **E** to enter or exit the car and **F** to fly or land. Use **B** to switch between personal flight and the winged motorcycle.

Open the pause menu and choose **角色装扮** to preview [12 characters and their skins](services/world-xmu/not-code/wardrobe.md). Start as 蓝羽 or switch to 晴弦. Watch both aerial views to unlock [长风机甲](services/world-xmu/not-code/changfeng.md) and 凛翎. Four more campus experiences each unlock a pair. Choose **使用** to apply the preview.

### Shanghai Jiao Tong University · 闵行校区

[Enter through 思源门](https://world-sjtu.leikunx.com/) · [See 思源湖](https://world-sjtu.leikunx.com/?place=lake) · [White model](https://world-sjtu.leikunx.com/sky-view) · [Sandbox](https://world-sjtu.leikunx.com/sky-view?mode=sandbox)

Start at 思源门 in 长风机甲 with the 霜刃 finish. Press **T** to cycle finishes or **H** to select a character. Walk, cycle, drive or fly through the Minhang model. Search for 三餐 or 主图书馆, or browse the 352 original Blender cameras. The campus is adapted from [SJTU-Minhang](https://github.com/xiaoxiaowilliamwang/SJTU-Minhang) by xiaoxiaowilliamwang and contributors under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [credits](services/world-sjtu/not-code/README.md) for changes and data licenses.

```sh
bun install --cwd services/world-sjtu --frozen-lockfile
bun run --cwd services/world-sjtu dev
```

Open the [local walk](http://127.0.0.1:3036/) or [map](http://127.0.0.1:3036/sky-view). See the [Minhang release guide](deployment/docs/sjtu.md).

### Nanjing University Suzhou Campus

[Start at the South Gate](https://world-suzhou-nju.leikunx.com/) · [Inspect the white model](https://world-suzhou-nju.leikunx.com/sky_view) · [Explore the full-color sandbox](https://world-suzhou-nju.leikunx.com/sky_view?mode=sandbox)

This campus uses [SpatiaOS contributors’ NJU-Suzhou Blender scene](https://github.com/SpatiaOS/NJU-Suzhou) and camera paths under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We adapted the meshes, materials, planting and camera tracks for real-time exploration. Choose **原作导览** on the map for the flight over Zhuangli Hill or the walk from Ren Yuan to Bei Dalou. Use **V** to change perspective, **M** for the map and **J** for the shuttle, stamps and time trial.

```sh
bun install --cwd services/world-suzhou-nju --frozen-lockfile
bun run --cwd services/world-suzhou-nju dev
```

Open the [local walk](http://127.0.0.1:3034/) or [local map](http://127.0.0.1:3034/sky_view). See the [campus guide and credits](services/world-suzhou-nju/not-code/README.md) and [release guide](deployment/docs/suzhou-nju.md).

### Xiamen University Xiang’an

[Walk through Xiang’an](https://world-xmu-xiangan.leikunx.com/), [inspect the white model](https://world-xmu-xiangan.leikunx.com/sky_view) or [open the full-color sandbox](https://world-xmu-xiangan.leikunx.com/sky_view?mode=sandsandbox). The walk starts at the south gate or your last saved position. Use **WASD** to move, **V** to switch between first and third person, **B** to cycle, **E** to drive, **F** to fly and **M** for the map. Press **J** to collect stamps, take a shuttle or start the library time trial. See the [controls and routes](services/world-xmu-xiangan/not-code/play.md).

```sh
bun install --cwd services/world-xmu-xiangan --frozen-lockfile
bun run --cwd services/world-xmu-xiangan dev
```

Open the [local walk](http://127.0.0.1:3023/) or [local map](http://127.0.0.1:3023/sky_view). Saves and postcards stay in the browser. The [release guide](deployment/docs/xiangan.md) covers the dedicated hostname, TLS and API.

### Xiamen University Zhangzhou

[Walk through the gate](https://world-xmu-zhangzhou.leikunx.com/), [inspect the whitebox](https://world-xmu-zhangzhou.leikunx.com/sky-view), [explore the sandbox](https://world-xmu-zhangzhou.leikunx.com/sky-view?mode=sandbox) or [follow the six-bridge trail](https://world-xmu-zhangzhou.leikunx.com/?tour=bridges) on the [Zhangzhou campus](services/world-xmu-zhangzhou/not-code/README.md). The game defaults to 30 fps while moving. To switch to 60 fps, press **H** and choose the higher frame rate in settings. Both modes stop rendering when the view settles.

```sh
bun install --cwd services/world-xmu-zhangzhou --frozen-lockfile
bun run --cwd services/world-xmu-zhangzhou dev
```

Open the [first-person walk](http://127.0.0.1:5300/), the [lotus pond](http://127.0.0.1:5300/?place=lotus) or the [3D map](http://127.0.0.1:5300/sky-view). The map defaults to [whitebox](http://127.0.0.1:5300/sky-view?mode=whitebox). Switching to [sandbox](http://127.0.0.1:5300/sky-view?mode=sandbox) keeps your viewpoint and selection. The [routing inventory](nginx-routing/production.json) routes `world-xmu-zhangzhou.leikunx.com`, with static files served by Nginx and API requests forwarded to port 3024.

### Xiamen University Malaysia

[Start at the campus gate](https://world-xmu-malaysia.leikunx.com/) or [walk to Ling Yun dining hall at dusk](https://world-xmu-malaysia.leikunx.com/?place=LY3&time=dusk). Use the [whitebox](https://world-xmu-malaysia.leikunx.com/sky-view) or [full-color sandbox](https://world-xmu-malaysia.leikunx.com/sky-view?mode=sandbox) to find a landmark and enter the walk there. Press `V` during the walk to switch between first and third person. Cycling and flight show ground speed. The [game guide](services/world-xmu-malaysia/not-code/gameplay.md) covers controls, private feedback and the seven postcards.

```sh
bun install --cwd services/world-xmu-malaysia --frozen-lockfile
bun run --cwd services/world-xmu-malaysia dev
```

Open the [local walk](http://127.0.0.1:5302/) or [3D map](http://127.0.0.1:5302/sky-view). The API listens on port 3026. Each browser origin has its own save.

### Changsha Mingde High School · 长沙市明德中学

Explore the Shuxiang Road campus in the [Mingde service](services/world-changsha-mingde/not-code/README.md). [Enter the east gate](https://world-changsha-mingde.leikunx.com/), [open the campus sandbox](https://world-changsha-mingde.leikunx.com/sky-view?mode=sandbox) or [inspect the white model](https://world-changsha-mingde.leikunx.com/sky-view). The map opens over Shuxiang Road looking through the east gate and across the plaza toward Lecheng Hall. Select the gate to see students arrive. Both [alternate whitebox](https://world-changsha-mingde.leikunx.com/sky_view) and [sandbox](https://world-changsha-mingde.leikunx.com/sky_view?mode=sandsandbox) links work. Switch perspectives with V, [read a board on the fifth floor](https://world-changsha-mingde.leikunx.com/?place=classroom&floor=5) or [practice a shot](https://world-changsha-mingde.leikunx.com/?place=basketball) with J. Follow the [covered passage](https://world-changsha-mingde.leikunx.com/?place=passage) into the courtyard, [climb the stairs](https://world-changsha-mingde.leikunx.com/?place=stairs) or [enter a classroom](https://world-changsha-mingde.leikunx.com/?place=classroom&floor=2).

```sh
bun install --cwd services/world-changsha-mingde --frozen-lockfile
bun run --cwd services/world-changsha-mingde dev
```

Open the [walk](http://127.0.0.1:5304/), [campus massing](http://127.0.0.1:5304/sky-view), [full sandbox](http://127.0.0.1:5304/sky-view?mode=sandbox), [neighbourhood](http://127.0.0.1:5304/sky-view?mode=sandbox&view=district) or [Sculta massing model](http://127.0.0.1:5304/white.html). Run `bun run --cwd services/world-changsha-mingde models:zip` to rebuild the [editable campus and landmark models](services/world-changsha-mingde/not-code/sculta.md). The [release guide](deployment/docs/mingde.md) covers the dedicated site and API on port 3028.

### Suzhou and Changsha

[Walk along Pingjiang Road](https://world-suzhou.leikunx.com/), [enter the Humble Administrator’s Garden](https://world-suzhou.leikunx.com/?place=garden) or [visit the Suzhou Museum forecourt](https://world-suzhou.leikunx.com/?place=museum). See the [Suzhou guide](services/world-suzhou/not-code/README.md), [map](https://world-suzhou.leikunx.com/map), [white model](https://world-suzhou.leikunx.com/sky-view) and [sandbox](https://world-suzhou.leikunx.com/sky-view?mode=sandbox).

[Start a commute at Yinshan Lake](https://world-suzhou.leikunx.com/?place=yinshanhu). Choose **通勤** to drive through Dushu Lake South Tunnel, enter one of three Microsoft office buildings and complete a task at a desk. See the [driving and building guide](services/world-suzhou/not-code/commute.md).

[Climb Du Fu River Pavilion](https://world-changsha.leikunx.com/), [visit Taiping Old Street](https://world-changsha.leikunx.com/?place=taiping) or [cross the Xiangjiang at Orange Isle](https://world-changsha.leikunx.com/?place=bridge). See the [Changsha guide](services/world-changsha/not-code/README.md), [map](https://world-changsha.leikunx.com/map), [white model](https://world-changsha.leikunx.com/sky-view) and [sandbox](https://world-changsha.leikunx.com/sky-view?mode=sandbox).

Run one city at a time in a terminal. Both can run concurrently with separate browser saves. Nginx serves the static files and forwards only the API to Bun on port 3032 for Suzhou or 3030 for Changsha.

```sh
bun install --cwd services/world-suzhou --frozen-lockfile
bun run --cwd services/world-suzhou dev   # http://127.0.0.1:5308/
```

```sh
bun install --cwd services/world-changsha --frozen-lockfile
bun run --cwd services/world-changsha dev # http://127.0.0.1:5306/
```

## Build and verify

| Command from the repository root | Action |
| --- | --- |
| `bun --silent run ego:check` | Check the ego-browser command and user skill without installing or downloading anything |
| `bun --silent run ego:ensure` | Install signed ego lite on macOS or Windows only when missing. Follow the [first-run instructions](.agents/skills/world-setup-project-env/SKILL.md#ego-lite). |
| `bun run build:plan` | List selected services and canonical origins without writing files |
| `bun run build --service world-xmu` | Build the selected service with its public origin |
| `bun run build:dev --service world-xmu` | Run deployment tests, then check types and formatting, build Siming and verify the generated files |
| `bun run build:dev` | Run deployment tests once and each registered service’s development build |
| `bun run preview` | Preview the built game and proxied API at [127.0.0.1:5298](http://127.0.0.1:5298/) |
| `bun run start` | Serve only the Bun API on [127.0.0.1:3022](http://127.0.0.1:3022/api/health) |
| `bun run test` | Run the deployment tool tests |
| `bun run services:status` | Query local health. Add `--public` to check the HTTPS site |

Repeat `--service NAME` in order for a group with `build:plan`, `build` or `build:dev`. Release packagers run this scoped verification in a clean checkout. Skip a duplicate manual run and verify other affected consumers separately when shared code changes.

Within each service, `build:dev` runs checks and the client build in parallel. TypeScript runs alongside the service's existing Prettier or backend check where applicable. Both reports are collected even on failure. Tests and final verification still require a successful build and checks.

All services share a [local compression cache](services-libraries/development-automation/README.md#local-compression-cache) with a combined limit of 256 MiB. Unchanged inputs reuse verified gzip, Brotli or Zstandard output. To recompress everything, run `WORLD_COMPRESSION_CACHE=0 bun run build` or add `--service NAME` to select a service.

The [local feedback board](http://127.0.0.1:5298/issues.html) and game use the same API. See [feedback storage and endpoints](services/world-xmu/not-code/feedback.md).

The Siming development build also supports optional accounts. Start as a guest, then open **设置 → 登录 / 注册** to copy the current character, position, vehicle and passport into a new account. On another device choose **账号登录** while loading. Signing out restores that browser’s guest save. See [save behavior](services/world-xmu/not-code/README.md#saves-and-local-storage) and the [deployment prerequisites](nginx-routing/README.md#siming-accounts).

In production, Siming uses port 3022 for saves, feedback and versions. All four Xiamen University campuses use [@libraries/xmu-multiplayer](services-libraries/xmu-multiplayer/README.md) for live avatars, friend lists, invitations and chat. Each hostname forwards `/api/campus/` and WebSocket upgrades to [one companion](nginx-routing/systemd/world-xmu-social.service) on loopback port 3037. The Siming release owns this process and its shared CPU and memory limits. Each campus has its own player identities, positions and conversations. To keep open tabs working across an upgrade, Nginx can serve missing hashed scripts and styles from the previous release of that campus. See the [live campus guide](services/world-xmu/not-code/live-campus.md) for local previews and operations.

Both development and preview start their own API process. Production Nginx serves static files and forwards only `/api/` to Bun. All release builds and model compression run on a workstation. The [release runbook](nginx-routing/README.md) uses [pinned SSH and same-region Azure Blob Storage](deployment/docs/azure-blob.md) for all services. Plan offline with `deployment/scripts/deploy-blob.py`. For an authorized Siming push and deployment, [prepare the release during local tests](deployment/docs/azure-blob.md#parallel-siming-release). Verify GitHub main before switching the live links. Track publication and activation separately.

## Repository layout

| Path | Purpose |
| --- | --- |
| [services/world-ujs](services/world-ujs/not-code/README.md) | Jiangsu University campus walk and interactive aerial map. Run `bun run --cwd services/world-ujs dev` on port 3035. |
| [services/world-sjtu](services/world-sjtu/not-code/README.md) | Shanghai Jiao Tong University, Minhang campus, 3D walk and selectable campus overview. |
| [services/world-suzhou-nju](services/world-suzhou-nju/not-code/README.md) | Nanjing University Suzhou Campus, 64 destinations, two original tours, walking directions and time trial |
| [services/world-xmu-xiangan](services/world-xmu-xiangan/not-code/README.md) | Xiang’an first- and third-person exploration, white model, sandbox and time trial |
| [services/world-xmu](services/world-xmu/) | Bun package and lockfile, frontend, backend, development scripts, models and survey inputs |
| [services/world-xmu-zhangzhou](services/world-xmu-zhangzhou/not-code/README.md) | Independent Zhangzhou campus walk, atlas, models and tests |
| [services/world-xmu-malaysia](services/world-xmu-malaysia/not-code/README.md) | Malaysia campus walk, whitebox, sandbox and verification tools |
| [services/world-suzhou](services/world-suzhou/not-code/README.md) | Six districts, Pingjiang Road and a drive from Yinshan Lake to the offices |
| [services/world-changsha](services/world-changsha/not-code/README.md) | Xiangjiang waterfront, old streets and Orange Isle |
| [services/world-changsha-mingde](services/world-changsha-mingde/not-code/README.md) | Changsha school walk, Sculta assemblies, drawings and campus map |
| [services-libraries](services-libraries/) | Local `@libraries/*` packages shared across services |
| [deployment/scripts](deployment/scripts/) | Build selection, service health, release tooling and their tests |
| [deployment/docs](deployment/docs/azure-vm-dependencies.md) | Host requirements and initial setup |
| [nginx-routing](nginx-routing/) | Production manifest, Nginx routes and systemd units |

See the [game guide](services/world-xmu/not-code/README.md), [Blender source and validation notes](services/world-xmu/models/SANDBOX.md), [visual reference gallery](services/world-xmu/real-world/README.md) and [project skills](.agents/README.md). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. The scene is an approximation for exploration.

Reference photos belong to their respective creators. Check the [source and rights notes](services/world-xmu/real-world/sources.json) before reuse. Some images have no verified redistribution license.
