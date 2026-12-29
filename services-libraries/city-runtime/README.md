# @libraries/city-runtime

## Project points and build meshes

Use `@libraries/city-runtime/planar` for XZ transforms, local coordinates, segment distance, point-in-polygon tests and deterministic samples. It has no Three.js imports. The site owns survey data, origin, height and place names. Keep the original seed sequence when moving a procedural layout.

```ts
import * as T from "three";
import { meshPrimitives } from "@libraries/city-runtime/mesh";

export const { Batch, frame, tone } = meshPrimitives({
  BufferGeometry: T.BufferGeometry,
  Color: T.Color,
  DoubleSide: T.DoubleSide,
  Float32BufferAttribute: T.Float32BufferAttribute,
  Mesh: T.Mesh,
  MeshLambertMaterial: T.MeshLambertMaterial,
  ShapeUtils: T.ShapeUtils,
  Uint8BufferAttribute: T.Uint8BufferAttribute,
  Vector2: T.Vector2,
  Vector3: T.Vector3,
});
export type Batch = InstanceType<typeof Batch>;

const batch = new Batch();
const local = frame(batch, x, z, yaw);
local.box(0, 1, 0, 4, 2, 3, 0xdad7ce);
const mesh = batch.finish(name, material);
```

`frame` rotates around the local Y axis. The horizontal coordinates are X and Z. `Batch.surface` selects a finish for subsequent vertices. A triangle can take separate colors for its second and third vertices. For a pole, the optional final angle rotates the ring in radians. `finish` returns a shadow-casting mesh with indexed geometry. The caller owns disposal of the geometry and material.

Bind the named Three.js members once in the site's mesh module and import that module from routes that need geometry. This keeps the renderer and mesh constructors on the same instance, including in Bun tests with a linked package. Passing the full namespace can pull unused engine code into the build. After changing this package, run the frozen install and tests in each owning service.

## Surface noise

`grainTexture({ DataTexture, LinearFilter, LinearMipMapLinearFilter, RepeatWrapping })` from `@libraries/city-runtime/grain` creates a repeating four-channel noise texture without loading trees or drawing to a canvas.

## Trees and wind

Bind `foliagePrimitives` with the Three.js members used for foliage, the local mesh name, the mesh palette's `tone` and the wind field. Keep it with the first route that requires trees. The binding creates no canvas until the first material is requested.

```ts
import { foliagePrimitives } from "@libraries/city-runtime/foliage";

const plants = foliagePrimitives(leafTools, { name, tone, wind: "vertex" });
const leaves = new plants.Leaves();
const material = plants.foliage(clock);
batch.surface = bark;
plants.tree(batch, leaves, x, z, seed, size);
leaves.addTo(group, material);
```

Pass a shared clock uniform with a mutable `value`. Use `"instance"` for a wind field anchored in instanced geometry. The optional final tree arguments are willow, low detail, lean and base elevation. Keep the seed, placement, distance thresholds, bark finish and material ownership in the world. Dispose of the material and its map when no longer shared.

## Ground contact

Use `contactField` from `@libraries/city-runtime/contact` for a world-aligned, single-channel texture. Pass the world's own Three.js classes and constants. The draw callback receives a pose and a reusable brush. Pass a third argument `(pose) => boolean` to restrict extra detail to a region. Without this predicate, the extra painter runs on every redraw. It has its own stable brush, so wrapping a method there leaves the base pass alone.

```ts
import { contactField } from "@libraries/city-runtime/contact";
import { DataTexture, LinearFilter, RedFormat, Vector2 } from "three";

const field = contactField<Pose, Lot>({ DataTexture, LinearFilter, RedFormat, Vector2 }, (p, shade) => {
  for (const h of nearby(p)) shade.house(h, 0.5);
});
field.update(pose);
```

Bind `field.origin` and `field.texture` by reference. The texture covers 100 metres at four pixels per metre. An 11 metre change along either horizontal axis refreshes the field relative to its floored centre. Call `field.update(pose, extra, true)` to repaint new geometry sooner. `shade.spot(x, z, radius, strength, depth?, angle?)` draws a rotated ellipse in metres and radians. A lot supplies x, z, width, depth and angle. Keep the heights, placement, visibility tests and strengths in the host. Dispose of the texture with the scene.

## Lambert surface finishes

Import finish IDs and `applyFinishes` from `@libraries/city-runtime/finishes`. Use the IDs with a mesh's `finish` attribute. The shared code covers lime, flagstones, rock, wood, tile, grass, glass and bark. Include `earthGLSL` in the local branch for Earth (9). Keep each world's remaining branches, sky and uniforms in its own compilation hook.

