# Work with Sculta assets and lightweight whiteboxes

Use [Sculta](https://github.com/wrong-nebula/sculta/tree/v0.4.7) for photo-derived whiteboxes in every World service. Verify [all five directions against independent photos](../../world-create-blender-model/references/reality.md) before acceptance. Follow [$world-create-blender-model](../../world-create-blender-model/SKILL.md) for building models and return to Blender for detail work. Keep the original tools and source models. Pin `sculta-3d` only in services that use it. Leave the root package and global user settings unchanged. For Zhangzhou examples under `services/world-xmu-zhangzhou/`, see `models/campus.sculta`, `source-code/sculta/compile.ts`, and `source-code/sculta/tests/mcp.ts`.

## Rebuild and check the model

If the repository includes the Zhangzhou service, run these commands from the repository root with Bun 1.4.2 and Node 22+.

```sh
cd services/world-xmu-zhangzhou
bun install --frozen-lockfile
bun run models
bun run test:mcp
bun test source-code/sculta
```

In a new service, use `bun add -d --exact sculta-3d@0.4.7`. Edit `models/*.sculta` using the site's ground control points, floor counts, and entrance clearances. Keep scripts in `source-code/sculta/` and tests in its `tests/` directory. Store source code, survey data, and web GLBs separately. Run the next example from the service directory and substitute the actual filenames.

```sh
OUT="$(mktemp -d)"
bun run sculta eval --strict --scene --json --out "$OUT/preview.glb" --draw "$OUT/views.svg" models/campus.sculta
bun run sculta lint --strict --scene --json models/campus.sculta
```

The optional `--draw` flag produces front, right, top, and axonometric line drawings for checking assembly dimensions. Reopen the result in a browser or GLB viewer. An assembly made only of `inst` calls may show `parts: {}` in JSON. Check each GLB mesh node's name and world transform. With the 0.4.7 WASM CLI, use `lint` for contact checks. Read `clean`, `findings`, and `contacts` because the command may exit with code 0 even with findings. Use `inspect` in an MCP session as shown below.

- Work in meters and give parts stable names. Sculta is Z-up. Its GLB is already Y-up with coordinates `[x,z,-y]`. Check dimensions and axes after importing. Avoid a second rotation.
- The CLI exports only the last part by default. For multiple parts use `--scene` in the CLI, `scene: true` in MCP, or `exportSceneBytes("glb")` in a WASM session. Parts can share an origin in a library. Test actual contact after placing the instances.
- Keep strict mode on. Check watertightness, normal directions, degenerate faces, open edges, dimensions, building IDs, and exported nodes. If a Boolean operation fails, fix the cutter or outline. Test walking, flight, terrain, materials, and loading in the browser. Keep MCP in the offline tools.

## Compare the same model in Cycles and the browser

1. Export the whole scene as GLB and keep the editable Sculta source separately. In Blender, remove the default cube. Use **File → Import → glTF 2.0** and keep the normals. Check root world transforms, instance count, total triangles, base elevation, and span on all three axes. Select Cycles in **Render Properties**. Set up a camera, ground, and lights. Press F12 to render. Keep separate copies of complex node materials, lights, and the history of procedural parts.
2. Check the file's linear `baseColorFactor` first. Sculta 0.4.7 accepts normalized sRGB in `mat(color=…)`. Direct assignments to a Blender node's Base Color use linear RGB. Compare both exported values on one colored wall before comparing lighting. Match the camera, exposure, material response, samples, shadows, and color management. Use single-sided materials to inspect the undersides of eaves, arch bases, and rear faces.
3. To compare authoring tools, give two artists the same original images, map, dimensions, and time. Have them work from scratch. Score the silhouettes, recognizable details, appearance, side and rear views, and connections before revealing tools and face counts. A shared modeling script tests format exchange and export cost only.
4. Record peak memory of the offline exporter, GLB transfer size, decoded vertex and index bytes, browser draw calls, and frame intervals separately. Use Cycles for offline review. Test the game in Three.js with [local rendering checks](rendering.md) for cold starts, motion, stopping, and wake-up.

## Model through MCP

A client that supports stdio can use this configuration. Replace the example path with the absolute path in the service after installing dependencies. The tests above can exercise the protocol without changing a personal client.

```json
{
  "mcpServers": {
    "sculta": {
      "command": "node",
      "args": ["/absolute/path/to/service/node_modules/sculta-3d/bin/sculta-mcp.mjs"]
    }
  }
}
```

For a verified native release, set `command` to the absolute path of `sculta-mcp` and leave `args` empty. Use a dedicated temporary working directory. Initialize the client, read the schemas from `tools/list`, and use `tools/call`.

1. Call `eval` with `{"code":"pier = box(0.68,0.68,4,z0=0) | bevel(vertical,0.05)\ncap = box(0.9,0.9,0.24,z0=4)","strict":true,"scene":true,"out":["pier.glb"]}`.
2. Call `tx` with `{"action":"checkpoint","tag":"gate"}`. Try changes with `eval`. Call `inspect` with `{"lint":true}` to check contacts and `{"part":"pier"}` to inspect one part.
3. Call `tx` with `{"action":"rollback","tag":"gate"}`. Call `export` with `{"scene":true,"path":"restored.glb"}`. Compare the files and parts. Rolling back a session leaves files already written on disk unchanged. Save the verified commands in the source so you can rebuild the model.

## Rattle and sculta-rattle

- [Rattle](https://github.com/anthropics/rattle/tree/main/rattle) is a language and compiler with contracts and proofs. The upstream research preview targets x86-64 Linux with AVX2 and Bazelisk. It recommends 32 GiB of memory for the first bootstrap. Follow the [upstream guide](https://github.com/anthropics/rattle/blob/main/rattle/README.md) to set up gcc, rustup, and Cargo. From `rattle/` run `(cd ../antt && rustup target add x86_64-unknown-linux-musl)`, then `./bootstrap.sh`. Verify with `echo hello | bazel run //tests/programs/cat` and `bazel test //tests/runner/stack:stack_test`. The `--unproved` flag skips proofs. Avoid using the preview compiler for untrusted code.
- [sculta-rattle](https://github.com/ShuaixinHuang/sculta-rattle) is a separate tool. On Mac ARM64, check the [desktop-7](https://github.com/ShuaixinHuang/sculta-rattle/releases/tag/desktop-7) checksum before running `./sculta-rattle frustum 15 10 10 1 3 > roof.obj`. Arguments are base width, base depth, top width, top depth, and height. From source, run `make test` and `build/sculta-rattle box 40 24 12 > box.obj`. Both paths use Rust compatibility builds. For native Rattle, run `make compiler-doctor` then `make native-check` on a supported Linux machine.
- For sculta-rattle MCP, use Python 3.10+ to create `.venv` in its repository. Install `tools/requirements-mcp.txt`, then run `make` and `.venv/bin/python tests/mcp_stdio.py`. Start the server with `.venv/bin/python tools/sculta_mcp.py --output-dir /absolute/dedicated/models`. Each tool has its own arguments. For `sculta_pipe`, use `{"outer_radius":12,"inner_radius":9,"height":30,"segments":96,"format":"stl"}`. This protocol is incompatible with Sculta's four original tools.
- The original Sculta exports named GLBs in batches, supports offline rebuilds, and can verify rollback for multiple parts. Repeat the checks above before upgrading when the toolchain, coordinate conversion, or export behavior changes.
