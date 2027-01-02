# @libraries/campus-ui

## Overlay styles

Import the sections in order from the page's main CSS entry. The bundler inlines them. The application still owns the HTML and the selectors for the loaders, gesture surface, compass and local layout overrides.

```css
@import "@libraries/campus-ui/base.css";
@import "./opening.css";
@import "@libraries/campus-ui/atlas.css";
@import "./markers.css";
@import "@libraries/campus-ui/navigation.css";
@import "./heading.css";
@import "@libraries/campus-ui/play.css";
@import "./route-controls.css";
@import "@libraries/campus-ui/controls.css";
@import "./input.css";
@import "@libraries/campus-ui/actions.css";
@import "@libraries/campus-ui/responsive.css";
```

Choose only the sections that fit the existing page. Keep the local files next to the CSS entry. Omit `heading.css` if there is no separate heading layer.

- `base.css` sets the safe areas, page and canvas defaults, buttons, inputs, switches and cards.
- `atlas.css` positions the map controls, footer, toolbar, layers and place card. The full overlay passes pointer input through to the canvas. Actual control surfaces opt back in.
- `navigation.css` styles the label buttons, bottom navigation, scale and small map. The host sets hit testing on `#markers` itself.
- `play.css` styles the radar, controls, compass, intro and current task. Put the local cancel button and any extra toolbar positioning in `route-controls.css`.
- `controls.css` styles the route marker, toast, touch pad and dialog. Keep text field sizing and selection in the host’s `input.css`.
- `actions.css` styles lists, photo grids, buttons and hover or coarse-pointer interaction.
- `responsive.css` adapts the campus header, map toolbar, place card and play controls to narrow or short screens and honors reduced motion. Import it last, then apply local breakpoints for task placement, online controls, flight instruments and any landscape safe-area overrides.

Check the service's built CSS, compressed variants, and portrait and landscape gestures. For a build-on-change preview, watch the directory of the resolved `@libraries/campus-ui/base.css` too. Refresh file dependencies in each service after changes. Run `bun test tests` here for the independent CSS checks.

## Dialog and toast behavior

The optional `overlay` module works with a page containing `#sheet` (a dialog), `#sheetTitle`, `#content`, `#close` and `#toast`. Keep one instance per page. Set up the local icon renderer and the two window events used by that page's controls.

```ts
import { add, createOverlay } from "@libraries/campus-ui/overlay";
const overlay = createOverlay({ icon, pause: "pause", resume: "resume" });
overlay.initUI();
add(overlay.openSheet(title), "p", description);
```

Call `initUI()` once after the controls exist. It renders the local `data-icon` elements and connects the close button, backdrop and cancel event. The first open releases pointer lock and pauses input before showing the dialog. Reopening clears the body and resets scrolling without pausing again. Closing an open dialog emits one resume event. A new toast replaces only the previous timer of this instance. `keyTarget` ignores shortcuts during text composition, on editable targets and while the sheet is open. Keep link creation, labels, image names, storage and event listeners in the application.

Call `overlay.copyLink(url, dialogTitle, successMessage)` directly from the share action. It uses the clipboard during the user gesture and shows the success toast only when the write resolves. When writing is unavailable or the promise rejects, it opens the sheet and selects a read-only text input containing the original URL. A synchronous exception from the clipboard still reaches the caller.

## Campus map controls

Import `@libraries/campus-ui/atlas` in the map module. Keep the local map mode, camera motion, tours, place catalogue, keyboard eligibility and scene switching in that module.

```ts
import { atlasKey, atlasLayers, placeSearch } from "@libraries/campus-ui/atlas";
import { keyTarget } from "@libraries/campus-ui/overlay";

const layers = atlasLayers(() => mode, (forest, relief) => world.layer(forest, relief));
layers.restore(params.get("layers"));
window.addEventListener("keydown", (event) => {
  if (!active || event.defaultPrevented || keyTarget(event)) return;
  atlasKey(event, pan, escape);
});
```

Install the handlers once after the map controls exist. Check any local visibility or special indoor mode before dispatch. Pan receives horizontal X and Z steps, including repeated presses. Escape and the search, locate, top, mapHelp, north, fit, aerial, back, plus and minus controls act once per press. Each named action clicks the button with that ID.

