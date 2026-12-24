import * as T from "three";
import { available, modelBytes, prioritize, warm, superseded } from "./resources";
import { geometry, districtMeshes } from "./geometry";
import { uniform, material, foliage, loadShade, loadMaterials } from "./surfaces";
import { loadFloor, loadNavigation } from "./elevation";
import { arrivalModels, districts, proximity, walkTile } from "./regions";
import type { Point } from "./places";

// Tile vertices are in world coordinates. A sphere alone extends far
// beyond these wide, shallow districts. Test the whole tile first.
function cullTile(mesh: T.Mesh, narrow?: (frustum: Pick<T.Frustum, "intersectsBox">) => boolean) {
  const { boundingBox, boundingSphere } = mesh.geometry;
  if (boundingBox && boundingSphere)
    mesh.intersectsFrustum = (frustum) =>
      frustum.intersectsSphere(boundingSphere) &&
      frustum.intersectsBox(boundingBox) &&
      (!narrow || narrow(frustum));
}

// Keep one indexed draw per detail tile. Omit consecutive off-screen
// triangles at either end without reordering overlapping surfaces.
function detailRange(geometry: T.BufferGeometry) {
  const indices = geometry.index!.array;
  const positions = geometry.attributes.position.array;
  // Most visible tiles need only the first and last bounds. Inspect a
  // block the first time it reaches an edge of the view and reuse it.
  const step = 3 * 1024;
  const boxes: T.Box3[] = new Array(Math.ceil(indices.length / step));
  function bounds(k: number) {
    if (boxes[k]) return boxes[k];
    let minX = Infinity,
      minY = Infinity,
      minZ = Infinity;
    let maxX = -Infinity,
      maxY = -Infinity,
      maxZ = -Infinity;
    const end = Math.min(indices.length, (k + 1) * step);
    for (let i = k * step; i < end; i++) {
      const j = indices[i] * 3,
        x = positions[j],
        y = positions[j + 1],
        z = positions[j + 2];
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      maxZ = Math.max(maxZ, z);
    }
    const box = new T.Box3();
    box.min.set(minX, minY, minZ);
    box.max.set(maxX, maxY, maxZ);
    // Leave five centimetres to cover rounding in the GPU projection.
    return (boxes[k] = box.expandByScalar(0.05));
  }
  return (frustum: Pick<T.Frustum, "intersectsBox">) => {
    let first = 0,
      last = boxes.length - 1;
    while (first <= last && !frustum.intersectsBox(bounds(first))) first++;
    if (first > last) return false;
    while (last > first && !frustum.intersectsBox(bounds(last))) last--;
    geometry.setDrawRange(first * step, Math.min(indices.length, (last + 1) * step) - first * step);
    return true;
  };
}

