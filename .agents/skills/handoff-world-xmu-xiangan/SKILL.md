---
name: handoff-world-xmu-xiangan
description: Build or resume world-xmu-xiangan, the Xiamen University Xiang’an campus in leikunx/world. Use this handoff to move from site research and Blender modeling with City Sandbox Astra to a playable Three.js campus, testing, and release planning.
---

# Xiamen University Xiang’an campus handoff

Build a separate service at `services/world-xmu-xiangan`. Players should enter through a gate supported by real references, reach departments and public buildings by road, fly to rooftops, and check their location in a campus model. Preserve the Siming map, entrances, saves, and deployment in `services/world-xmu`.

Identify whether the user wants research, modeling, implementation, testing, or release. For a plan or handoff, give the next developer a practical plan and a list of missing evidence. For implementation, follow the steps below through verification. Check the scope of authorization separately for publishing code, deploying a site, and changing infrastructure.

## Resume existing work

Use `git rev-parse --show-toplevel` to find the repository root. Read `AGENTS.md` and `README.md` there. Check `git status --short --branch`, `git log -1`, and `bun run build:plan`. Inspect the target directory, model inventory, data versions, completed routes, and pending edits. Preserve other people's work. For first-time setup, use [`$world-setup-project-env`](../world-setup-project-env/SKILL.md). For modeling, see [Blender on Windows and macOS](../world-setup-project-env/references/blender.md). Development can run locally without private plugins or a cloud account.

## Start with one route the player can complete

1. **Check today's campus.** Read the [site, schools, and terrain survey](references/survey.md). First consider the South Gate, main buildings, Dewang Library, lakeshore, and one school entrance. Verify what is there and where people can go. Start with a base map carrying source IDs, a scene list, longitudinal and cross sections, and open questions. Use Xiang’an's own locations, coordinate origin, water level, and flight paths.
2. **Build in Blender first.** Follow [whitebox, assembly, and export](references/modeling.md) with the included [City Sandbox Astra](../city-sandbox-astra/SKILL.md). Run the synthetic courtyard test before working on real footprints. Inspect the main buildings, ordinary neighbors, roads, and waterfront from matching viewpoints. Keep an editable project and reopen it for checks before web integration.
3. **Make the route playable.** Read [service setup, controls, and release](references/service.md). Connect spawning, walking, driving, landing, saves, and map location before extending the same approach across campus. Check what blocks the view, where a player can pass, and what blocks movement together. Use Three.js for web interaction.
4. **Verify the requested scope.** Compare real photos, Blender views, and actual desktop and mobile frames for each scene. Link schools, scenes, assets, and tests. List unseen rear facades, unknown elevations, and inferred structures. Run relevant Siming regression tests. For an authorized release, build and package on the workstation. Send only verified artifacts to the Azure VM.

## Leave a usable handoff

Keep the scope, reference date, sources and permissions, coordinate and height datums, scene index, rebuild commands, asset versions, and test results in the new service's `not-code/` directory. Report the current commit, working entry points, routes tested, open questions, and the next reproducible check. Distinguish local results, GitHub publication, the live version, and confirmed analytics records. Keep temporary captures, private files, conversations, and images without redistribution rights out of public commits.

## Evolution contract

Keep task results in the local goal record. Separate proposals from proven guidance. Update this skill once a later run confirms a benefit or a stable safety or operating constraint. Record the reason, exact change, evidence, scope, and when to revert. Validate it again before reuse. Skill updates grant no extra permissions.