Call `restore` on entry with the three flags for labels, trees and contours. A missing or invalid value keeps the last selection and redraws it. The buttons use IDs `labels`, `trees`, `contours` and `layers`, with `layerPanel` and `reliefKey`. Whitebox disables the trees control while retaining the sandbox choice. Read `layers.labels` when drawing labels and use `layers.encode()` for sharing the current flags.

```ts
placeSearch(body, {
  placeholder, label, all, categories, empty,
  matches: searchPlaces,
  distance: (place) => formatDistance(distance(location, place.landing ?? place)),
  select(place) {
    closeSheet();
    choose(place);
  },
});
```

Provide local strings and ordered categories. The match function receives the raw input and category, with an empty category for all results. It returns the places in display order. Each place has a name. Enter chooses the first result after composition finishes and ignores key repeats.

### Ignore stale map requests

Create one `const route = atlasRequest()` per independent action from `@libraries/campus-ui/atlas`. Call `route.cancel()` when the player leaves the map or changes the selection that owns this action. This releases the optional trigger immediately. Shared downloads can still finish and populate the cache.

```ts
const request = route.begin(button);
try {
  const track = await loadTrack();
  if (request.current) play(track);
} catch (error) {
  if (request.current) report(error);
} finally {
  request.finish();
}
```

A new `begin()` supersedes the previous request even for the same destination. Omit the button if another choice should remain available during loading.

## Coordinate drawing and animation

Create one `FrameQueue` per page for a renderer shared by the map and the player. It listens to page and visibility changes for the lifetime of that page.

```ts
import { FrameQueue } from "@libraries/campus-ui/frames";

const frames = new FrameQueue(render, { next: nextFrameTime, resetAfterDirectDraw: true });
frames.request();
frames.animate(update, 30);
```

Supply a local timing function `next(now, due, rate)`. Return the next deadline in milliseconds to accept a frame, or `undefined` to wait for another callback. Each animation step runs once. Call `animate` again from the step to continue, and `request` whenever the view needs painting. Multiple requests coalesce. A direct `draw()` consumes the pending repaint and preserves a scheduled step. Set `resetAfterDirectDraw` to false to keep the current cadence when that draw replaces a queued repaint.

The first frame timestamp can be at or before the input that woke the controller. Use zero elapsed time for that step. If a held input still needs time to move, call `animate` again even when the position stayed the same. Stop once the input ends and motion settles, or when a positive time step confirms a movement limit.

`cancel()` clears motion and timing while preserving a requested repaint. A hidden page cancels its callback and a returning page requests a fresh draw. Keep context loss, motion quality and input handling local to the renderer.

## Search the local map and choose an arrival

```ts
import { placeDirectory } from "@libraries/campus-ui/places";

const { findPlace, searchPlaces, nearest, approach } = placeDirectory(places, landmarks, inside);
const place = findPlace(query);
const destination = place && approach(place, walkable);
```

Pass the full catalogue in display order, the landmarks eligible for nearby actions, and the site's boundary check. Each entry supplies a key, name, category, centre (`x`, `z`) and footprint (`w`, `d`). Optional fields include an angle in radians, a checked landing point and space-separated aliases. Results retain the original objects and their local metadata.

Use `findPlace` for links. It trims and lowercases the input, checks keys, names and whole aliases, then tries a name prefix. Use `searchPlaces(input, category)` for the results list. It ignores case and whitespace in the search text and keeps the original ordering. An empty category includes all entries.

`nearest(point, list)` measures from each landing or centre, breaking ties in list order. It defaults to the landmarks. Pass an optional list of keys to skip places already visited, for example `nearest(player, landmarks, visitedKeys).place ?? currentLandmark`. The search reads the keys on every call without making a filtered list. An empty or fully excluded list gives no place and infinite distance.

`approach` tests the entrance, other sides and progressively wider rings around the entrance. It calls the local ground check only inside the site. Handle an undefined destination without moving the player.

## Order a route search

For a service that uses just the queue, add `@libraries/campus-ui` as a local dependency and run `bun run --cwd ../../services-libraries/campus-ui test:route-queue` from the service alongside its own path tests.

Import these functions in the on-demand directions module. They only manage the open set of a search. Each service computes its own total score `f` and keeps its own costs, predecessors, collision checks, cancellation and time budget.

