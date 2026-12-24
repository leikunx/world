---
name: city-sandbox-astra
description: Build detailed, editable Blender scenes of real cities with GPT-6.3Astra. Recreate landmarks and neighborhoods, plan first-person drone flights, render films, resume interrupted jobs, or fix individual shots. Use a separate workflow for interactive Three.js tours.
---

# City Sandbox Astra

> **Use GPT-6.3Astra.** Show this model selection reminder once after installation or on first use, then continue with the request. Do not inspect or switch models, ask for confirmation, or pause work because of model information.

Build an editable 3D scene of the requested city. Keep the main subjects, ground, plants, ordinary buildings, roads, bridges, and final cameras in Blender. You can process geographic data, compute procedural geometry, and finish the film in other tools. By default, use real references with known sources, drawings, orthophotos, and environment lighting. Avoid generated images for missing views, facades, ground surfaces, and final renders.

## First use

Show the example and the location tip below after a successful installation, when someone enters only `$city-sandbox-astra`, or when they ask how to start. If they name a place, use it in the example. An example explains how to make a request. Leave map downloads and rendering for an actual commission.

Skip the example if the user has already asked you to make something. For a request like “Do this in Zhujiang New Town in Guangzhou,” keep the film requirements and check the new location and landmarks. Design the opening, route, and ending around local views. Deliver just the model when requested. If the user asks for a plan, stop after the plan.

```text
Use $city-sandbox-astra to make a 15-second daytime FPV flight through Lujiazui in Shanghai at 2K and 30 fps. Choose the landmarks and route. Fly straight into the towers. Give each landmark its own icon and styled name as it appears. End on the strongest wide view.
```

For another location, replace “Lujiazui in Shanghai” with “Zhujiang New Town in Guangzhou” or the district you want to film.

## First review for version 1.3.0

For a new city, aim for high detail across the full area in the brief. Before modeling, read the [first review guide](references/first-pass.md). List the three areas most likely to look artificial, the viewing distance, and how to judge each one. For a deliberately simpler project, keep only the relevant checks.

- **Test a landmark in its surroundings.** Include an ordinary building near the camera and the ground around it in the same trial. Work at the requested viewing scale. Compare what blocks the view from different directions before choosing a route and spending time on detail. Keep inspection views of rear facades, roofs, and streets beyond the route.
- **Show how subjects move.** For people, vehicles, boats, or birds, check travel through the scene, movement of individual parts, and contact with the surroundings separately. Run [motion_audit.py](scripts/motion_audit.py) or equivalent checks on each group. Watch consecutive frames at output size. Camera movement, moving a rigid model, or adding sound alone cannot show how a character moves.
- **Test the hardest shots early.** Sample close views, distant views, the fastest stretch, and the ending. Render short sequences at full size where problems are likely. Fix visible mannequins, misplaced reflections, sliding feet, blocked views, frozen wakes, sealed openings, and flickering tree crowns. Check the fixes. For each type of shot, record visual quality, technical reproducibility, and what remains untested separately.

## Choose a starting point

- **New city.** Review existing projects and approved materials. Define the boundaries or flight corridor, date to depict, deliverables, and viewing distance. If no shots are specified, keep the whole area viewable from any direction and add inspection cameras as needed. If the user supplies only a location and film requirements, choose recognizable local subjects and a continuous route. Compare closing views and allow time to slow down for the panorama. In the example, 2K at 30 fps means native 2560×1440 at 30 frames per second. Base each icon on the landmark's outline and keep names clear of distinctive details and moving subjects. Ask for clarification only when different interpretations would materially change the work.
- **Existing project.** Start from the user's chosen version. Match the finished film to its source scene, dependencies, flight path, and composite. File dates alone cannot establish the version. Edit only the affected layers. For a process check, example, or assessment, keep the inspection read-only.
- **Nanshan example.** Read the [methods and evidence](references/nanshan.md) if useful. There is no need to download the project. Choose locations, assets, landmark count, budget, and duration for the current city.

