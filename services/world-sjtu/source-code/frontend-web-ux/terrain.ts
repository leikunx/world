import { Ground } from "./ground.js";
import { area, tile, near, type Pose } from "./places";
import { available, modelBytes, prioritize } from "./resources";

export function terrain(redraw: () => void, warn: (msg: string) => void) {
  const tiles = new Map<number, Ground>();
  const jobs = new Map<number, Promise<void>>();
  const errors = new Set<number>();
  const district = (x: number, y: number) => area(tile(x, y));
  const filename = (id: number) => "floor-" + id + ".bin";
  function load(id: number, high = true) {
    const name = filename(id);
    if (!available(name) || tiles.has(id)) return Promise.resolve();
    const existing = jobs.get(id);
    if (existing) {
      if (high) prioritize(name);
      return existing;
    }
    const job = modelBytes(name, high ? "high" : "auto")
      .then((bytes) => {
        const g = new Ground(JSON.parse(new TextDecoder().decode(bytes)));
        tiles.set(id, g);
        errors.delete(id);
        redraw();
        if (tiles.size > 9) tiles.delete(tiles.keys().next().value);
      })
      .finally(() => {
        jobs.delete(id);
      });
    jobs.set(id, job);
    return job;
  }
  function request(id: number, high = true) {
    if (errors.has(id)) return;
    load(id, high).catch(() => {
      errors.add(id);
      warn("路面数据未加载，恢复网络后可重试");
    });
  }
  function sample(x: number, y: number, forCamera = false) {
    const id = district(x, y),
      g = tiles.get(id);
    if (g) return g.floor(x, y, forCamera);
    if (!available(filename(id))) return 0;
    request(id);
    return -1;
  }
  function ahead(p: Pose, n: number) {
    const current = district(p.x, p.y);
    const next = district(p.x + Math.sin(p.yaw) * n, p.y + Math.cos(p.yaw) * n);
    if (next !== current && !tiles.has(next)) request(next, false);
  }
  window.addEventListener("online", () => {
    for (const k of [...errors]) {
      errors.delete(k);
      request(k);
    }
  });
  return { sample, ahead, at: (x: number, y: number) => load(district(x, y)) };
}
