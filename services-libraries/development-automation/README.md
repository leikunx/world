# @libraries/development-automation

`compressAssets(directory)` writes gzip and Brotli versions of the top-level JS, CSS, HTML, SVG, GLB and binary assets. The original files remain available to browsers without compression support.

The package is a service development dependency. After editing it, run `bun install --frozen-lockfile` in the consumer to refresh Bun's local copy.

## Local compression cache

Create one `CompressionCache` per build and call `finish()` after the last compression step. The model and asset counters in the log belong to that build. Callers that omit the optional handler compress from scratch, including independent checks that regenerate model files.

```ts
import { compressAssets, CompressionCache } from "@libraries/development-automation";

const cache = new CompressionCache();
await compressAssets(directory, cache.asset);
cache.finish();
```

For individual inputs, `gzipAsset(bytes, cache.asset)` uses Bun at level 9 and sets the Unix header byte. Use `gzipModel(bytes, cache.model)` for an existing native `node:zlib` stream or `zstdModel(bytes, level, cache.model)` for Zstandard. Pass the bytes after any model transform and before splitting. Keep service-specific reconstruction checks in place.

Records are keyed by input bytes, encoder and level, Bun version and revision, platform and architecture. A hit must pass both a checksum and a byte-for-byte decompression check. The build regenerates missing or damaged entries and continues if the cache cannot be written. Set `WORLD_COMPRESSION_CACHE=0` to bypass all cache reads and writes.

On macOS the directory is `~/Library/Caches/world-services/compression/`. Other platforms use `world-services/compression/` under the local application data directory or `~/.cache`. An absolute `XDG_CACHE_HOME` overrides the cache root. Existing Siming records in `world-xmu/models/` and `world-xmu/assets/` are reused in place. All services share one 256 MiB budget including these records. After a build, eviction favors the records just used and removes older unused files first. Cache files stay outside the release.

## Collect static preload dependencies

```ts
import { preloadDependencies } from "@libraries/development-automation/preload";

const seen = new Set<string>();
const files = preloadDependencies(entry, seen, (name) => {
  const chunk = bundle[name];
  if (chunk?.type !== "chunk") throw new Error("Missing module " + name);
  return { imports: chunk.imports, styles: chunk.viteMetadata?.importedCss };
});
```

The result lists each new module, its optional styles and then its static imports in depth-first order. Shared imports and cycles appear once. Reuse `seen` across entries on one route, or start a new set for an independent layer. Select the entries, dynamic imports, model files and network order in the service.

## Audit a built city client

The standalone verifier reads the finished directory. It imports no builder, model splitter or compression plugin. Call it from a verification script after building.

```ts
import { verifyClientFiles } from "@libraries/development-automation/verify-client-files";

const shell = ["index.html", "white.html", "favicon.svg", "robots.txt", "sitemap.xml"];
const client = await verifyClientFiles(directory, shell, /\.(?:js|css|glb|bin)$/);
const html = client.read("index.html").toString();
```

Use this check for a flat `assets/` directory with eight-character version suffixes. Pass the site's required root files and a pattern without the global or sticky flags for files requiring both gzip and Brotli. Each file must be a regular file from 1 to 99,999 bytes. Each compressed copy must decode exactly to the original. The returned `assets` set contains only versioned originals. Remove each reachable file as the site checks its pages, imports, models and survey data. Reject any paths left in the set.

## Split Three.js source modules

Use one `threeChunks()` instance per Rollup build. Point the service's Three.js alias at `three/src/Three.js`, keep `onlyExplicitManualChunks: true` and keep all other route names and preload rules in the service.

```ts
import { threeChunks } from "@libraries/development-automation/three-chunks";

const output = { manualChunks: threeChunks(), onlyExplicitManualChunks: true };
```

For custom groups, call the returned function with Rollup's `(id, graph)` and override its result in the service. It follows included static imports under `node_modules/three/src/`, keeps cycles together and assigns `engine-1`, `engine-2`, etc. All other modules return `undefined`. The 91,000-byte target includes 90 bytes per module on top of the estimated JS size. It does not split an individual cycle. Keep the service's independent final check for every emitted file, including compressed variants, strictly below 100,000 bytes.

To preserve an existing layout, pass the service's estimates and filename prefix to the same factory. For instance, `threeChunks({ targetBytes: 97_500, moduleOverhead: 65, prefix: "three-", cacheEmpty: true })` starts at `three-1`. Use `cacheEmpty` only when the first graph is final even if no included Three.js sources are present. The default retries an empty graph on the next request.