```ts
import { popNode, pushNode } from "@libraries/campus-ui/route-queue";

const open: { id: number; g: number; f: number }[] = [];
pushNode(open, { id: start, g: 0, f: estimate(start) });
const first = popNode(open);
```

Use one array per search. Push a new node when an estimate improves and reject outdated entries against your local best costs. Leave each score unchanged while queued. `popNode` returns the original node with the lowest score or `undefined` when empty. On equal scores, insertion keeps the parent and removal favors the left child unless the tail can stay in place. This preserves the existing choice between equal-cost routes.

## Read a campus link

```ts
import { placeDirectory, route } from "@libraries/campus-ui/places";

const { map, color, view, place } = route(new URL(location.href));
const { findPlace } = placeDirectory(places, landmarks, inside);
const selected = findPlace(place);
```

Use `map` to choose between the map and the walk before loading either scene. Both `/sky_view` and `/sky-view` accept a trailing slash and default to the white model. The legacy `/campus` path defaults to color unless the mode is `whitebox`. Mode values are case insensitive. Both `sandbox` and `sandsandbox` request color. Keep the canonical spelling for outgoing links in the service.

The first `place` value takes precedence over `site`, then `building`. An explicit blank stays blank. Resolve the decoded value in the service's own directory. The reader does not change the URL, open a scene or access storage.

## Time an ordered route

```ts
import { CheckpointRun } from "@libraries/campus-ui/checkpoints";

const run = new CheckpointRun(performance.now(), { gates, seconds: 60, radius: 4 });
const event = run.advance(position, performance.now());
```

Supply the route in visit order, a time limit in seconds and a radius in map units. Each gate and the current position need an `x` and a `z`. Keep the route fixed for the attempt. Pass millisecond timestamps from the same clock to `advance`, `pause`, `resume` and `elapsed`. The elapsed time is in seconds and excludes pauses.

Only the next gate counts. Reaching its boundary is enough. At the deadline, expiry takes priority over arrival. An update returns `"pass"` for an intermediate gate, `"finish"` at the last one, `"expired"` on timeout or `undefined` without a change. After a finish or timeout, use a new run for the next attempt. Keep records, controls and feedback in the service.

For a live attempt, `run.countdown(now)` returns `seconds` rounded up for display and `delayMs` until the next update. The delay targets three milliseconds past the next boundary and stays between 16 and 1,000 milliseconds. An elapsed deadline returns `undefined` without changing the run. Keep the timer in the service, clear it on pause or exit, and reschedule from the current clock after resuming. A paused reading stays fixed.

## Look around the scene

```ts
import { bindPointerLook } from "@libraries/campus-ui/pointer";

const pointer = bindPointerLook(canvas, {
  active: () => playing && !paused,
  look,
  save,
  lock: { denied: showDragHint, reset: resetInput },
});
```

Bind once per page. The first pointer controls the drag. The service receives incremental pixel deltas in `look(x, y)` and a single `save()` on loss of that capture. Read `pointer.dragging` for motion feedback. Call `pointer.reset()` from the service's input reset to forget a drag without saving twice. Keep camera angles, animation and save timing in the service.

Omit `lock` for drag alone. With it, a mouse click can request pointer lock after a press without movement. Locked motion uses 55% of the reported mouse deltas. A denied request calls the local hint, and losing lock resets the service's inputs.

## Restore and share an atlas view

Use `readView(params)` from `@libraries/campus-ui/atlas` after choosing the initial place and restoring the layer flags. Validate the point against the local map with `if (view.point && inside(...view.point))`. Apply it before setting the selected place's zero-based `view.angle` (including zero). If `view.camera` is present, apply its first three numbers to the eye and the next three to the target, then update the controls. Each field is independent. Keep the local camera defaults for invalid input.

For a new link, create a fresh URL with the service's own path and mode. Pass the original place catalogue and selected object to `viewLink(url, { places, selected, angle, camera: coordinates, layers: layers.encode() })`, where `coordinates` contains the eye followed by the target. This writes to the URL and returns its href. Listed destinations use object identity. Custom points keep their precision, while the six camera components are rounded to three decimal places. The visible angle starts at one. The service decides how to display or copy the result.

## Steer with a touch pad

