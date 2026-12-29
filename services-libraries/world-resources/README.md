# World resources

A page owns one queue for its ordered, content-addressed parts. The host keeps its manifest, opening downloads, model encodings and choices about which views need a resource.

```ts
import { createResources } from "@libraries/world-resources";

export const superseded = Symbol("view changed");
const resources = createResources({
  assets, initial, radar: radarAssetName, superseded, autoLimit: 8,
});
const bytes = await resources.modelBytes(modelName);
```

Pass the opening map from the HTML loader and remove its property from the page at handoff. Each entry contains the original response promise and abort controller. The queue attaches visibility and network listeners for the lifetime of the page. Create it once, outside render loops.

- High priority can use all 10 slots. Automatic refinements stop starting at `autoLimit` total active transfers or at `whileUrgent` when a foreground transfer is active. Use positive limits at most 10.
- When the player needs an automatic or speculative download, call `prioritize(name)` and keep awaiting the existing read. Active parts count toward `whileUrgent` immediately. Other transfers finish normally. New automatic reads wait until the queue has room.
- Use `warm(name)` after the scene settles. It reads uncached parts in order in an idle slot. `warmFirstOnly` limits it to one missing part. Use `setMoving` to suspend speculation during motion and `warm()` to forget a queued neighbor.
- Models use gzip unless `rawModel(name)` returns true. The caller handles any additional decoding. Use `textureImage(name, needed)` for WebP payloads, including images split across binary parts. Part lengths must be below 100,000 bytes.
- Use a live `needed` predicate for optional work. A superseded view rejects with the supplied symbol. An interrupted foreground or automatic read may retry a failed part once. Completed parts remain cached.

Run `bun test tests` here and run the owning service's tests and build after reinstalling its local packages. Production code has no external dependencies.