Use `exclude(id)` for optional Three.js sources that must stay outside the static graph and its byte estimate, for example a geometry constructor used only on a lazy route. Excluded modules have no group unless your service assigns one. If a source must still count towards packing but needs a different final name, override the result after calling the factory instead.

### Keep a campus directory together

For builds with a `directory` entry shared by the scene and map, call `directoryChunks("catalog.json")` from `@libraries/development-automation/directory-chunks` once per build as the `manualChunks` function. Supply the service's exact JSON filename. Keep `onlyExplicitManualChunks: true`.

This uses the default Three.js groups, puts `GLTFLoader.js` in `gltf` and groups the catalog, places, resources, regions, preferences, arrival and the shared resource part policy in `directory`. Check the emitted imports and initial requests in the service whenever that group gains a dependency.

## Split binary assets

Validate names and encode each resource in the service before calling the splitter. The outputs are ordered views of the original bytes. Keep them immutable until emission. Names are relative to the client root and include eight characters of each part’s SHA-256.

```ts
import { splitAsset } from "@libraries/development-automation/asset-parts";

for (const { url, data } of splitAsset(bytes, "kit.glb")) {
  this.emitFile({ type: "asset", fileName: url, source: data });
}
```

- `splitAsset(bytes, name)` keeps the original extension through 96,000 bytes. Larger inputs become numbered `.bin` files starting at zero. Empty inputs throw.
- `indexedParts(name, bytes, files?)` numbers every part, including a singleton, and preserves the extension. With a shared Map, `parts` is that Map and `urls` lists only this input. An empty input adds no URLs.
- `new Map(namedParts(stem, suffix, bytes))` keeps the supplied stem and suffix (including the dot), numbering multipart inputs. Use it for custom preview names.
- `modelParts(key, data, suffix?)` accepts Uint8Array data and returns `{ filename, chunk }` records. It uses hexadecimal hashes. A singleton uses `.glb` or the supplied `.bin` suffix. Larger files use numbered `.bin` parts.

The first three use base64url. Preserve the service’s policy for input validation, complete-file hashes, compression and preloads. Check final client sizes independently, including compression sidecars.

## Run an isolated iOS test

Use `@libraries/development-automation/ios-simulator` in the test runner only. Supply the service’s executor for `xcrun` arguments. It owns the working directory, environment, output capture, timeouts and failures. The runtime selector preserves the installed order and checks any explicit override against the available iOS versions.

```ts
import { iosRuntime, withTestPhone } from "@libraries/development-automation/ios-simulator";

const runtime = await iosRuntime(run, { minimum: 26, preferred: "26.0", override });
await withTestPhone(run, async ({ boot, test, onCleanup }) => {
  const site = startPreview();
  onCleanup(() => site.stop(true));
  const id = await boot(name, runtime);
  await visit(id, site.url);
  await test(scheme);
});
```

Register each locally started server immediately, before starting the next one. Leave borrowed servers alone. The service owns the preview, Safari readiness checks, Swift sources, scheme and assertions. Await the phone operations. A session accepts a single new device ID. On exit it waits for outstanding operations, stops owned servers in reverse order, attempts shutdown and deletes only that device. Shutdown is best effort because the device may already be off. A later cleanup error cannot replace the first failure.

Custom executors can call `const { text, issue, status } = await readXcrun(child)` with the process returned by `Bun.spawn`. The helper reads both pipes while observing exit. On a stream error it waits for exit before allowing cleanup, then rethrows the original error. Keep command limits and exit code handling in the executor.

### Let the XCTest target open the page

For suites like Changsha, Suzhou and Mingde, import `xctestXcrun` from the same subpath. The adapter inherits stderr and captures stdout only on request. It reads the output and waits for exit concurrently. It adds no time limit. Keep the environment, temporary working directory, target and preview address in each service.

```ts
const run = xctestXcrun((args, options) =>
  Bun.spawn(["xcrun", ...args], { cwd: work, env, ...options }),
);
```

### Capture Safari diagnostics

If the suite uses ten-minute boot and XCTest limits and a 90-second Safari startup limit, import `safariXcrun` from the same subpath. Pass a launcher that owns the working directory and the service environment.

```ts
const run = safariXcrun((args, options) =>
  Bun.spawn(["xcrun", ...args], { cwd: work, env, ...options }),
);
const runtime = await iosRuntime(run, { minimum: 26, override });
```

