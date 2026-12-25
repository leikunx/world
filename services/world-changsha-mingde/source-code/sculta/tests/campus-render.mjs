// Only served on the review server. A reference run never imports the game.
// The two inputs share the world frame, camera and material-independent light rig.
import * as T from "three";

const colour = new T.Color();
const frame = new T.Matrix4().makeRotationY(0.122);
const arrayOf = (a) => a.toArray().map((v) => +v.toFixed(7));

function original(bytes, solids, shapes, supplemental) {
  // Sculta's standalone scene uses normalized glTF primitives and TRS nodes.
  const header = new DataView(bytes);
  const len = header.getUint32(12, true);
  const base = len + 28;
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, len)));
  if (header.getUint32(0, true) !== 0x46546c67 || gltf.asset.version !== "2.0") {
    throw Error("Invalid Sculta scene");
  }
  function attr(i) {
    const a = gltf.accessors[i],
      v = gltf.bufferViews[a.bufferView];
    const typed = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
    const offset = base + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const n = a.type === "VEC3" ? 3 : 1;
    if (!typed || a.sparse || v.byteStride || v.buffer !== 0) throw Error("Unsupported glTF");
    return new T.BufferAttribute(new typed(bytes, offset, a.count * n), n);
  }
  for (const node of gltf.nodes) {
    if (node.mesh == null) {
      if (node.matrix || node.translation || node.rotation || node.scale)
        throw Error("Unbaked layer");
      continue;
    }
    const [zone, shape, finish, color] = node.name.split("_");
    if (!/^[a-f0-9]{6}$/.test(color) || node.matrix) throw Error("Invalid instance " + node.name);
    if (!shapes.has(shape)) {
      const prim = gltf.meshes[node.mesh].primitives[0];
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", attr(prim.attributes.POSITION));
      geo.setAttribute("normal", attr(prim.attributes.NORMAL));
      geo.setIndex(attr(prim.indices));
      shapes.set(shape, geo);
    }
    const matrix = new T.Matrix4()
      .compose(
        new T.Vector3(...(node.translation ?? [0, 0, 0])),
        new T.Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
        new T.Vector3(...(node.scale ?? [1, 1, 1])),
      )
      .premultiply(frame);
    const [x, y, z] = matrix.elements.slice(12, 15);
    // Only the original CAD is superseded by the separately authored survey.
    // No filtering of the candidate or its comparison mask is performed here.
    if (
      !supplemental &&
      zone === "courts" &&
      ((shape === "panel" &&
        color === "000000" &&
        Math.abs(x - 117) < 0.02 &&
        Math.abs(z + 34) < 0.02 &&
        y > 0.146 &&
        y < 0.151) ||
        (x > 71 && x < 104.5 && z > -107 && z < -104.5 && y > 0.01 && y < 3.2) ||
        (x > 97.17 && x < 100.11 && z > -37 && z < -31 && y > 0.46))
    )
      continue;
    solids.push({ zone, shape, finish, color, matrix });
  }
}

async function reference(shapes) {
  const parts = [];
  for (const name of ["detailed", "interiors", "fixtures", "supplement"]) {
    const response = await fetch("/review/" + name + ".glb");
    if (!response.ok) throw Error(response.status + " " + name);
    original(await response.arrayBuffer(), parts, shapes, name === "supplement");
  }
  return parts;
}

async function candidate(shapes) {
  const [{ detailedCampus, hallFittings }, { Library }] = await Promise.all([
    import("../detailed.ts"),
    import("../../frontend-web-ux/src/kit.ts"),
  ]);
  const lib = new Library();
  await Promise.all(["base", "north", "west"].map((id) => lib.load(id)));
  for (const [k, v] of lib.geometry) shapes.set(k, v);
  const [{ scultaSolids }, { default: white }] = await Promise.all([
    import("../../frontend-web-ux/src/sculta-solids.ts"),
    import("../../frontend-web-ux/src/assets/mingde.glb?url"),
  ]);
  const response = await fetch(white);
  if (!response.ok) throw Error("Missing canopy model");
  const crown = scultaSolids(await response.arrayBuffer()).get("crown");
  crown.center();
  const bounds = crown.boundingBox.getSize(new T.Vector3());
  shapes.set("crown", crown.scale(1 / bounds.x, 1 / bounds.y, 1 / bounds.z));
  // The shipping game builds these same high-detail assemblies on demand.
  // Export the actual sources, including interior props, in the same CAD frame.
  const { siteFixtures } = await import("./site-fixtures.mjs");
  return [...detailedCampus(), ...hallFittings(), ...siteFixtures(lib)].map((v) => ({
    ...v,
    matrix: new T.Matrix4().fromArray(v.matrix).premultiply(frame),
  }));
}

