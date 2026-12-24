# Check the modeling environment

Start at the World root. Read the target service's `models/`, `not-code/`, and scripts to confirm inputs, versions, and output paths. Keep the tools used by existing projects. Use the sections that apply to this task.

## Create a model with Sculta

New services use [Sculta](../../create-new-world-service/references/sculta.md) by default. Check `node --version` for Node 22 or later. If needed, run `bun add -d --exact sculta-3d@0.4.7` in the new service directory. Keep the lockfile of an existing service. After installation, test the export with two temporary parts from the service directory. You do not need a campus model yet.

```sh
bun run sculta --version
out="$(mktemp -d)"
printf '%s\n' 'pier = box(0.68,0.68,4,z0=0) | bevel(vertical,0.05)' 'cap = box(0.9,0.9,0.24,z0=4)' > "$out/pier.sculta"
bun run sculta eval --strict --scene --json --out "$out/pier.glb" "$out/pier.sculta"
bun run sculta lint --strict --scene --json "$out/pier.sculta"
```

Check that the GLB contains the mesh nodes `pier` and `cap`. Look for `clean: true` and empty `findings` in the lint result. Run `bun run test:mcp` only if you need MCP and the service provides the script. Leave `models/` untouched and skip the full `bun run models` for this check. Return to the World root for the commands below.

## Model and export with Blender

**Select the version.** Check the target project's version record. Siming lists **Blender 4.5.18 LTS** in `services/world-xmu/models/manifest.json`. If needed, choose your OS and CPU in the [official 4.5 releases](https://download.blender.org/release/Blender4.5/). Compare the SHA-256 with the checksum for that version. Keep existing installations. On Mac, `uname -m` distinguishes arm64 from x86_64. See `services/world-xmu/.agents/skills/setup-project/references/blender.md` for Windows and macOS instructions.

**Set the executable.** The script checks `BLENDER` first, then the user's and system's Applications folders on Mac, then `blender` on PATH. Use the absolute path it reports for later commands. On a Mac, for example, run the following with your actual installation path.

```sh
export BLENDER="$HOME/Applications/Blender-4.5.18.app/Contents/MacOS/Blender"
"$BLENDER" --version
bun .agents/skills/setup-env/scripts/check.ts world-xmu --blender
```

The usual system path is `/Applications/Blender.app/Contents/MacOS/Blender`. In Windows PowerShell, set `$env:BLENDER = 'C:\Program Files\Blender Foundation\Blender 4.5\blender.exe'` and run `& $env:BLENDER --version`.

**Check a small model.** With a package name, the script checks the service dependencies and compares Blender with the `blender` field in its manifest. Omit the name for a new service. The [temporary model test](../scripts/blender_smoke.py) uses Blender's own Python, `bpy`, and NumPy in the background. It saves and reopens a BLEND file, exports and reimports a GLB, and checks source ID, mesh, and dimensions. Look for `WORLD_BLENDER_OK`. For Blender alone, run this command directly and check the version yourself.

```sh
"$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 \
  -P .agents/skills/setup-env/scripts/blender_smoke.py
```

**Inspect an existing project.** Open it in a fresh process for a read-only check. Replace the example with the actual file. Check the exit code, scenes, meshes, and `missing 0`. The report covers images, libraries, and media references. Check fonts, drivers, simulation caches, and final appearance separately.

```sh
"$BLENDER" -b --factory-startup --disable-autoexec services/world-xmu/models/siming.blend \
  --python-exit-code 1 -P .agents/skills/create-new-world-service/references/city-sandbox-astra/scripts/scene_audit.py
```

## Prepare geographic data or textures with external Python

Run Blender scripts with `"$BLENDER" -b … -P`. Use a separate interpreter for geographic processing, Pillow, and Siming's `pipeline.py`. Keep `bpy` in Blender and avoid injecting an external virtual environment into it.

Siming uses Python 3.13. Check `XMU_PYTHON`, then `.agents/.venv` or `.venv-models` under the service. Reuse a suitable environment by setting the absolute interpreter path. If needed, create a new environment in an unused location and install the service's requirements.

```sh
service="$PWD/services/world-xmu"
python3.13 -m venv "$service/.venv-models"
export XMU_PYTHON="$service/.venv-models/bin/python"
"$XMU_PYTHON" -m pip install -r "$service/.agents/requirements.txt"
```

Verify the environment, including an existing one, with these commands.

```sh
"$XMU_PYTHON" -m pip check
"$XMU_PYTHON" -c 'import sys, numpy, PIL, shapely; from PIL import features; print(sys.version, numpy.__version__, PIL.__version__, shapely.__version__, shapely.geos_version_string, features.check("webp"))'
```

Compare versions with the requirements file. Astra's geographic tools need Shapely 2.1+ and GEOS 3.10+. Siming's projection images also need WebP support. On Windows use `py -3.13 -m venv` and `Scripts\python.exe` inside the environment. Use each service's own requirements. Install only the dependencies needed by the selected scripts in a new project.

## Check the model in the web pipeline

For a full World checkout using the Astra geographic tools and Three.js, install the Siming dependencies and set both environment variables. Then run the synthetic courtyard test.

```sh
"$XMU_PYTHON" services/world-xmu/.agents/skills/handoff-world-xmu-xiangan/scripts/check-whitebox.py
```

Look for `PASS test-court`. The test builds a whitebox from GeoJSON, reopens the project, exports a GLB, and uses Three.js rays to check the courtyard, roof, and axes. In a standalone project, use the project's loader to check the same properties. Exporting `(east, north, up)` in meters to Y-up gives `(east, up, -north)`. Apply this conversion only once.

Work on a new copy or use temporary output paths. Keep the editable project, scripts, and original assets. Before rebuilding Siming, read `models/README.md`, `models/SANDBOX.md`, and `source-code/blender/pipeline.py` inside the service. Check the working directory and files the scripts will write. Verify materials, anchors, ground, and collision in the game's loader. Split client resources according to the service build rules. For rendering, verify the Cycles device and time a short Metal or CPU trial on Mac. Use `$make-video` for a film.