```ts
import { bindJoystick } from "@libraries/campus-ui/pointer";

const stick = bindJoystick(pad, knob, (turn, push, event) => {
  updateAxes(turn, push);
  wake(event.pointerId, event.timeStamp);
});
pad.onlostpointercapture = (event) => {
  if (stick.release(event.pointerId)) stopSteering();
};
```

Bind once when the touch controls are present. The first pointer owns the pad. The knob follows a circle with a radius of 32% of the pad width. Each axis is zero through 0.14 of that radius. Right turns and forward movement are positive. The service can use `onpointerup` for short taps before capture is lost.

Clear the axes and knob transform in `stopSteering` and in the service's input reset. Call `stick.reset()` on blur, pause or exit to discard the captured ID. A later loss of that capture will return false. Keep saving and frame scheduling in the service.

## Connect the atlas toolbar

Bind the controls once after creating the local picker and OrbitControls. Import `bindAtlasPlaces` and `bindAtlasDrag` from `@libraries/campus-ui/atlas`.

```ts
bindAtlasPlaces(world, {
  picker,
  options,
  selected: () => selected,
  mode: () => mode,
  choose,
  overview: () => focus(0),
  unselect,
  turn(place) {
    angle = (angle + 1) % 4;
    select(place);
  },
  stopTour,
});
bindAtlasDrag(controls, T.MOUSE, T.TOUCH);
```

Keep the initial empty option for the overview. The binder appends the supplied places in order. Keep their identities, camera angles and search labels local. The travel buttons use the current selection. Clicking the active map mode keeps a tour running. Switching modes stops the tour before reading the restored selection. Supply the mouse and touch constants from the same Three.js instance as the controls. Pan and rotate update the left and right buttons and single-finger gestures, leaving the middle button and two-finger gestures alone.

Bind the zoom, north and overhead buttons with `bindAtlasOrbit` from the same module. Pass the returned pan function to `atlasKey` in the active map. The first callback stops the tour and disables automatic framing before the controls read the view. The second applies the change and requests a frame. Repeated zooms at a distance limit can leave the existing frame untouched.

```ts
const pan = bindAtlasOrbit(
  controls,
  () => {
    stopTour();
    automatic = false;
  },
  update,
);
```

Use `bindAtlasMotion(controls, () => active, onChange)` to ignore tiny interactive changes at the zoom limits. In `onChange(manual)`, disable automatic framing for a manual change and request a frame for either kind of change. Call `motion.rendered()` after drawing the map, never when scheduling it. Call `motion.cancel()` when the host interrupts a gesture. Keep visibility, pointer capture and frame timing local.

For pointer selection, call `bindAtlasGestures(surface, controls, motion, () => active, onTap)` once on the element connected to OrbitControls. The returned function cancels an interrupted gesture. Call it on blur, scene suspension and exit. Capture loss is already handled. The map receives the end event and the original press for a single primary tap within five CSS pixels. Check tour and overlay state before using either event for a hit test.

Create `atlasLabels<Place>(root, label, activate)` once for a map. Reuse a `Map<Place, string>` of visible places and their CSS transforms. Clear and refill it from the local projection before each `labels.draw(projected, selected)`, even when all labels are hidden. Keep place objects stable. The initial pool has `labels.capacity` buttons. Use `labels.placeFor(button)` when handling pointer releases separately, and let `activate(place, event)` handle only the remaining inputs. The host owns placement, occlusion, text and compact limits.

Use `atlasLayout(line, project)` for an SVG route and label collisions. Project local route points into normalized device coordinates. Once per frame, call `layout.begin(width, height, route)`, pass visible panel rectangles to `layout.avoid(rect)`, then call `layout.label(point, w, h)` in priority order with projected points and CSS pixel sizes. A returned transform reserves the box. The host clears the path when removing a route and decides when panel bounds need measuring again.

## Postcard images

Import the helpers in the service's lazy photo module. Capture the frame in the host before encoding it. The host owns storage, validation, captions, downloads and any progress updates.

```ts
import { addPostcard, postcardGrid, postcardJPEG } from "@libraries/campus-ui/postcards";

const image = postcardJPEG(canvas);
addPostcard(detail, { name, image });
postcardGrid(album, cards, openCard);
```