The runner drains both captured streams before deciding whether boot migration failed. For a custom runner, pipe both streams for `simctl bootstatus` and check `simulatorMigrationFailed(stdout, stderr)` before handling the exit code. This catches terminal migration errors even on a zero exit, including messages split across streams. Keep the failure message and output policy in the service.

A Safari launch or URL open interrupted by SIGTERM or POSIX timeout 60 may still result in a page visit. The runner logs the timeout and returns an empty string. A failing command with a longer code such as 600 still throws. Suites with their own command runners can reuse `safariStartupTimeout(stderr, signal)` just for launch and openurl. Keep visit detection and reload assertions in the site. Use a separate runner for different timeouts or error handling.

For previews that retry after 10, 20 and 30 seconds, call `openSafariPreview(run, device, url, reached, wait)` before XCTest. Provide a predicate for the expected request and a waiter that races its arrival against the supplied delay. A delayed visit during a Safari relaunch ends the retries before another open can count as a reload. Check arrival in the suite after the helper returns. Omit the waiter for a single attempt. Keep other retry schedules local.

## Run a local Vite server with a separate API

Import `serveDevelopment` from `@libraries/development-automation/dev-server`. The service starts its own API and supplies the Vite factory and the API's stop callback. Keep the local host, ports, options and shutdown flags in the service.

```ts
const api = await startBackend(true);
await serveDevelopment(
  () => createServer(options),
  () => api.stop(true),
);
```

If creation, listening or URL printing fails, the adapter tries to stop the API, then close any Vite server already returned. It rethrows the startup failure. After a successful start, SIGINT and SIGTERM share a single shutdown. On SIGINT, it lets Vite finish the initial static imports before closing the server. SIGTERM bypasses or interrupts this wait because Vite cancels its idle notification on close. Shutdown closes Vite first, still attempts the API on a close error and preserves the first failure. Existing signal handlers owned by a service or by Vite stay in place. The adapter imports no Vite runtime.

## Rebuild a static preview on change

For a preview that serves a built directory, finish the initial build and start the local preview before registering file watchers. Reuse one listener across every input directory for that output.

```ts
import { watch } from "node:fs";
import { rebuildOnChange } from "@libraries/development-automation/dev-server";

const changed = rebuildOnChange(build);
for (const dir of inputs) watch(dir, changed);
```

The first change starts a build immediately. Changes during a build schedule one more pass over the latest inputs, including when the active build fails. The listener reports each build error to `console.error` by default. A separate listener has independent state. The service owns its watchers and startup failures. This only coordinates changes handled by the same listener in one process.

## Serve and emit model pieces

Create one plugin per Vite config. Keep the virtual ID, source files, key validation and model preparation in the service.

```ts
import { modelAssets } from "@libraries/development-automation/model-assets";
import { modelParts } from "@libraries/development-automation/asset-parts";

const plugin = modelAssets("campus-models", "virtual:campus-models", modelParts, async (watch) => {
  watch(sourcePath);
  return new Map([["gate", await compileGate(sourcePath)]]);
});
```

Register the input paths before reading them. The default export of the virtual module maps each key to ordered `[url, byteLength]` pairs. Supply a local splitter instead of `modelParts` when keys need validation or an input uses a different suffix. Keep the returned byte views immutable.

During development, only exact URLs in this plugin's manifest serve bytes. Other requests pass to the next middleware. Production builds emit the same pieces as assets and reject any bundle entry of 100,000 bytes or more. Keep the service's final check for files added after bundling, including compressed copies.

## Generate discovery files

```ts
import { robotsText, sitemapXml } from "@libraries/development-automation/site-files";

const robots = robotsText(origin);
const sitemap = sitemapXml(origin, ["/", "/map?mode=overview"]);
```

Pass the validated site origin without a trailing slash and the site's public paths with a leading slash. Supply URL-encoded paths before XML escaping. The formatter preserves their order, spelling and duplicates, and escapes XML text once. The robots file ends in a newline. Append a newline to the sitemap if the service requires it. Write both strings in the service's build step.

## Compile and check a Sculta kit

Use this entry point in the build process only. Keep `sculta-3d` and `@gltf-transform/core` in the service that owns the source models.

```ts
import { loadSculta } from "sculta-3d";
import { NodeIO } from "@gltf-transform/core";
import { compileSculta } from "@libraries/development-automation/sculta";

const { bytes, count } = await compileSculta(() => Bun.file(path).text(), loadSculta, NodeIO);
```