const plants = (bytes: ArrayBuffer, mat: T.Material) => {
  const g = new T.InstancedBufferGeometry();
  const vertices: number[] = [],
    uv: number[] = [],
    tri: number[] = [];
  // Three intersecting vertical planes retain volume at eye level. One
  // crown plane keeps the source footprint visible in the overhead map.
  for (const angle of [0, Math.PI / 3, (Math.PI * 2) / 3, 6]) {
    const j = vertices.length / 3;
    vertices.push(-1.25, -0.06, angle, 1.25, -0.06, angle, 1.25, 1.027, angle, -1.25, 1.027, angle);
    uv.push(0.005, 0.005, 0.995, 0.005, 0.995, 0.995, 0.005, 0.995);
    tri.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(tri);
  const view = new DataView(bytes),
    count = bytes.byteLength / 14;
  if (!Number.isInteger(count)) throw Error("Malformed planting file");
  const tree = new Float32Array(count * 4),
    shape = new Float32Array(count * 4),
    rgb = new Uint8Array(count * 3);
  const bounds = new T.Box3(),
    point = new T.Vector3();
  const groups: T.Box3[] = [];
  const stride = 32;
  for (let i = 0; i < count; i++) {
    const j = i * 14,
      o = i * 4;
    tree[o] = view.getInt16(j, true) / 32;
    tree[o + 1] = view.getInt16(j + 4, true) / 64;
    tree[o + 2] = view.getInt16(j + 2, true) / 32;
    tree[o + 3] = view.getUint8(j + 6) / 12;
    shape[o] = view.getUint8(j + 8) / 40.74;
    shape[o + 1] = view.getUint8(j + 7) / 9;
    shape[o + 2] = view.getUint8(j + 9);
    for (let k = 0; k < 3; k++) rgb[3 * i + k] = view.getUint8(j + 10 + k);
    // The shader expands each anchor into three upright planes and a
    // slightly tilted crown. Bound the actual quads, including their skirts.
    const x = tree[o],
      y = tree[o + 1],
      z = tree[o + 2],
      r = 1.26 * tree[o + 3],
      h = shape[o + 1];
    if (!(i % stride)) groups.push(new T.Box3());
    const group = groups[groups.length - 1];
    group.expandByPoint(point.set(x - r, y - 0.061 * h, z - r));
    group.expandByPoint(point.set(x + r, y + 1.03 * h, z + r));
  }
  for (const box of groups) bounds.union(box);
  g.setAttribute("tree", new T.InstancedBufferAttribute(tree, 4));
  g.setAttribute("shape", new T.InstancedBufferAttribute(shape, 4));
  g.setAttribute("hue", new T.InstancedBufferAttribute(rgb, 3, true));
  g.instanceCount = count;
  g.boundingBox = bounds;
  g.boundingSphere = bounds.getBoundingSphere(new T.Sphere());
  const mesh = new T.Mesh(g, mat);
  mesh.raycast = () => {};
  mesh.userData.visualProxy = true;
  // Instanced draws start at zero. Trim only off-screen groups at the end.
  cullTile(mesh, (frustum) => {
    let n = groups.length;
    while (n && !frustum.intersectsBox(groups[n - 1])) n--;
    if (!n) return false;
    g.instanceCount = Math.min(count, n * stride);
    return true;
  });
  mesh.onAfterRender = () => {
    g.instanceCount = count;
  };
  return mesh;
};
const tiles = Array.from({ length: 64 }, (_, i) => ({
  key: "" + (i >> 3) + (i % 8),
  x: ((i >> 3) - 3.5) * 192,
  z: ((i % 8) - 3.5) * 192,
}));
type Mode = "game" | "whitebox" | "sandbox";
export function stream(model: T.Group, wake: () => void, compact: boolean) {
  const terrain = material();
  const loaded = new Map<string, T.Mesh>();
  const coarse = new Map<string, T.Mesh>();
  let overviewJob: Promise<void> | undefined;
  const pending = new Map<string, Promise<void>>();
  const faults = new Map<string, number>();
  let canopy: ReturnType<typeof foliage> | undefined;
  let trees = false;
  let textures = false;
  let wanted = new Set<string>(),
    nextWarm = "",
    ready = false;
  function attach(name: string, mesh: T.Mesh) {
    mesh.name = name;
    mesh.matrixAutoUpdate = false;
    if (!mesh.userData.visualProxy) {
      const range =
        name.startsWith("detail-") && mesh.geometry.index!.count > 3 * 4096
          ? detailRange(mesh.geometry)
          : undefined;
      cullTile(mesh, range);
      if (range) mesh.onAfterRender = () => mesh.geometry.setDrawRange(0, Infinity);
    }
    model.add(mesh);
    return mesh;
  }
  // Match each district with exactly one surface. Keep a nearby surface
  // until its overview is ready, even if a view change overtook the load.
  function show(name: string, mesh: T.Mesh) {
    const base = coarse.get(name);
    mesh.visible = wanted.has(name) || (!base && name.startsWith("ground-"));
    if (base) base.visible = !mesh.visible;
  }

  function trimDetails() {
    const keys = [...loaded.keys()].filter((key) => key.startsWith("detail-"));
    let extra = keys.length - (compact ? 7 : 14);
    for (const key of keys) {
      if (extra <= 0) break;
      if (wanted.has(key)) continue;
      const mesh = loaded.get(key)!;
      model.remove(mesh);
      mesh.geometry.dispose();
      loaded.delete(key);
      extra--;
    }
  }
  function overview(priority: "high" | "auto" = "high") {
    if (priority === "high" && overviewJob) prioritize("campus.bin");
    return (overviewJob ??= loadOverview(priority).catch((error) => {
      overviewJob = undefined;
      throw error;
    }));
  }
  async function loadOverview(priority: "high" | "auto") {
    const data = await modelBytes("campus.bin", priority);
    districtMeshes(data).forEach((g, i) => {
      const mesh = attach("base-" + i, new T.Mesh(g, terrain));
      if (i < 16) {
        const key = "ground-" + districts[i].key + ".bin";
        coarse.set(key, mesh);
        const fine = loaded.get(key);
        if (fine) show(key, fine);
      }
    });
    if (ready) wake();
  }
  async function add(name: string, priority: "high" | "auto" = "high") {
    if (!available(name) || loaded.has(name)) return;
    // An earlier view may already have queued a tile required for this
    // landing. Promote both the request and the pending decoder.
    if (priority === "high") wanted.add(name);
    if (pending.has(name)) {
      if (priority === "high") prioritize(name);
      return pending.get(name);
    }
    const f = name.startsWith("flora-");
    const job = Promise.all([
      modelBytes(name, priority, priority === "auto" ? () => wanted.has(name) : undefined),
      f
        ? (canopy ??= foliage(() => trees).catch((e) => {
            canopy = undefined;
            throw e;
          }))
        : null,
    ])
      .then(([bytes, leaves]) => {
        // Keep the downloaded parts in the request cache. Do not allocate a
        // new mesh for a detail the user left while its data was in flight.
        if (name.startsWith("detail-") && !wanted.has(name)) return;
        const mesh = attach(
          name,
          leaves ? plants(bytes, leaves) : new T.Mesh(geometry(bytes), terrain),
        );
        loaded.set(name, mesh);
        show(name, mesh);
        if (name.startsWith("detail-")) trimDetails();
        if (ready && mesh.visible) wake();
      })
      .finally(() => pending.delete(name));
    pending.set(name, job);
    return job;
  }
  let last = "",
    lastMode: Mode = "whitebox",
    epoch = 0;
  const request = (name: string) => {
    if (
      loaded.has(name) ||
      pending.has(name) ||
      !available(name) ||
      (faults.get(name) ?? 0) > Date.now()
    )
      return;
    add(name, "auto").catch((e) => {
      if (e === superseded) return;
      faults.set(name, Date.now() + 10000);
      console.warn("Detail unavailable", name, e);
    });
  };
  function choose(mode: Mode, focal: Point, surface: boolean, detail: boolean, forest: boolean) {
    // Queued texture parts must consult the current view, including after
    // the player switches modes while the connection is down.
    trees = forest && mode !== "whitebox";
    textures = detail && mode !== "whitebox";
    const next = new Set<string>(["silhouette.bin"]);
    const sorted = districts
      .map((d) => ({ d, delta: proximity(focal, d, 192) }))
      .sort((a, b) => a.delta - b.delta);
    for (const { d, delta } of sorted) {
      if (surface && delta > 410) continue;
      if ((surface || detail) && delta < 200) next.add("ground-" + d.key + ".bin");
      next.add("block-" + d.key + ".bin");
      if (trees && (!surface || delta < 300)) next.add("flora-" + d.key + ".bin");
    }
    warm();
    nextWarm = "";
    if (detail) {
      const close = tiles
        .map((d) => ({ d, delta: proximity(focal, d, 96) }))
        .sort((a, b) => a.delta - b.delta);
      for (const { d, delta } of close) {
        const name = "detail-" + d.key + ".bin";
        if (delta < (compact ? 88 : 134)) next.add(name);
        else if (!nextWarm && available(name)) nextWarm = name;
      }
    }
    wanted = next;
    // Refresh recency when returning to a loaded place.
    for (const key of wanted) {
      const hit = loaded.get(key);
      if (hit && key.startsWith("detail-")) {
        loaded.delete(key);
        loaded.set(key, hit);
      }
    }
    for (const [key, mesh] of loaded) show(key, mesh);
    trimDetails();
  }
  let streaming = false;
  function requestTexture(load: (needed: () => boolean) => Promise<void>, needed: () => boolean) {
    if (!needed()) return;
    void load(needed)
      .then(() => {
        if (needed()) wake();
      })
      .catch((error) => {
        if (error !== superseded) console.warn(error);
      });
  }
  function extend() {
    if (!streaming) return;
    const token = epoch;
    for (const name of wanted) if (name.startsWith("detail-")) request(name);
    if (!uniform.baked.value) requestTexture(loadShade, () => lastMode !== "whitebox");
    if (!uniform.detail.value) requestTexture(loadMaterials, () => textures);
    for (const name of wanted) request(name);
    const neighbor = nextWarm;
    if (neighbor)
      Promise.allSettled(pending.values()).then(() => {
        if (token === epoch && neighbor === nextWarm) warm(neighbor);
      });
  }
  async function prepare(mode: Mode, p: Point, walking: boolean) {
    const token = ++epoch;
    ready = streaming = false;
    last = "";
    lastMode = mode;
    choose(mode, p, walking, walking, true);
    const jobs = [add("silhouette.bin")];
    // A ground-level start uses the precise districts below the camera.
    // Only the aerial camera needs distant hills before the first input.
    if (!walking) jobs.push(overview());
    if (mode === "game") {
      const id = walkTile(p.x, p.z);
      jobs.push(loadFloor(id), loadNavigation(id));
      for (const name of arrivalModels(p)) jobs.push(add(name));
    }
    await Promise.all(jobs);
    if (token !== epoch) return;
    ready = true;
  }
  function start() {
    const token = epoch;
    // The route, pose and layers are known after the initial draw. Do not
    // start foliage, close-ups or neighboring surfaces on the critical path.
    requestAnimationFrame(() => {
      if (token !== epoch) return;
      if (!overviewJob) void overview("auto").catch(console.warn);
      streaming = true;
      last = "";
      wake();
    });
  }
  const focus = new T.Vector3();
  function update(
    mode: Mode,
    camera: T.PerspectiveCamera,
    target: T.Vector3 | undefined,
    forest: boolean,
    touring: boolean,
  ) {
    if (!ready || lastMode !== mode) return;
    const p = camera.position;
    const near = mode === "game" || touring,
      street = near && p.y < 80;
    const zoom = !near && target && p.distanceTo(target) < 360;
    const point = near ? p : (target ?? p);
    uniform.street.value = near ? 1 - T.MathUtils.smoothstep(p.y, 48, 146) : 0;
    const state = [
      mode,
      Math.round(point.x / 24),
      Math.round(point.z / 24),
      street,
      zoom,
      forest,
      touring,
    ].join(",");
    if (state === last) return;
    last = state;
    focus.copy(point);
    choose(mode, focus, street, street || !!zoom, forest);
    if (mode === "game" && streaming) {
      for (let i = 0; i < 16; i++) {
        const x = ((i >> 2) - 1.5) * 384,
          z = ((i % 4) - 1.5) * 336;
        const lead = street ? 53 : 105;
        if (Math.abs(x - p.x) < 192 + lead && Math.abs(z - p.z) < 168 + lead) {
          void loadNavigation(i).catch(console.warn);
          void loadFloor(i).catch(console.warn);
        }
      }
    }
    extend();
  }
  return { prepare, update, start };
}