```ts
import { applyFinishes, earthGLSL } from "@libraries/city-runtime/finishes";

material.onBeforeCompile = (shader) => {
  shader.uniforms.paper = { value: noise };
  shader.uniforms.contactMap = { value: field.texture };
  shader.uniforms.fieldOrigin = { value: field.origin };
  applyFinishes(
    shader,
    "uniform sampler2D paper,contactMap;uniform vec2 fieldOrigin;",
    `else if (kind > 8.5 && kind < 9.5) { ${earthGLSL} }`,
  );
};
```

Call this once per shader, with static GLSL. It inserts local coordinates at the Lambert begin-vertex include and applies contact shading after the local branches at the color-fragment include. Three.js derives its default program cache key from the compilation hook. Use distinct keys if the same hook generates multiple source variants. Materials can share a program while each keeps its own contact texture and origin.

## Style the full-page city view

Import the base styles at the start of the service stylesheet linked in the page head. Keep the scene controls in the later `@libraries/city-runtime/cockpit.css` import from the application entry.

```css
@import "@libraries/city-runtime/page.css";

:root {
  color: #173b34;
  --paper: #fffdf6;
  --ink: #162b24;
}
```

These global rules are for a viewport-filling game. They reset page margins and scrolling, size the `#city` canvas, hide `#waiting` when its hidden attribute is set, and style buttons, dialogs and guide credits. Set the theme and pressed state, dialog backdrop, notices and route-specific controls locally. Keep standalone map and identity pages on their existing stylesheets.

## Focus a moving sun shadow

```ts
import { sunShadows } from "@libraries/city-runtime/sun";
import { PCFShadowMap } from "three";

const focus = sunShadows(renderer, sun, direction, {
  filter: PCFShadowMap,
  lightweight,
  reach: lightweight ? 20 : 30,
  step: 4,
});
focus(camera.position, sceneryChanged, groundHeight);
```

Pass a directional light with its target in the scene and a unit vector towards the sun. Create one tracker per light. The camera covers twice the reach in each direction at 1,024 or 2,048 pixels per side. Automatic shadow updates are disabled. A move beyond the step in three dimensions or a forced update snaps the target to a two-unit horizontal grid and rounds the ground height to the nearest unit. The default ground height is zero. Force an update when geometry or the light direction changes. Move the sky with the camera separately on every frame.

## Instance parts from a local model kit

```ts
import { fixtureDresser, type Mount } from "@libraries/city-runtime/fixtures";
import { Color, InstancedMesh, Mesh, Object3D } from "three";

type Part = "post" | "cap";
const mounts: Mount<Part>[] = [
  { part: "post", p: [1, 0, 3], angle: 0, color: 0x884422, size: 1, flip: false },
];
group.userData.fixtures = { mounts };
const dress = fixtureDresser<Part>({ Color, InstancedMesh, Mesh, Object3D }, kit, materialForPart);
dress(group);
```

Create the dresser once per decoded Three.js group. Supply the service's own constructors and material selector. Keep decoding, retries, shaders and the timing of decoration local to the service. Each part name must match a mesh in the kit. Its instances share that mesh's geometry, take their positions in group space, and use a uniform scale and a heading in radians. A flipped part turns half a revolution around local X.

The first occurrence of each part determines draw order. Repeated calls skip groups marked with `userData.trim`. Complete the mounts before dressing. A missing part throws and can leave a partially decorated group marked as trimmed. Rebuild that group before retrying with a corrected kit. Dispose shared geometries and materials only when no group still uses them.

## Project ripples from a shared reflection target

```ts
import { waterMirror, waterShaders } from "@libraries/city-runtime/water";
import { DoubleSide, PlaneGeometry, Matrix4, Group, ShaderMaterial } from "three";
import { Reflector } from "three/addons/objects/Reflector.js";

const { mirror, uniforms, project } = waterMirror(
  { PlaneGeometry, Matrix4, Group, Reflector }, noise, sunVector, mobile,
);
const material = new ShaderMaterial({
  side: DoubleSide,
  uniforms,
  ...waterShaders({
    depth: "1.5",
    tint: "vec3(.04,.13,.12)",
    fogColor: "vec3(.7,.8,.8)",
    fogAmount: "smoothstep(30.,180.,distance(cameraPosition,p))",
  }),
});
```