The compiler reads the source inside a new session, evaluates it in strict mode using metres and rejects approximate booleans or invalid solids. It requires finite dimensions, a finite positive volume and zero reported geometry defects. Each part must have exactly one matching GLB node. The first primitive's position bounds must match the part's Z-up dimensions converted to Y-up within 0.00001 metres per axis. Missing or nonfinite bounds fail the check.

The session is released on success or failure. The returned GLB is a copy. The service decides when to compile, where to write the output and how to check its own geometry and package the bytes for the client.

For a file export, import `writeScultaModel` from the same entry point and call `await writeScultaModel(target, bytes)` after compilation. Each export creates its own staging directory beside the target. The final rename replaces the previous file only after the full write succeeds. Concurrent exports to one target leave the last successfully renamed model. Callers that only need the bytes can skip this step.

### Check scene history over local stdio

In a service's `test:mcp` script, read the fixture before calling the helper. Supply the path to that service's installed Sculta executable and a simple temporary directory prefix.

```ts
import { verifyScultaHistory } from "@libraries/development-automation/tests/sculta-history";

await verifyScultaHistory(
  {
    bin,
    prefix: "model-check-",
    client,
    code,
    tag,
    inspect: { lint: true },
    expected: /0 findings/,
  },
  async (file) => checkNodes(await new NodeIO().readBinary(file)),
);
```

The helper runs the local Node process with a 15-second timeout, checks the tool list and each response, and requires byte-identical exports before and after rollback. For a named part, pass `inspect: { part: name }` and the expected report pattern. Keep fixture selection, node assertions and any reference file comparison in the service. The temporary scene is removed after success or failure.

## Configure Vite for Three.js pages

```ts
import { threePages, clientBuildOptions } from "@libraries/development-automation/vite";

const options = {
  ...threePages(serviceRoot, { dedupe: ["three"] }),
  plugins,
  build: { ...clientBuildOptions(clientDirectory), rollupOptions },
};
```

Pass the absolute service root. The page root is its `source-code/frontend-web-ux` directory. The configuration uses Vite's multi-page mode, disables external config and environment files, and resolves only the bare `three` import to the service's own Three.js source entry. Omit the second argument for the default resolver. Supply `preserveSymlinks`, `dedupe` or extra `alias` rules only where the service needs them.

Create fresh options per build or dev server. Pass a dedicated output directory because Vite empties it on build. The build targets ES2022 with asset inlining off. The chunk warning at 99 kB does not enforce the file budget. Keep each service's own final check for all files under 100,000 bytes, including compressed variants. The service owns plugins, entries, manual chunks, preload rules, hosts and ports.

### Map and sky view entries

For services with `index.html` and `white.html`, add `mapPageEntry("map-entry", site)` from `@libraries/development-automation/vite` after the service's asset plugins. Pass the same origin used to build canonical links. The plugin replaces every `%ORIGIN%` in the HTML.

In development, `/map` and `/map.html` select `/index.html`. Both `/sky-view` and `/sky-view/` select `/white.html`. Query strings pass through unchanged. The middleware leaves other URLs alone and calls the next handler once. Keep the Rollup inputs, API proxy, production routes and any redirects in the service.

## Exercise the first campus drag

```js
import { dragCampus } from "@libraries/development-automation/tests/campus-drag";

await dragCampus(page, cdp, phone, start);
```

Use a fresh Playwright page with a CDP session for touch. Pass the canvas point `start` with `x` and `y` in CSS pixels. Before calling, start the site's frame sampler and set `window.trial.entered` to zero. Update it when the rendered compass first moves.

The helper sends 92 steps. After step two it waits up to 4,500 ms for a positive entry time. An interrupted press or drag still attempts one release and reports the first error. Keep browser lifetime, selectors, sampling, performance limits and assertions in the service.

## Test build output against the service preview

In the service's `source-code/development-automation/tests/preview-assets.test.ts`, register the shared Bun tests with the local handler.

```ts
import { testPreviewAssets } from "@libraries/development-automation/tests/preview-assets";
import { createApp } from "../../backend-service";

testPreviewAssets(createApp, "compressed");
```

Pick `"original"` for GLB and BIN files served as stored, `"compressed"` for negotiated Brotli and gzip, or `"compressed-inline"` if the preview also sets inline disposition on binary files. Scripts and styles always negotiate. WebP uses the original bytes.

Run `bun test source-code/development-automation/tests/preview-assets.test.ts` from the service. Tests call the local handler directly with temporary files, including a missing Brotli file and a gzip file without its original. They open no sockets. Keep page routes, API tests and checks on the complete build in the service.
