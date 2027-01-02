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

### Network estimates and events

Read `networkConnection()` from `@libraries/world-resources/network-events` in a browser. Apply the service's own data saver, latency and visibility checks even if the connection cannot send events. Keep online and visibility listeners on the host. The default `createResources` queue already observes these events. When only network estimates are available, a visibility change or an online event rechecks queued work.

Use `watchNetworkChanges(link, check, "page")` for a page queue. A short-lived texture pass should save the result of `watchNetworkChanges(link, check, "view")` and call `stop?.()` on exit. A view subscribes only when it can detach again.

### Checking content-addressed downloads

For `splitAsset` URLs with an eight-character base64url SHA-256 prefix, import the standalone subpath. This does not start a queue or attach listeners.

```ts
import { downloadPart, expectedPartDigest, verifyPartDigest } from "@libraries/world-resources/part-integrity";

const bytes = await downloadPart(
  (active) => fetch(url, { priority, cache, signal: active }),
  declaredSize,
  signal,
  {
    status: (code) => "HTTP " + code,
    length: "Incorrect length for " + url,
    stalled: "Download stalled " + url,
  },
);
const expected = expectedPartDigest(url, declaredSize);
if (expected) await verifyPartDigest(bytes, expected, "Incorrect digest for " + url);
signal.throwIfAborted();
```

Pass the request's signal to the transport. A built part can take as long as it needs if data keeps arriving. After 30 seconds without headers or new bytes, only that attempt fails. A queue can then release the slot and keep completed siblings. A pause still belongs to the queue. HTTP failures and invalid declared part lengths cancel the unread body without waiting for cleanup. A retry sees the original error.

If the host already enforces a deadline, check the response status and call `readPartBody(response, declaredSize, signal, lengthError)` directly. For a declared size below 100,000 bytes, the reader counts decoded bytes, stops on overflow and releases the stream when paused. Wait for the end even if the expected number of bytes has arrived. Use zero for a development URL without a declared size. Do not pass manifests with hexadecimal hashes. Without Web Crypto the host still checks length and decoding. A short filename prefix detects accidental corruption, and does not authenticate the source. Cache only after checking cancellation, and reload the rejected part on retry.

### Queues with a different cache lifetime

Use `@libraries/world-resources/part-policy` when a host keeps only in-flight transfers. Keep one `PartDemand` object alongside each shared promise, including after it leaves the waiting list. When the player selects that part, call `promotePart(demand, "auto")` or `promotePart(demand, "high")`. A promotion returns true once per increase and replaces the previous view predicate.

On failure, check `retryableInterruption(demand, error)` against the live object. The host limits attempts, handles visibility and connectivity, and uses the new priority for a retry. Keep any original slot accounting until the running transfer settles. `canPrefetchOn(connection)` tests network hints only. Check page visibility, online state, local prefetch settings and available slots before starting optional work.

Run `bun test tests` here and run the owning service's tests and build after reinstalling its local packages. Production code has no external dependencies.