Create one mirror per surface that needs an independent view. Use world-space vertex positions and a normalized sun vector. Set `uniforms.t.value` in seconds even on frames that reuse the last image. The service positions the mirror, updates the camera and mirror world matrices, hides the surface, then calls `project(renderer, scene, camera)`. Restore visibility and any cropped viewport in a `finally` block. Reuse the projection and texture uniform objects when a second material borrows this view.

Supply static GLSL expressions for depth, tint, fog color and fog amount. Use a literal, function call or parenthesized expression for depth. An optional `swell` expression adds a slope before the five short waves. An optional `floatUniform` names an additional scalar, which the caller also supplies to the shader material. Keep water levels, fog, refresh timing and alternate camera selection in the service. Dispose the mirror, geometry and material when the scene no longer uses them.

## Build shells and hang signs

```ts
import { createWorkshop, createSignRenderer, type Sign } from "@libraries/city-runtime/workshop";
import { CanvasTexture, Group, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from "three";
import { Batch } from "./mesh";

class Work extends createWorkshop<"beam" | "post">(Batch, Group) {}
const hang = createSignRenderer<Sign>(
  { CanvasTexture, SRGBColorSpace, Mesh, PlaneGeometry },
  {
    key: ({ label, dark, width, height }) => JSON.stringify([label, dark, width, height]),
    style: () => ({ resolution: 320, color: "#fed", background: "#321" }),
    material: (_, map) => new MeshLambertMaterial({ map }),
  },
);

const work = new Work();
work.plaque("A", [0, 2, 0], 0, 1.5, 0.4);
const group = work.build("entrance", wallMaterial);
hang(group);
```

Use the local Batch from `meshPrimitives` and the service's Three.js constructors. A plaque adds a solid backing to the shell and records the text plane. For lettering on another surface, add a sign directly to `work.signs` and omit the background in `style`. The resolution sets the longer edge in pixels. Supply an optional CSS font family list for the lettering. Choose transparency and depth writing in `material`.

Finish adding parts and signs before building. The group shares both arrays with the workshop. Call `hang` only when the text is needed. It caches one material per local key across groups, so include every property that should produce distinct lettering. Groups with signs are marked `lettered` before drawing. Rebuild a partially decorated group after a paint error. Keep the cache local to a scene or world and dispose shared materials and textures only after their last use.

## Bind destination pins and list buttons

Import `mapSelection` from `@libraries/city-runtime/map-selection` in the lazy map module. Pass one entry per destination with its `place`, `pin` and `button`.

```ts
const { cancel, close } = mapSelection(dialog, entries, {
  status,
  describe,
  travel,
  loading: (place) => goingTo(place.name),
  failure: (place) => retryMessage(place.name),
  abortOnFailure: true,
});
```

Each selection aborts the previous trip. Use the supplied signal to stop obsolete work and check it before moving the player. Only the current trip updates the status. Set `abortOnFailure` when a rejected trip can leave other resources pending. Keep the service's shared downloads independent of a single trip.

Use `close` for explicit dismissal. Use `cancel` when leaving this map or handling a native cancel event. The service owns dialog events, location and route changes. Pointer and focus events call `describe(place)` on entry and `describe()` on exit.

Import `observeMap` from the same entry to track the current field. It ignores empty sizes and queued close events from an earlier map. On dismissal it cancels the trip and disconnects the observer. Call the returned function before switching maps within an open dialog.

```ts
const stop = observeMap(dialog, field, cancel, (width, height) => {
  view.resize(width, height);
  redraw();
});
```

If your page starts a scene on dialog close, check `dialog.open` first. A reopened dialog still owns the page.

## Pan and zoom a city map

In the lazy map module, import `mapViewport` and `bindMapGestures` from `@libraries/city-runtime/map-gestures`. Extend `mapViewport(worldBounds, initialMinimum, maximum)` once per map type. Keep the local resize, focus, location and ruler rules in the subclass. Set width and height in CSS pixels, the center in world metres and scale in pixels per metre. The viewport projects east to the right and south down. Zoom uses the current pointer or the map center and clamps the result to the supplied bounds.

Call `bindMapGestures` once per map surface.

```ts
const release = bindMapGestures(field, view, redraw);
```

The view accepts pixel deltas in `move(dx, dy)` and a factor and field-relative anchor in `zoom(factor, x, y)`. Keep scale limits, world bounds, keyboard shortcuts and painting in the service. The field captures up to two pointers. A drag pans the map and a pinch zooms around the other pointer. The wheel handler prevents native scrolling.