function select(parts, selection) {
  if (!selection) return parts;
  return parts.filter(({ zone, matrix }) =>
    selection.some((rule) => {
      if (!rule.集合.includes(zone)) return false;
      const [x, y, z] = matrix.elements.slice(12, 15);
      const [left, right, back, front] = rule.范围XZ ?? [-Infinity, Infinity, -Infinity, Infinity];
      const [lo, hi] = rule.标高Y ?? [-Infinity, Infinity];
      // The input GLB stores 32-bit centres; round both inputs on a 0.1 mm grid.
      const near = (v, a, b) => v >= a - 0.00005 && v <= b + 0.00005;
      return (
        near(x, left, right) &&
        near(z, back, front) &&
        near(y, lo, hi) &&
        matrix.getMaxScaleOnAxis() <= (rule.最大边长米 ?? Infinity) + 0.00005
      );
    }),
  );
}

function assemble(parts, shapes) {
  const groups = new Map();
  for (const part of parts) {
    if (!groups.has(part.shape)) groups.set(part.shape, []);
    groups.get(part.shape).push(part);
  }
  const group = new T.Group();
  const mat = new T.MeshLambertMaterial({ side: T.FrontSide });
  for (const [shape, instances] of groups) {
    const geo = shapes.get(shape);
    if (!geo) throw Error("Missing " + shape);
    const mesh = new T.InstancedMesh(geo, mat, instances.length);
    for (const [i, part] of instances.entries()) {
      mesh.setMatrixAt(i, part.matrix);
      mesh.setColorAt(i, colour.set("#" + part.color));
    }
    mesh.name = shape;
    group.add(mesh);
  }
  return {
    group,
    dispose: () => {
      group.children.forEach((m) => m.dispose());
      mat.dispose();
    },
  };
}

function view(spec) {
  const [w, h] = spec.分辨率;
  const half = (spec.正交高度 ?? 0) / 2;
  const [near, far] = spec.裁面;
  const cam =
    spec.投影 === "正交"
      ? new T.OrthographicCamera((-half * w) / h, (half * w) / h, half, -half, near, far)
      : new T.PerspectiveCamera(spec.垂直视野度, w / h, near, far);
  cam.position.fromArray(spec.位置);
  cam.up.fromArray(spec.上方向);
  cam.lookAt(...spec.目标);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  return cam;
}

async function capture() {
  const request = await fetch("/review/requests");
  const { input, places } = await request.json();
  if (input === "walk") {
    const { textured } = await import("./walk-render.mjs");
    return textured(places, view, arrayOf);
  }
  const shapes = new Map();
  const solids = await (input === "cad" ? reference : candidate)(shapes);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0, 0);
  renderer.setPixelRatio(1);
  const scene = new T.Scene();
  const sun = new T.DirectionalLight(0xfff5dc, 1.85);
  sun.position.set(4.4, 7.6, 3.8);
  const sky = new T.HemisphereLight(0xf3f8ff, 0xe2d6c0, 2.11);
  scene.add(sun, sky);
  const poster = document.getElementById("progress");
  document.body.appendChild(renderer.domElement);
  let campus;
  let writes = [];
  let n = 0;
  async function upload(url, image, meta) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "image/png", "X-Camera": JSON.stringify(meta) },
      body: image,
    });
    if (!response.ok) throw Error(await response.text());
  }
  for (const p of places) {
    const subset = select(solids, p.取景);
    const local = assemble(subset, shapes);
    for (const v of p.机位) {
      poster.textContent = p.编号 + " " + p.名称 + " / " + v.id;
      const camera = view(v);
      const full = v.范围 === "环境";
      if (full && !campus) campus = assemble(solids, shapes);
      const target = full ? campus : local;
      scene.add(target.group);
      const [w, h] = v.分辨率;
      if (w !== renderer.domElement.width || h !== renderer.domElement.height)
        renderer.setSize(w, h, false);
      renderer.render(scene, camera);
      if (renderer.getContext().isContextLost()) throw Error("Lost WebGL context");
      const meta = {
        camera: arrayOf(camera.matrixWorld),
        projection: arrayOf(camera.projectionMatrix),
        up: arrayOf(camera.up),
        objects: full ? solids.length : subset.length,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        viewport: [w, h],
        revision: T.REVISION,
      };
      const blob = await new Promise((resolve) => renderer.domElement.toBlob(resolve, "image/png"));
      if (!blob?.size) throw Error("No canvas");
      writes.push(upload("/review/frame/" + p.编号 + "-" + v.id, blob, meta));
      if (writes.length >= 3) {
        await Promise.all(writes);
        writes = [];
      }
      scene.remove(target.group);
      n++;
    }
    local.dispose();
  }
  await Promise.all(writes);
  campus?.dispose();
  renderer.dispose();
  poster.textContent = "已完成 " + n + " 个机位";
  return { n, solids: solids.length };
}

capture()
  .then(async (summary) => {
    const done = await fetch("/review/complete", { method: "POST", body: JSON.stringify(summary) });
    if (!done.ok) throw Error(await done.text());
    if ((await done.text()) === "rejected") document.body.dataset.failed = "true";
    else document.body.dataset.done = "true";
  })
  .catch(async (e) => {
    document.body.dataset.failed = "true";
    document.getElementById("progress").textContent = String(e);
    console.error(e);
    await fetch("/review/failed", { method: "POST", body: String(e.stack ?? e) });
  });
