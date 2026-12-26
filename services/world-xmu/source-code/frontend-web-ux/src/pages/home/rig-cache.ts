export function rigCache<Key extends string, Rig extends { dispose(): void }>(
  load: (key: Key) => Promise<Rig>,
) {
  const ready = new Map<Key, Rig>();
  const pending = new Map<Key, Promise<void>>();
  let active: Key | undefined;
  let requested: Key | undefined;

  function find(key: Key) {
    const rig = ready.get(key);
    if (rig) {
      ready.delete(key);
      ready.set(key, rig);
    }
    return rig;
  }

  function select(key: Key) {
    if (key === active) return ready.get(key);
    const rig = find(key);
    if (rig) active = key;
    return rig;
  }

  function prepare(key: Key) {
    requested = key;
    if (find(key)) return Promise.resolve();
    const existing = pending.get(key);
    if (existing) return existing;
    const job = load(key)
      .then((rig) => {
        ready.set(key, rig);
        // Keep the mounted model and up to two alternatives. Slow, older
        // downloads cannot evict the most recently requested look.
        if (ready.size <= 3) return;
        for (const [name, cached] of ready) {
          if (name === active || name === requested) continue;
          ready.delete(name);
          cached.dispose();
          break;
        }
      })
      .finally(() => pending.delete(key));
    pending.set(key, job);
    return job;
  }

  return { prepare, select };
}
