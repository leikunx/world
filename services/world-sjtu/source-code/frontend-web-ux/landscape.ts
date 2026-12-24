import * as T from "three";
import { props } from "../../data/scene.json";
import { type Block, decode } from "./mesh";
import { near, place, tile, area, centre } from "./places";
import { available, modelBytes, prioritize, superseded, warm } from "./resources";
import { type Display, tier, overview } from "./renderer";

type TileMesh = T.Mesh<T.BufferGeometry, T.Material>;
export function geometry(block: Block) {
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.BufferAttribute(block.position, 3));
  mesh.setAttribute("palette", new T.BufferAttribute(block.color, 4, true));
  mesh.setIndex(new T.BufferAttribute(block.index, 1));
  mesh.computeBoundingSphere();
  mesh.userData.spans = block.spans;
  return mesh;
}
type XY = { x: number; y: number };
type Group = { meshes: TileMesh[]; quality: number; last: number };
const gateKey = 65534;
const tiles = Array.from({ length: 1024 }, (_, i) => i).filter((i) =>
  available("cell-" + i + ".bin"),
);
const mobile = tier === "mobile";
const score = (id: string) => (id === "overview.bin" ? 0 : id.startsWith("area-") ? 1 : 2);
const gateDistance = (p: XY) => near(p, { x: -360.988, y: -571.699 });
export function landscape(view: Display, problem: (msg: string) => void) {
  const { scene, material, shade } = view;
  let maskFor: ((block: Block) => Int16Array | undefined) | undefined;
  Object.assign(material.defaultAttributeValues, { streetProp: [0, 0, 0] });
  const loaded = new Map<string, Group>();
  const busy = new Map<string, Promise<void>>();
  const failed = new Map<string, number>();
  let age = 0,
    visible = new Map<number, TileMesh>(),
    desired = new Set<string>();
  let total = 0;
  function update() {
    const next = new Map<number, TileMesh>();
    for (let quality = 0; quality < 3; quality++)
      for (const [file, g] of loaded) {
        if (g.quality !== quality) continue;
        for (const m of g.meshes) {
          const k = m.userData.key;
          if (
            desired.has(file) ||
            file === "overview.bin" ||
            (quality === 1 && desired.has("cell-" + k + ".bin"))
          )
            next.set(k, m);
          m.visible = false;
        }
      }
    for (const m of next.values()) m.visible = true;
    const changed =
      visible.size !== next.size || Array.from(visible).some(([k, m]) => next.get(k) !== m);
    visible = next;
    if (changed) shade();
    // Only geometry is evicted. Network parts are still shared with warm visits.
    const budget = (mobile ? 36 : 86) * 1024 * 1024;
    if (total > budget) {
      for (const [id, g] of [...loaded].sort((a, b) => a[1].last - b[1].last)) {
        if (desired.has(id) || g.quality === 0 || g.meshes.some((m) => m.visible)) continue;
        for (const m of g.meshes) {
          total -= m.userData.bytes;
          scene.remove(m);
          m.geometry.dispose();
        }
        loaded.delete(id);
        if (total < budget * 0.81) break;
      }
    }
  }
  const highQueue = new Set<string>();
  async function load(id: string, high = false): Promise<void> {
    if (!available(id)) return;
    if (high) {
      desired.add(id);
      highQueue.add(id);
    }
    const g = loaded.get(id);
    if (g) {
      g.last = age;
      if (high) update();
      highQueue.delete(id);
      return;
    }
    if (busy.has(id)) {
      if (high) prioritize(id);
      return busy.get(id);
    }
    const needed = () => desired.has(id) || highQueue.has(id);
    const promise = (async () => {
      const buf = await modelBytes(id, high ? "high" : "auto", needed);
      if (!needed()) return;
      const meshes = decode(buf).map((block) => {
        const m = new T.Mesh(geometry(block), material);
        const mask = maskFor?.(block);
        if (mask) m.geometry.setAttribute("streetProp", new T.BufferAttribute(mask, 3));
        m.userData.key = block.key;
        m.name = id;
        m.castShadow = true;
        m.receiveShadow = true;
        total += m.userData.bytes =
          block.index.byteLength +
          block.position.byteLength +
          block.color.byteLength +
          (mask?.byteLength ?? 0);
        scene.add(m);
        return m;
      });
      loaded.set(id, { quality: score(id), meshes, last: age });
      failed.delete(id);
      update();
    })();
    busy.set(id, promise);
    try {
      await promise;
    } finally {
      busy.delete(id);
      highQueue.delete(id);
    }
  }
  function recover(id: string, e: unknown) {
    if (e === superseded) return;
    const count = (failed.get(id) || 0) + 1;
    failed.set(id, count);
    if (count === 1) {
      window.setTimeout(() => {
        if (desired.has(id) && !document.hidden && navigator.onLine)
          void load(id).catch((err) => recover(id, err));
      }, 1500);
    } else if (count === 2) problem("部分细节未能加载，请检查网络后重试");
  }
  async function first(p: XY, altitude = 0) {
    const first = area(tile(p.x, p.y));
    const jobs = overview || altitude > 175 ? ["overview.bin"] : ["area-" + first + ".bin"];
    if (!overview && gateDistance(p) < 206 && altitude < 176) jobs.unshift("gate.bin");
    if (!jobs.some(available)) jobs.push("overview.bin");
    await Promise.all(jobs.map((j) => load(j, true)));
    update();
  }
  let prior: XY | undefined,
    priorWidth = 0,
    priorHeading = 0,
    priorWhite = false;
  const propsLayer = planting(view, problem);
  let epoch = 0;
  function refine(
    p: XY,
    width: number,
    heading: number,
    white = false,
    trees = true,
    force = false,
  ) {
    const multi = overview ? width > 425 : width > 235;
    propsLayer.show(p, width, trees && !white, heading, force);
    if (
      !force &&
      prior &&
      near(p, prior) < (multi ? 32 : 15) &&
      Math.abs(width - priorWidth) < Math.max(5, width * 0.08) &&
      Math.abs(heading - priorHeading) < 0.47 &&
      priorWhite === white
    )
      return;
    prior = { ...p };
    priorWidth = width;
    priorHeading = heading;
    priorWhite = white;
    const seq = ++epoch;
    age++;
    const dx = Math.sin(heading),
      dy = Math.cos(heading);
    const ranked = tiles
      .map((id) => {
        const c = centre(id),
          distance = near(p, c);
        const ahead = overview ? 1 : ((c.x - p.x) * dx + (c.y - p.y) * dy) / Math.max(1, distance);
        return { id, distance, ahead, priority: distance * (1.24 - 0.42 * ahead) };
      })
      .sort((a, b) => a.priority - b.priority);
    const wants = new Set<string>();
    function want(id: string) {
      if (available(id)) wants.add(id);
    }
    if (overview || width > 12) want("overview.bin");
    if (gateDistance(p) < (overview ? Math.min(270, 135 + width) : 325) && width < 590)
      want("gate.bin");
    if (width < 690) {
      for (const t of ranked) {
        const { id, distance, ahead } = t;
        if (distance < 145 || (distance < (overview ? width * 0.72 + 164 : 320) && ahead > -0.49))
          want("area-" + area(id) + ".bin");
      }
    }
    if (width < (overview ? 250 : 155)) {
      for (const t of ranked) {
        const { id, distance, ahead } = t;
        if (
          id === tile(p.x, p.y) ||
          distance < 105 ||
          (distance < (mobile ? 156 : 209) && ahead > 0)
        )
          want("cell-" + id + ".bin");
      }
    }
    desired = wants;
    update();
    if (!white) void view.atlasLight();
    const q = [...wants].filter((id) => !loaded.has(id));
    for (const key of wants) {
      const g = loaded.get(key);
      if (g) g.last = age;
    }
    // Do not start all model decompressions in one task. Input and camera
    // changes can supersede a refinement queue, including on WebKit.
    async function worker() {
      while (q.length && epoch === seq) {
        const id = q.shift()!;
        if ((failed.get(id) ?? 0) > 1) continue;
        try {
          await load(id);
        } catch (e) {
          recover(id, e);
        }
        if (q.length) await new Promise(requestAnimationFrame);
      }
    }
    warm();
    void Promise.all([worker(), worker()]).then(() => {
      if (seq !== epoch || width > 190 || white) return;
      const next = ranked.find(
        ({ id, ahead }) =>
          ahead > 0.3 && !wants.has("cell-" + id + ".bin") && !loaded.has("cell-" + id + ".bin"),
      );
      if (next) warm("cell-" + next.id + ".bin");
    });
  }
  function focus(p: XY, width: number) {
    const key = tile(p.x, p.y);
    const ids = width < 250 ? ["cell-" + key + ".bin"] : ["area-" + area(key) + ".bin"];
    if (gateDistance(p) < 135 && width < 590) ids.unshift("gate.bin");
    for (const id of ids) if (available(id)) void load(id, true).catch((e) => recover(id, e));
  }
  function retry() {
    propsLayer.clearFailures();
    failed.clear();
    if (prior) refine(prior, priorWidth, priorHeading, priorWhite, propsLayer.enabled, true);
  }
  window.addEventListener("online", retry);
  function pick(ray: T.Raycaster) {
    const hits = ray.intersectObjects([...visible.values()], false);
    for (const hit of hits) {
      const ix = (hit.faceIndex ?? -1) * 3;
      const s =
        hit.object instanceof T.Mesh
          ? hit.object.geometry.userData.spans.find(
              (v: { start: number; end: number }) => ix >= v.start && ix < v.end,
            )
          : null;
      if (s) return place(s.site);
      if (!s && hit.point.y > 1) return;
    }
  }
  function distance(ray: T.Raycaster) {
    return (
      ray.intersectObjects(
        [...visible.values()].filter((m) => {
          const ball = m.geometry.boundingSphere!;
          return ball.distanceToPoint(ray.ray.origin) < ray.far;
        }),
        false,
      )[0]?.distance ?? Infinity
    );
  }
  return {
    // The atlas never imports the walker's collision or occlusion catalogue.
    setOccluders(provider: (block: Block) => Int16Array | undefined) {
      maskFor = provider;
    },
    first,
    refine,
    load,
    focus,
    pick,
    distance,
    retry,
    meshes: () => [...visible.values()],
    status: () => ({
      display: [...new Set([...visible.values()].map((m) => m.name))],
      queue: [...desired].filter((k) => !loaded.has(k)),
      failed: [...failed.keys()],
      bytes: total,
      ...propsLayer.status(),
    }),
  };
}

