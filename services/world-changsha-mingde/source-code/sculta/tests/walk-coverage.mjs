import assert from "node:assert/strict";

// Only the survey supplies the target height and the floor offset. Do not
// count a rejected pose as an image, or allow it to explain a dropped upload.
export function inspectWalkingViews(specs, frames, summary) {
  const pending = new Set(specs.keys());
  assert.equal(summary.n, Object.keys(frames).length, "Frame count mismatch");
  for (const id of Object.keys(frames)) assert(pending.delete(id), "Unknown view " + id);
  const records = summary.rejected ?? [];
  assert(Array.isArray(records));
  const rejected = records.map(({ id, stand, surface }) => {
    assert(pending.delete(id), "Repeated or unknown rejected view " + id);
    assert(typeof stand === "boolean" && Number.isFinite(surface), "Invalid ground reading " + id);
    const spec = specs.get(id);
    const delta = surface + (spec.楼层偏移 ?? 0) + spec.眼高 - spec.位置[1];
    assert(Number.isFinite(delta) && (!stand || Math.abs(delta) > 0.04), "Valid pose " + id);
    return { id, stand, surface, delta };
  });
  return { rejected, absent: [...pending] };
}
