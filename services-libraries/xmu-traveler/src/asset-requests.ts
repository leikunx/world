type FailurePolicy = "retry" | "once";

// One set per scene. A successful job has already attached its asset.
// Capture the policy at request time, independently of later costume changes.
export function assetRequests(
  ready: () => void,
  failed: (id: string, error: unknown) => void,
  defaultPolicy: FailurePolicy = "retry",
) {
  const claimed = new Set<string>();
  return function load(id: string, job: () => Promise<void>, policy = defaultPolicy) {
    if (claimed.has(id)) return;
    claimed.add(id);
    function reject(error: unknown) {
      if (policy === "retry") claimed.delete(id);
      failed(id, error);
    }
    try {
      job().then(ready).catch(reject);
    } catch (error) {
      reject(error);
    }
  };
}
