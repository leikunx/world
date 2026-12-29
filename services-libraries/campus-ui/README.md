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
```

Choose only the sections that fit the existing page. Keep the local files next to the CSS entry. Omit `heading.css` if there is no separate heading layer.

- `base.css` sets the safe areas, page and canvas defaults, buttons, inputs, switches and cards.
- `atlas.css` positions the map controls, footer, toolbar, layers and place card. The full overlay passes pointer input through to the canvas. Actual control surfaces opt back in.
- `navigation.css` styles the label buttons, bottom navigation, scale and small map. The host sets hit testing on `#markers` itself.
- `play.css` styles the radar, controls, compass, intro and current task. Keep cancellation, dialogs, breakpoints and page-specific layouts in the main entry after the imports.

Check the service's built CSS, compressed variants, and portrait and landscape gestures. For a build-on-change preview, watch the directory of the resolved `@libraries/campus-ui/base.css` too. Refresh file dependencies in each service after changes. Run `bun test tests` here for the independent CSS checks.