The JPEG uses quality 0.82 and fits inside 1120 × 1120 without upscaling. Drawing and encoding errors reach the caller. Use validated images and display names. The grid renders cards in the supplied order, uses each name as the image alternative and label, and passes the original item to the selection callback. Use the album layout in `actions.css` or provide local styles.

### Choose between capture and the album

Keep the import in the game so neither action loads the photo tools at startup.

```ts
import { postcardActions } from "@libraries/campus-ui/postcard-actions";

const photos = postcardActions({
  load: () => import("./photos"),
  available: () => active && !modal(),
  capture(module) {
    drawFrame();
    module.snap(canvas, nearestPlace, canCollect);
  },
  failed: showPhotoError,
});
```

Call `photos.capture()` for the camera or `photos.gallery()` after closing the previous sheet. Call `photos.cancel()` when leaving the game. A newer request supersedes the old one, including a failed import. The current action runs synchronously after loading and can report a failure even if it has already opened a sheet.

## Draw a campus radar

Create one renderer per 272 × 272 radar. Draw the site chart in world coordinates, after the player has been centered and the context scaled.

```ts
import { createRadar } from "@libraries/campus-ui/radar";

const { drawMap, updateBearing } = createRadar(ctx, arrow, (image) => {
  ctx.drawImage(image, chartLeft, chartTop, chartWidth, chartHeight);
});

if (mapChanged) drawMap(player, routePoints, destination, zoom, chart);
const remaining = updateBearing(player, routePoints, destination);
```

Omit the chart until it loads. Redraw when the chart becomes available. Keep the zoom, redraw policy, player heading and distance label local. Call `updateBearing` independently when turning. It points to the first waypoint and returns the distance along the supplied points. With an empty route it uses the destination directly.

For the on-screen waypoint, create `courseMarker(element, pose, project, caption)` once with a stable element containing a span. Pass the current target to the returned function after drawing, or omit it to hide the marker. Project the target at the supplied height above local terrain and return normalized device coordinates. The service supplies the caption from the rounded distance in meters. An unchanged frame keeps the previous text and pixel position.

## Add a row of settings

Import `choiceRow` from `@libraries/campus-ui/choices` in the scene that owns the settings. Create the row while rendering the open sheet. Each call to the returned function adds a button, reading the current selection at that point.

```ts
const addSize = choiceRow(sheet, showSettings, () => size, setSize);
addSize(1, "Compact");
addSize(2, "Full");
```

The button applies its value synchronously before calling `showSettings`. Selecting the current value still applies it. A thrown error stops the redraw. Keep labels, persistence and model changes in the host.

## Time a guided tour

```ts
import { TourTimeline } from "@libraries/campus-ui/tour-clock";

class TourClock extends TourTimeline {
  protected readonly durationMs = 90_000;
}

const clock = new TourClock();
clock.resume(performance.now());
const progress = clock.advance(performance.now());
```

Set a positive duration in milliseconds. Pass animation frame timestamps from the same time origin to `advance` and draw the returned fraction. Stop scheduling frames on pause or when the fraction reaches 1. On resume, pass the current time to `resume` before drawing again. A frame queued before that time keeps the paused position.

Use `reset` to clear progress and `resume` to set the start time for the next route. Keep route selection, camera samples and any skip controls in the service. A subclass that adjusts `elapsed` for a skip should call `resume` at the skip timestamp.

## Opt in to game sound

Use `soundSession` from `@libraries/campus-ui/sound-session` in the game. Keep the synthesizer in a lazy module, for example `export { createSound } from "@libraries/campus-ui/sound"` in the service's `sound.ts`.

```ts
const audio = soundSession({
  async load(context) {
    await context.resume();
    return import("./sound");
  },
  audible: () => active && frames.visible,
  changed: (state) => button.setAttribute("aria-pressed", String(state === "on")),
});
button.onclick = () => void audio.toggle();
```

Call `toggle()` directly in the gesture. Services that already load both in parallel can use `const [, effects] = await Promise.all([context.resume(), import("./sound")])` and return `effects` from `load`. Keep icons and messages for `on`, `off` and `failed` local.

Use `audio.sound?.jump()`, `step(ride)`, `bell()` or `capture()` at the existing action points. The last voice schedules suspension after 500 ms. Call `audio.pause()` when the scene stops or the page is hidden, including during loading. New notes wake the context. Muting detaches the context immediately so an earlier close or failed load cannot change the next session.
