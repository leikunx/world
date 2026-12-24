---
name: world-create-service
description: Create a playable world-* service, rebuild a campus or city with City Sandbox Astra, or add a /sky-view campus overview with linked whitebox and sandbox modes and controls in all four corners. Use it to diagnose slow startup, high idle CPU, fan noise, mobile stalls, terrain, movement, or save traffic in a Three.js world.
---

# Build the dataset before the first playable route

## Run `$world-setup-project-env` first

Read and follow [`$world-setup-project-env`](../world-setup-project-env/SKILL.md) in the adjacent skill directory. Confirm that Bun works before running `bun run build:plan`. For a new service with no dependencies, check the repository root first. Once you declare real dependencies, install them inside the service and check again by package name. For an existing service, check its package directly. Before modeling, verify Sculta or Blender with the [modeling setup guide](../world-setup-project-env/references/modeling.md). You can run an existing webpage without installing Blender.

新建世界的第一项交付是 [地点测试数据集](../world-build-test-dataset/SKILL.md)。完成环境检查和下方 Astra 必读步骤后，先清点原始资料，按地点与机位确定验收依据，再选首条路线并建模。已有服务检查受影响地点。实现或优化后按 [验收与精修](../world-verify-and-refine/SKILL.md) 复测。

Identify the service, the player action, the visible problem, and what the user wants delivered. Start with evidence and tests in the service's `not-code/` directory. For slow startup, check [loading](references/performance.md). If the page keeps the CPU busy, the machine runs hot, or the fan gets loud, use `$world-optimize-performance` directly. Measure idle time, interaction, and recovery after returning from the background. If that skill is unavailable, use the bundled [rendering and wake-up checks](references/rendering.md). Test the public site only when the user asks for it.

## Read the bundled City Sandbox Astra before creating a service or rebuilding a scene

**Before choosing a site, planning a route, or modeling, read all 16 files in the bundled [City Sandbox Astra 1.3.0](references/city-sandbox-astra/workflow.md).** This English edition is based on [56ddeb5](https://github.com/KyrieAI-Lab/city-sandbox-astra/tree/56ddeb5357e42bec987b14a0d05d30a372f8accc). It works offline without a separate Astra install. To share the full workflow, place `world-create-service/`, `world-build-test-dataset/`, `world-verify-and-refine/`, `world-optimize-performance/` and `world-setup-project-env/` side by side in the target project's `.agents/skills/` directory. Start a new session there and use `$world-create-service`. For performance, save, or release work alone, go straight from the environment check to the relevant guide below.

Run the five commands in order from this skill's directory and read the full output of each. The script only displays files. Open any file directly if output is cut short. Without Bun, read the README, workflow, license, interface file, five topic guides, and seven scripts under `references/city-sandbox-astra/`. In that snapshot, `$S` refers to its `scripts/` directory. The original `SKILL.md` is named `workflow.md` here. The `--check` option verifies integrity only. You still need to read the files.

```sh
bun scripts/read-astra.ts 1
bun scripts/read-astra.ts 2
bun scripts/read-astra.ts 3
bun scripts/read-astra.ts 4
bun scripts/read-astra.ts 5
```

Apply these methods to the web with the [route checks](references/scene.md). Record sources for outlines, ground elevations, building heights, and facades separately. Verify control points and an independent distance. First make a rotatable whitebox overview. Check proportions, courtyards, and roads on the target device. Then try a route with a landmark, an ordinary building, and the ground between them. Inspect close views, rear faces, ground contact, and motion before expanding. Report verified facts, estimates, and gaps separately.

New services use [offline Sculta with local MCP](references/sculta.md) by default and pass GLBs to Three.js. Preserve the original project files of existing services. The bundled installation, model selection, and film examples explain how upstream uses Astra. For a web task, run the relevant steps and verify gameplay in a browser. For an oblique map, start with the [site survey](../world-build-test-dataset/references/survey.md). Use [height and camera calibration](references/reconstruction.md) to place buildings, then [verify the grid and walking views](../world-verify-and-refine/references/grid.md).

## Choose the check for the task

| Goal | First step | How to verify |
| --- | --- | --- |
| [Create a separate world](references/service.md) | Use the site's own coordinates and assets to go from an entrance to a landmark and back. | Both services run at once and keep separate saves. |
| [Add a campus whitebox and full-color sandbox](references/campus.md) | Open the whitebox at `/sky-view` by default. Support `/sky-view?mode=whitebox`, `/sky-view?mode=sandbox`, and old `/campus` deep links. | On desktop and touch, test the first gesture in both models, switching without moving the camera, selecting buildings and gates, revisiting, and arriving on foot. Browsing the overview leaves saves unchanged. |
| [Play within two seconds and keep mobile motion smooth](references/performance.md) | Measure actual movement from cold entry in both cameras. If a visible character blocks movement, [test a lighter rig](references/performance.md#start-walking-before-full-detail-arrives). | The player can move and ride while detail is delayed. Camera, pose and saved location survive the upgrade. Check the first drive, the longest frame and [model requests on WebKit](references/performance.md#check-model-downloads-in-webkit). |
| [Reduce heat and idle CPU use](references/rendering.md) | On one device, test rest, movement, key release, the map, and help. Record CPU, callbacks, DOM updates, and draws separately. | Repeated work stops at rest. Input wakes the scene, sharpness returns after motion, and resuming causes no jump. |
| [Reduce server load](references/performance.md) | Check request sources, save frequency, and static compression. | Normal play makes zero `/api/save` requests, reopening restores progress, and Bun serves only APIs. |
| [Match a real place and make it walkable](references/scene.md) | Check photos and cross sections. Correct the model, support surfaces, and collisions together. | Repeat matching views, walk both ways, turn to see the rear, and check motion and ground contact throughout. |
| [Deliver by scene](references/service.md) | Build on the workstation. Check the target and the rollback version. | Distinguish local success, a GitHub commit, live gameplay, and events stored in analytics. |

For a new campus, follow the [campus guide](references/campus.md) to set boundaries for the campus and the requested nearby blocks. Use Siming's four corners for location, tools, movement, and scene actions in the walk and both overview modes. Keep the center clear. Use the [browser test example](assets/campus-load.mjs) to check direct links and cold startup separately. You can do this without fetching the Siming project.

After the first route works, run the [local rendering checks](references/rendering.md) during motion and at rest. When changing the main loop, sharpness during motion, or background recovery, read `.agents/skills/world-optimize-performance/SKILL.md` if available. The bundled scripts can also measure performance on their own.

World examples are optional. Their paths start at the project root. If present, `services/world-changsha-mingde/not-code/README.md` covers the Mingde whitebox, facades, and tests. Use `$world-setup-project-env` for Siming setup and `$handoff-world-xmu-xiangan` for the Xiang’an handoff. Verify each new site's names, scale, routes, vehicles, and artwork independently.

Reproduce one issue at a time and record the effect of each change. Keep one handoff line in this format.

`commit and scene | device and network | action | before and after | evidence path | gaps and next step`

Retest the parts affected by the change and their shared dependencies. Before release, run `bun run build:dev` on the workstation. Keep checkout, dependency installation, builds, and compression off the Azure VM. Stay within the current release authorization.

## Evolution contract

Keep task results in local goal records. Separate proposals from verified findings. Update this skill only when a later test confirms a benefit or a stable safety or operating constraint. Record the reason, change, evidence, scope, and when to revert in the [maintenance log](references/evolution-log.md). Verify new guidance again before relying on it. This skill grants no extra permissions.