Losing pointer capture removes the pointer. If the map also ends drags directly on release and cancellation, assign `field.onpointerup = field.onpointercancel = release`. Other maps can ignore the return value.

## Connect the city page

Import the page controls in the entry script. Keep the scene behind its existing dynamic import. The getter may return `undefined` while the map is open or the game is loading.

```ts
import { createCityPage, pageElement } from "@libraries/city-runtime/page";

const { notice, failure, fly } = createCityPage(() => game, {
  failed: "Street view unavailable",
  retry: "Reload",
  aerial: "View from above",
  ground: "Return to ground",
});
pageElement("aerial").onclick = fly;
```

Use the `notice`, `waiting` and `aerial` element IDs from the city page styles. A new notice replaces the previous 3.2-second timer. Pass an initial load error to `failure` to log it and offer a page reload. Use `notice` for a failed trip when the current scene is still playable.

To start a scene, import `cityContext` from the same entry. Start loading the scene and its districts first, then request WebGL 2 without waiting for either download. If context creation throws or returns null, the helper observes the pending load and throws the context error immediately. Your page can offer a retry without a second unhandled rejection.

```ts
const loading = Promise.all([import("./scene"), loadDistricts(pose)]);
const gl = cityContext(canvas, loading, "WebGL 2 required");
const [scene, districts] = await loading;
```

Create one `atlasRequests(dialog, blocked)` function per dialog. Have `blocked` read the live guide, pause and loading state. Call the function before importing a map, passing `true` only to replace a map in an open dialog. If it returns no request, skip the import. Check `request.canDraw()` after loading and `request.canReport()` before displaying an error. This keeps a late import from drawing over a newer choice or replacing it with a retry prompt. Keep each dynamic import and the map-specific drawing code in the service.

The scene decides whether to switch views. Its `aerial()` result after `toggle()` controls the page state and the button's accessible name, pressed state and V shortcut hint. Bind the same callback to the scene's keyboard action.

## Schedule resource parts

Use `@libraries/city-runtime/resources` for the full city loader with map visits, retries and content checks. A service with its own transport can use `@libraries/city-runtime/resource-parts` directly. This subpath does not import Three.js or create a queue.

```ts
import { canPrefetch, dispatchParts, joinParts } from "@libraries/city-runtime/resource-parts";

dispatchParts(jobs, canPrefetch, priority, start);
const bytes = joinParts(await Promise.all(orderedParts));
```

Keep one ordered map of jobs per page. Call `validateParts(source, jobs)` before registering or promoting a selection. For a built asset, provide unique nonempty URLs and decoded integer sizes from 1 to 99,999 bytes in assembly order. A development URL passed as a string has unknown size. Reusing a URL with a different size fails before the queue changes. Register every validated part before dispatch. The priority callback returns `"high"` for a selection, `"low"` for eligible background work, or `"paused"` or `undefined` to suspend a part. Mark a job `"loading"` synchronously in `start`, handle completion or abort in the host and dispatch again when a slot becomes available.

For per-loader deduplication, create `const cache = new PartCache<{ background: boolean }>()` once. Validate against `cache.jobs`, then use `cache.request(url, size, { background })` for each part. The first request sets the initial state. Apply promotions to the returned job and pass `job.cache` to fetch. After validation, call `cache.complete(job, bytes)`. Call `cache.fail(job, error)` for actual failures. The next request for that part uses `reload`, leaving completed siblings in memory. A paused transfer keeps its job and promise.

For a custom transport, import `startPart` from the same subpath. Call `const { controller, finish } = startPart(job, pump)` from the dispatch callback. Pass its signal into the request and check `controller.signal.throwIfAborted()` after each asynchronous read. Mark the job done before resolving it. Only reject or evict the job for errors when the signal is still live. Always call `finish()` in `finally`. A pause releases the slot in a microtask even if the transport never settles. The original callers keep their promise while another attempt takes over.

For a page-lifetime loader, call `watchPartQueue(pump)` once on the first valid browser read. It handles page visibility and online or offline transitions. It subscribes to changes in `navigator.connection` when that object supports events. A page that only exposes network estimates can still use `canPrefetch()` and load explicit selections.

There are six total slots and at most two background reads. A foreground read blocks new background starts, including on the call that resumes a paused queue. The default background policy requires a visible page, no known offline state, no data saver, a connection faster than 3G when known, and a reported downlink strictly above 1.5 Mbps when present. `?prefetch=0` disables it.

Keep the service's length validation, timeouts, retry policy, decoder and cache ownership local. Pass verified buffers in source order. A single part keeps its original buffer.