type Instance = { x: number; y: number; z: number; angle: number; scale: number };
type SetOfProps = {
  key: number;
  name: string;
  poses: Instance[];
  low?: T.InstancedMesh;
  full?: T.InstancedMesh;
};
function planting(view: Display, problem: (msg: string) => void) {
  const { scene, material, shade } = view;
  let active = false,
    init: Promise<void> | undefined;
  let layoutState = "idle";
  let prior: XY | undefined,
    radius = 0,
    bearing = 0;
  const pending = new Set<number>(),
    bad = new Set<number>();
  const groups: SetOfProps[] = [];
  const root = new T.Group();
  root.name = "植被与街道设施";
  scene.add(root);
  function make(g: SetOfProps, b: Block) {
    const m = new T.InstancedMesh(geometry(b), material, g.poses.length);
    // The two horizontal half-extents in the model catalogue are shared
    // by all instances of this prototype, including the coarse canopy.
    const extent = props[g.name as keyof typeof props][1];
    const crown =
      /^(tree_|course_camphor)/.test(g.name) && Array.isArray(extent)
        ? Math.max(extent[0], extent[1])
        : 0;
    m.geometry.setAttribute(
      "crownRadius2",
      new T.InstancedBufferAttribute(new Float32Array([crown * crown]), 1, false, g.poses.length),
    );
    m.count = 0;
    m.name = g.name;
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(m);
    return m;
  }
  async function begin() {
    const [layout, canopy] = await Promise.all([
      modelBytes("planting.bin", "auto"),
      modelBytes("canopy.bin", "auto"),
    ]);
    const low = decode(canopy);
    const names = Object.keys(props);
    let i = 0;
    while (i < layout.byteLength) {
      const [key, count] = new Uint16Array(layout, i, 2);
      i += 4;
      const d = new Int32Array(layout, i, count * 5);
      i += count * 20;
      const poses = Array.from({ length: count }, (_, n) => ({
        x: d[n] / 100,
        y: d[n + count] / 100,
        z: d[n + 2 * count] / 1000,
        angle: d[n + 3 * count] / 1000,
        scale: d[n + 4 * count] / 1000,
      }));
      const g: SetOfProps = { key, name: names[key], poses };
      const proto = low.find((s) => s.key === key);
      if (proto) g.low = make(g, proto);
      groups.push(g);
    }
    refresh();
  }
  let wanted = new Set<number>();
  const matrix = new T.Matrix4(),
    s = new T.Vector3();
  function insert(m: T.InstancedMesh, p: Instance) {
    matrix.makeRotationY(p.angle);
    matrix.scale(s.setScalar(p.scale));
    matrix.setPosition(p.x, p.z, -p.y);
    m.setMatrixAt(m.count++, matrix);
  }
  function refresh() {
    if (!active || !prior) return;
    const x = prior.x,
      y = prior.y;
    const need: { dist: number; g: SetOfProps }[] = [];
    const dx = Math.sin(bearing),
      dy = Math.cos(bearing);
    for (const g of groups) {
      const { low, full, name } = g;
      if (low) low.count = 0;
      if (full) full.count = 0;
      const fine = /near|mart10|willow_lake/.test(name);
      const cheap = /^(lamp|bench|reeds|shuttle|stop|stone|course_bollard|shelter|fallen)/.test(
        name,
      );
      const limit = (fine ? 35 : low ? 66 : cheap ? 148 : 68) * (mobile ? 0.68 : 1);
      let nearest = Infinity;
      for (const p of g.poses) {
        const x0 = p.x - x,
          y0 = p.y - y,
          range2 = x0 * x0 + y0 * y0;
        const horizon = overview ? radius * 1.12 + 95 : Math.max(mobile ? 290 : 440, radius * 4.6);
        if (range2 > horizon * horizon) continue;
        const distance = Math.sqrt(range2);
        const behind = !overview && distance > 41 && x0 * dx + y0 * dy < -0.23 * distance;
        if (behind && distance > Math.max(91, radius * 1.6)) continue;
        if (!behind && radius < (overview ? 265 : 135) && distance < limit) {
          nearest = Math.min(nearest, distance);
          if (full) {
            insert(full, p);
            continue;
          }
        }
        if (low) insert(low, p);
      }
      if (Number.isFinite(nearest) && !full && !bad.has(g.key)) need.push({ g, dist: nearest });
      for (const m of [low, full])
        if (m) {
          m.visible = !!m.count;
          if (m.visible) {
            m.instanceMatrix.needsUpdate = true;
            m.computeBoundingSphere();
          }
        }
    }
    wanted = new Set(need.map((v) => v.g.key));
    shade();
    for (const { g } of need.sort((a, b) => a.dist - b.dist)) {
      if (pending.size >= 3) break;
      if (pending.has(g.key)) continue;
      pending.add(g.key);
      const required = () => active && wanted.has(g.key);
      modelBytes("item-" + g.key + ".bin", "auto", required)
        .then((data) => {
          const [b] = decode(data);
          g.full = make(g, b);
        })
        .catch((e) => {
          if (e !== superseded) bad.add(g.key);
        })
        .finally(() => {
          pending.delete(g.key);
          if (active) refresh();
        });
    }
  }
  function show(p: XY, width: number, enabled: boolean, yaw: number, force = false) {
    if (!enabled) {
      root.visible = false;
      active = false;
      return;
    }
    if (
      !force &&
      active &&
      prior &&
      near(prior, p) < (width > 400 ? 35 : 9) &&
      Math.abs(yaw - bearing) < 0.49 &&
      Math.abs(radius - width) < Math.max(6, width * 0.1)
    )
      return;
    active = true;
    root.visible = true;
    prior = { ...p };
    radius = width;
    bearing = yaw;
    if (!init) {
      layoutState = "loading";
      init = begin()
        .then(() => {
          layoutState = "ready";
        })
        .catch(() => {
          layoutState = "failed";
          init = undefined;
          problem("树木和街道设施下载中断");
        });
    } else refresh();
  }
  return {
    show,
    clearFailures: () => bad.clear(),
    get enabled() {
      return active;
    },
    status: () => {
      // The layout must finish before individual prop requests can start.
      // Count the initial jobs too, even when there are no detailed props at
      // the current zoom. Whitebox mode needs neither props nor the light map.
      const lighting = !view.u.white.value;
      const unavailable: (string | number)[] = active ? [...bad] : [];
      let waiting = active ? pending.size : 0;
      if (active && layoutState === "loading") waiting++;
      if (active && layoutState === "failed") unavailable.push("planting");
      if (lighting && view.lightState === "loading") waiting++;
      if (lighting && view.lightState === "failed") unavailable.push("light");
      return {
        instances: active
          ? groups.reduce((a, g) => a + (g.full?.count ?? 0) + (g.low?.count ?? 0), 0)
          : 0,
        pending: waiting,
        unavailable,
      };
    },
  };
}
