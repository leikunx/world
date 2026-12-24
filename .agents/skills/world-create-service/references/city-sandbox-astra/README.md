# City Sandbox Astra

Name a place and let the assistant plan a route, check geographic evidence, and build an editable city scene and first-person drone film in Blender.

> **Use GPT-6.3Astra.** Select the model in your client. This reminder does not check or change the model, and it does not block the work.

This is the standalone `city-sandbox-astra` skill, version **1.3.0**. You can use it on its own, with no extra city skills or branch selection. The command is still `$city-sandbox-astra`. This English edition translates the guides and Blender labels and retains support for local map data.

## Ask an assistant to install it

Send this to an assistant that can edit your project files.

```text
Install the skill from https://github.com/Kyrie11123/city-sandbox-astra in this project. Then give me a ready-to-copy example for Lujiazui in Shanghai.
```

## Try a flight through Lujiazui

```text
Use $city-sandbox-astra to make a 15-second daytime FPV flight through Lujiazui in Shanghai at 2K and 30 fps. Choose the landmarks and route. Fly straight into the towers. Give each landmark its own icon and styled name as it appears. End on the strongest wide view.
```

Replace “Lujiazui in Shanghai” with “Shenzhen University Town” or “Zhujiang New Town in Guangzhou” to change locations. For a model alone, try “Use $city-sandbox-astra to build a detailed model of Shenzhen University Town. Deliver an editable Blender project and skip the video for now.”

If you already have an older version, save your edits and update the existing directory. Avoid installing two skills with the same name.

<details>
<summary>Manual installation and checks</summary>

[Download the standalone ZIP](https://github.com/Kyrie11123/city-sandbox-astra/archive/refs/heads/main.zip). Extract it, name the folder containing `SKILL.md` `city-sandbox-astra`, and place it in your project's `.agents/skills/` directory. You can also run this command from the project root.

```sh
git clone --depth 1 https://github.com/Kyrie11123/city-sandbox-astra.git .agents/skills/city-sandbox-astra
```

Open `.agents/skills/city-sandbox-astra/SKILL.md` and check that `agents/openai.yaml`, `references/`, and `scripts/` are present. An assistant handling installation should follow the [first use guide](workflow.md#first-use) to show the model reminder, Shanghai example, and location tip. If the example does not appear after a manual installation, open a new session in the project and enter `$city-sandbox-astra`. Viewing the example does not start a render.

</details>

<details>
<summary>A detailed Shanghai brief with a specific flight path</summary>

```text
Use $city-sandbox-astra to rebuild about one square kilometer of central Lujiazui in Shanghai at high detail throughout. Deliver an editable Blender project and a 15-second daytime FPV film. Render a continuous flight at native 2560×1440 and 30 fps without frame interpolation.

Start over the river, skim past the Oriental Pearl Tower, dive toward the Pearl Ring and Century Avenue, then climb past Jin Mao Tower, Shanghai World Financial Center, and Shanghai Tower. Compare ending views. Slow down in the final second so the viewer can see all four landmarks and the Huangpu River together if possible. Introduce each landmark with an icon based on its silhouette and a clear, styled label. Keep crowns, openings, and sightlines clear.

Check maps, heights, and photos first. Check park structures, canopies, historic buildings, and bridge decks separately. Model each landmark individually. Use the function and frontage of ordinary buildings to choose entrances, corners, windows, and rooftop equipment. Vary tree shapes and layers of branches and leaves. Check rear facades and streets beyond the flight path. Use only permitted materials, record estimates, and do not generate textures.

Test the hardest continuous stretch at delivery resolution first. Fix sliding feet, vehicle and boat motion, flickering trees or bridges, blocked views, and overlapping labels before rendering the full film. Keep a per-frame recovery list. Report technical checks, visual judgments, and untested areas separately. Work locally by default.
```

</details>

## Requirements

This package includes the workflow, five guides, and seven helper scripts. Supply maps, photos, 3D projects, music, and finished media for each project separately.

- Use an agent that can read and write project files, run scripts, and call Blender. Run Blender in the background or use a configured Blender MCP connection for the open scene.
- Use an external Python environment with Shapely 2.1+ and GEOS 3.10+ to prepare building footprints. Install Pillow to check PNG files. Run scripts that import `bpy` in Blender's Python. Follow the guides below for commands and formats.
- FFmpeg and FFprobe are useful for delivery. Reserve disk space for high-resolution frames. Time a short local render first. Check the actual GPU, speed, and any cloud permissions.

## Workflow

| Stage | What to check | Tools and guidance |
| --- | --- | --- |
| Geography and use | Check footprint and ground alignment. Look for canopies mistaken for towers. | [Map preparation](references/geodata.md) · [Use review](scripts/context_audit.py) |
| Whitebox | Check height sources, courtyards, parts, and duplicate volumes. | [Prepare](scripts/prepare_blocks.py) · [Build](scripts/build_blocks.py) |
| Detail | Inspect landmarks, nearby buildings, plants, bridges, and roads from several angles. | [Modeling](references/modeling.md) · [Shot review](scripts/shot_budget.py) |
| Motion | Watch people step and boats move. Check contact with their surroundings. | [First review](references/first-pass.md) · [Motion audit](scripts/motion_audit.py) |
| Delivery | Reopen the project, resume lossless frames, and check the compressed film for instability. | [Film and recovery](references/film.md) · [Scene audit](scripts/scene_audit.py) · [Frame audit](scripts/frame_audit.py) |

[Skill instructions](workflow.md) · [Lessons for other cities](references/nanshan.md) · [MIT license](LICENSE)

This project keeps the MIT license from the [original public release](https://github.com/Kyrie11123/city-sandbox/tree/c50071eceab1b66a535d50060540f9d92f5c7515). Check permissions and credit requirements separately for external data, building photos, fonts, music, and other assets.