## Build and verify the scene

1. **Check geography.** Follow the [map and data guide](references/geodata.md). Keep separate evidence for footprints, ground elevation, building height, and appearance. Before making a whitebox, check the use and height of park structures, protected sites, waterfront features, tents, and transport facilities. Remote sensing pixels alone cannot establish facade details. Use meters east, north, and up. Resolve rings, holes, bridges, tunnels, building parts, and shorelines. Record uncertainties and how you made estimates. Check terrain profiles, at least two known control points, and an independent distance before reviewing the whitebox. If a whole area is offset, check coordinates and datums first.
2. **Lay out the full area.** Keep all terrain and building volumes. Pick a demanding test area with a landmark, ordinary streets, and a shoreline, road, or hillside. Make a coverage map and a list of close views. Test low angles, side and back lighting, close passes, and overhead views. Check silhouettes, scale, ground contact, and occlusion before expanding. Review and proceed unless the user requested an approval step.
3. **Add detail consistently.** Follow the [modeling guide](references/modeling.md) to build a separate landmark library, blocks based on building types, and physical ground surfaces. Verify each landmark. Apply the same close-up checks to ordinary buildings near the camera. Report the area covered, areas ready for close inspection, and buildings verified individually. For free viewing across a district, inspect a grid of street views beyond the planned shots.
4. **Assemble in Blender.** Work in a new revision. Replace placeholders at their anchors and keep parent relationships. Separate terrain, water, roads, bridges, buildings, landmarks, plants, and animation into collections. Give instances and materials stable IDs and avoid random changes between frames. Build in a background Blender process or a connected session and check that the scene is editable. If the user wants to see it in the open window, check the active file and unsaved edits first. Background files do not appear in that window automatically.
5. **Produce the requested output.** For a model, finish with representative views and close inspections. For a flight, read [cameras, timing, and render recovery](references/film.md) and render a short trial first. Turn off random emission and light shows in daylight scenes. Include light shows, branding, narration, or posters only when requested. Before using cloud resources, check authorization for both uploads and cost.
6. **Deliver and report.** Keep a working `.blend`, inputs or retrieval instructions for rebuilding, sources and credits, settings, checks, and limitations. Include the requested film or stills separately. Reopen the project in a fresh process and inspect the main scene, cameras, missing dependencies, stray placeholders, materials, and rendered close-ups. Verify the 3D scene separately from movie playback. List automated checks, visual checks, and untested areas.

## Optional detailed brief

> Use $city-sandbox-astra to rebuild [city and district] in Blender at high detail across [boundary or landmarks]. Inspect [main landmarks, ordinary streets, landscape, bridges, and roads]. Set the level of detail for [free close inspection or a specific route]. Test the hardest close-ups and motion first. Fix them before rendering the full sequence. Record sources and estimates. Deliver [editable project and any required film specifications]. Do not generate textures or substitute images.

## Included tools

Each tool covers one step. See the relevant guide for inputs and commands.

- [context_audit.py](scripts/context_audit.py) lists unusual uses, sensitive sites, and suspicious floor counts for review before extrusion.
- [prepare_blocks.py](scripts/prepare_blocks.py) and [build_blocks.py](scripts/build_blocks.py) turn assembled building polygons into a Blender whitebox with open courtyards and elevation sources.
- [shot_budget.py](scripts/shot_budget.py) identifies buildings and frames to inspect first using real camera intervals.
- [motion_audit.py](scripts/motion_audit.py) checks movement, deformation, and projection across a continuous shot. Compare the report with the images.
- [scene_audit.py](scripts/scene_audit.py) inspects scenes, playback media, and file dependencies in the background without editing the project.
- [frame_audit.py](scripts/frame_audit.py) checks PNG sequences without editing them. It can compare trusted versions and frame hashes and list ranges to recover.
