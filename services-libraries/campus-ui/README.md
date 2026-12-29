# @libraries/campus-ui

## Overlay styles

Import the sections in order from the page's main CSS entry. The bundler inlines them. The application still owns the HTML and the selectors for the loaders, gesture surface, compass and narrow layouts.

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
```

Choose only the sections that fit the existing page. Keep the local files next to the CSS entry. Omit `heading.css` if there is no separate heading layer.

- `base.css` sets the safe areas, page and canvas defaults, buttons, inputs, switches and cards.
- `atlas.css` positions the map controls, footer, toolbar, layers and place card. The full overlay passes pointer input through to the canvas. Actual control surfaces opt back in.
- `navigation.css` styles the label buttons, bottom navigation, scale and small map. The host sets hit testing on `#markers` itself.
- `play.css` styles the radar, controls, compass, intro and current task. Put the local cancel button and any extra toolbar positioning in `route-controls.css`.
- `controls.css` styles the route marker, toast, touch pad and dialog. Keep text field sizing and selection in the host’s `input.css`.
- `actions.css` styles lists, photo grids, buttons and hover or coarse-pointer interaction. Keep page-specific breakpoints after all imports.

Check the service's built CSS, compressed variants, and portrait and landscape gestures. For a build-on-change preview, watch the directory of the resolved `@libraries/campus-ui/base.css` too. Refresh file dependencies in each service after changes. Run `bun test tests` here for the independent CSS checks.

## Dialog and toast behavior

The optional `overlay` module works with a page containing `#sheet` (a dialog), `#sheetTitle`, `#content`, `#close` and `#toast`. Keep one instance per page. Set up the local icon renderer and the two window events used by that page's controls.

```ts
import { add, createOverlay } from "@libraries/campus-ui/overlay";
const overlay = createOverlay({ icon, pause: "pause", resume: "resume" });
overlay.initUI();
add(overlay.openSheet(title), "p", description);
```

Call `initUI()` once after the controls exist. It renders the local `data-icon` elements and connects the close button, backdrop and cancel event. The first open releases pointer lock and pauses input before showing the dialog. Reopening clears the body and resets scrolling without pausing again. Closing an open dialog emits one resume event. A new toast replaces only the previous timer of this instance. `keyTarget` ignores shortcuts during text composition, on editable targets and while the sheet is open. Keep share copy, image names, storage and event listeners in the application.
