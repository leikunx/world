// Neutral authoring pass only. Cameras and part selections come from the locked
// dataset. The reference images are opened in Node after rendering.
import { createServer } from "vite";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { mkdir, mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { parseArgs } from "node:util";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const { values } = parseArgs({
  options: { service: { type: "string" }, sites: { type: "string" }, out: { type: "string" } },
});
const own = fileURLToPath(new URL("../../../../", import.meta.url));
const svc = resolve(values.service || own),
  root = join(svc, "source-code/frontend-web-ux");
const dataset = join(own, "test/dataset");
const json = async (file) => JSON.parse(await readFile(join(dataset, file), "utf8"));
const base = await mkdtemp(join(tmpdir(), "zz-studio-"));
const out = values.out ? resolve(values.out) : await mkdtemp(join(tmpdir(), "zz-masks-"));
const selected = values.sites?.split(",");
const sites = (await json("索引.json")).地点.filter((p) => !selected || selected.includes(p.编号));
assert(sites.length && !out.startsWith(dataset));
sharp.concurrency(1);
async function compare(test, ref) {
  const rgb = async (bytes) => sharp(bytes).removeAlpha().raw().toBuffer();
  const [a, b] = await Promise.all([rgb(test), rgb(ref)]);
  assert.equal(a.length, b.length);
  assert.equal(a.length, 1280 * 720 * 3);
  const diff = Buffer.alloc(1280 * 720);
  let union = 0,
    intersection = 0;
  // The neutral backdrop is 0xeaf0f3. Allow compression noise on both sides.
  const foreground = (v, k) =>
    Math.max(Math.abs(v[k] - 234), Math.abs(v[k + 1] - 240), Math.abs(v[k + 2] - 243)) > 18;
  for (let i = 0; i < a.length; i += 3) {
    const render = foreground(a, i),
      reference = foreground(b, i);
    if (render || reference) union++;
    if (render && reference) intersection++;
    if (render !== reference) diff[i / 3] = render ? 255 : 128;
  }
  assert(union > 0);
  return { iou: intersection / union, union, intersection, diff };
}
const log = [];
await mkdir(out, { recursive: true });
const s = await createServer({
  root,
  optimizeDeps: { include: ["three", "meshoptimizer/decoder"] },
  appType: "mpa",
  logLevel: "error",
  envFile: false,
  configFile: false,
  cacheDir: join(base, "vite-model"),
  plugins: [
    {
      name: "isolated-source-view",
      configureServer(s) {
        s.middlewares.use("/model.html", (_q, res) => {
          res.setHeader("Content-Type", "text/html");
          res.end(
            '<!doctype html><title>Frozen C model</title><link rel="icon" href="data:,"><script type="module" src="/src/model-export.ts"></script>',
          );
        });
      },
      resolveId(id) {
        if (id === "/src/model-export.ts") return join(root, "src/model-export.ts");
      },
      load(id) {
        if (id.endsWith("/src/model-export.ts")) return 'import * as T from "three"; window.T=T;';
      },
    },
  ],
  server: {
    host: "127.0.0.1",
    port: 0,
    hmr: false,
    fs: { allow: [svc, join(base, "vite-model")] },
  },
});
let browser;
try {
  await s.listen();
  const uri = s.resolvedUrls.local[0];
  console.log("studio", uri, "pid", process.pid);
  browser = await chromium.launch({
    channel: "chrome",
    timeout: 95000,
    args: ["--disable-background-timer-throttling"],
  });
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  p.on("pageerror", (e) => console.error(e));
  p.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") console.error(m.text().slice(0, 140));
  });
  await p.route("**/*", (r) => (r.request().url().startsWith(uri) ? r.continue() : r.abort()));
  await p.goto(uri + "model.html", { timeout: 65000 });
  await p.waitForFunction(() => !!window.T, null, { timeout: 35000 });
  await p.evaluate(async () => {
    const { T } = window;
    const [
      { readKit },
      { architecture },
      { promenades },
      { monument },
      { recreation },
      { wings },
      { sites },
      { sources },
      { resources },
      { expandLandmark },
      { Land, decode },
    ] = await Promise.all(
      [
        "/src/kit.ts",
        "/src/architecture.ts",
        "/src/promenades.ts",
        "/src/monument.ts",
        "/src/recreation.ts",
        "/src/survey.ts",
        "/src/landmark-sites.ts",
        "/src/landmark-assets.ts",
        "/src/resources.ts",
        "/src/landmark-format.ts",
        "/src/land.ts",
      ].map((s) => import(s)),
    );
    const kit = await readKit();
    const mat = new T.MeshLambertMaterial();
    // Archived builds return the sports group directly. Newer ones
    // return it with a per-frame updater for the walk.
    const sports = recreation(kit, mat);
    const groups = [
      architecture().build(kit, mat).root,
      promenades().build(kit, mat).root,
      sports.isObject3D ? sports : sports.root,
    ];
    const render = new T.WebGLRenderer({
      alpha: false,
      antialias: true,
      preserveDrawingBuffer: true,
    });
    render.setSize(1280, 720, false);
    render.setPixelRatio(1);
    render.setClearColor(0xeaf0f3, 1);
    const scene = new T.Scene(),
      sun = new T.DirectionalLight(0xfff4e3, 2.14);
    sun.position.set(150, 220, 90);
    const fill = new T.DirectionalLight(0xd7e8ff, 0.74);
    fill.position.set(-60, 60, -100);
    scene.add(sun, fill, new T.HemisphereLight(0xfffbf4, 0xd6dcde, 1.72));
    const land = new Land(decode(await (await fetch("/src/assets/land.bin")).arrayBuffer()));
    const solids = [];
    for (const [group, root] of groups.entries())
      root.traverse((m) => {
        if (m.isInstancedMesh && m.geometry.getAttribute("surfaceInfo")) solids.push({ m, group });
      });
    function ground(subject) {
      const [x, z, w, d] = subject.box;
      const width = w * 1.14,
        depth = d * 1.14;
      const rate = Math.min(2, 2304 / Math.max(width, depth));
      const cols = Math.ceil(width * rate),
        rows = Math.ceil(depth * rate);
      const palette = [
        0xc8d6d3, 0x93af76, 0xe0dacb, 0x777f84, 0x68a5b4, 0xb65b46, 0x64ab57, 0xcac6b1, 0xb9886b,
        0x82ae76, 0x55bde6, 0xcaac7a, 0x719669, 0xaea99b,
      ];
      const bytes = new Uint8Array(cols * rows * 4);
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const a = x + width * ((i + 0.5) / cols - 0.5),
            b = z + depth * (0.5 - (j + 0.5) / rows);
          const code = land.at(a, b);
          const rgb = palette[code] ?? palette[0];
          const t = (i + cols * j) * 4;
          bytes[t] = rgb >> 16;
          bytes[t + 1] = (rgb >> 8) & 255;
          bytes[t + 2] = rgb & 255;
          bytes[t + 3] = 255;
        }
      const tex = new T.DataTexture(bytes, cols, rows);
      tex.colorSpace = T.SRGBColorSpace;
      tex.magFilter = T.LinearFilter;
      tex.minFilter = T.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      const geom = new T.PlaneGeometry(width, depth, Math.ceil(width / 3), Math.ceil(depth / 3));
      const pts = geom.getAttribute("position");
      if (subject.context)
        for (let i = 0; i < pts.count; i++)
          pts.setZ(i, land.ground(x + pts.getX(i), z - pts.getY(i)));
      const floor = new T.Mesh(geom, new T.MeshBasicMaterial({ map: tex }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(x, -0.14, z);
      return floor;
    }
    const a = new T.Matrix4(),
      p = new T.Vector3(),
      col = new T.Color();
    let prev;
    window.plan = async (subject) => {
      if (prev) {
        scene.remove(prev);
        prev.traverse((m) => {
          if (m.isInstancedMesh) m.dispose();
          if (m.userData.private) {
            m.geometry.dispose();
            m.material.map?.dispose();
            m.material.dispose();
          }
        });
      }
      const temp = new T.Group();
      prev = temp;
      const [x, z, w, d] = subject.box;
      const under = Number(subject.id);
      const isBridge = subject.kind === "桥梁";
      const isArea =
        subject.context ||
        (["水景", "广场", "湖泊", "花园", "球场", "运动场", "游泳场"].includes(subject.kind) &&
          under !== 33);
      const owners = new Set(subject.ids.map((k) => wings.findIndex((q) => q.id === k) + 1));
      const fine =
        !subject.context && sites.find((site) => site.owners.every((o) => owners.has(o)));
      const extras = new Set(fine?.owners ?? []);
      if (fine) {
        const data = await expandLandmark(await resources.read(sources[fine.id]));
        const { positions, colors, index, x, y, z, step } = data;
        const xyz = new Float32Array((positions.length / 4) * 3),
          tint = new Float32Array(xyz.length);
        for (let j = 0; j < positions.length / 4; j++)
          for (let k = 0; k < 3; k++) {
            xyz[3 * j + k] = positions[j * 4 + k] * step + [x, y, z][k];
            tint[j * 3 + k] = (colors[j * 4 + k] / 255) ** 2;
          }
        const geo = new T.BufferGeometry();
        geo.setAttribute("position", new T.BufferAttribute(xyz, 3));
        geo.setAttribute("color", new T.BufferAttribute(tint, 3));
        geo.setIndex(new T.BufferAttribute(index, 1));
        geo.computeVertexNormals();
        const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
        mesh.userData.private = true;
        temp.add(mesh);
      }
      const cs = Math.cos(subject.yaw),
        sn = Math.sin(subject.yaw);
      for (const { m, group } of solids) {
        if (owners.size && !isArea && group !== 0) continue;
        let keep = [];
        const attr = m.geometry.getAttribute("surfaceInfo");
        for (let i = 0; i < m.count; i++) {
          const id = attr.getX(i) >> 4;
          if (extras.has(id)) continue;
          if (group === 0 && owners.has(id)) {
            keep.push(i);
            continue;
          }
          if (owners.size && !isArea) continue;
          m.getMatrixAt(i, a);
          p.setFromMatrixPosition(a);
          const dx = p.x - x,
            dz = p.z - z;
          if (isBridge) {
            if (
              group === 1 &&
              Math.abs(dx * cs - dz * sn) < w / 2 + 0.4 &&
              Math.abs(dx * sn + dz * cs) < d / 2 + 0.1
            )
              keep.push(i);
            continue;
          }
          if (Math.abs(dx) > w / 2 || Math.abs(dz) > d / 2) continue;
          if (under === 106 && group === 0 && p.y > 1.1 && Math.abs(p.x + 1.6) > 3) continue;
          if (under === 11) {
            if (group === 0 && p.y < 4.1 && id === 1) keep.push(i);
            continue;
          }
          if (
            under === 107 &&
            group === 0 &&
            id === wings.findIndex((w) => w.id === "music") + 1 &&
            p.z > -536
          )
            continue;
          if (under === 4) {
            if (group === 0 && id > wings.length) keep.push(i);
            continue;
          }
          if (under === 1 || subject.kind === "连廊") {
            if (group === 0 && id > wings.length) keep.push(i);
            continue;
          }
          if (
            isArea &&
            (![2, 5, 13, 26, 29, 30, 31, 32, 45].includes(under) ||
              group !== 0 ||
              id > wings.length)
          )
            keep.push(i);
        }
        if (!keep.length) continue;
        const mesh = new T.InstancedMesh(m.geometry, mat, keep.length);
        for (let j = 0; j < keep.length; j++) {
          m.getMatrixAt(keep[j], a);
          mesh.setMatrixAt(j, a);
          m.getColorAt(keep[j], col);
          mesh.setColorAt(j, col);
        }
        mesh.computeBoundingBox();
        temp.add(mesh);
      }
      if (under === 4 || under === 5) temp.add(monument());
      if (isArea) {
        const floor = ground(subject);
        floor.userData.private = true;
        temp.add(floor);
        if (under === 2 || under === 5 || under === 106) {
          const sheet = new T.Mesh(
            new T.PlaneGeometry(32.5, 46.4),
            new T.MeshBasicMaterial({ color: 0x74b3c4 }),
          );
          sheet.position.set(-1.95, 0.28, 87.3);
          sheet.rotation.x = -Math.PI / 2;
          sheet.userData.private = true;
          temp.add(sheet);
        }
        if ([26, 28, 29, 30, 31, 32, 45].includes(under) || subject.context)
          groups[2].children.forEach((t) => {
            if (t.isInstancedMesh && !t.geometry.getAttribute("surfaceInfo")) {
              const copy = t.clone();
              const selected = [];
              for (let i = 0; i < t.count; i++) {
                t.getMatrixAt(i, a);
                p.setFromMatrixPosition(a);
                if (Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2)
                  selected.push(a.clone());
              }
              copy.count = selected.length;
              selected.forEach((v, i) => copy.setMatrixAt(i, v));
              if (copy.count) {
                copy.computeBoundingBox();
                temp.add(copy);
              }
            }
          });
      }
      if (!temp.children.length) throw Error("No geometry " + subject.name);
      scene.add(temp);
      temp.updateMatrixWorld(true);
    };
    window.shoot = (pose) => {
      const v = pose.height / 2,
        u = (v * 16) / 9;
      const cam = new T.OrthographicCamera(-u, u, v, -v, pose.near, pose.far);
      cam.position.fromArray(pose.position);
      cam.up.fromArray(pose.up);
      cam.lookAt(new T.Vector3().fromArray(pose.target));
      cam.updateMatrixWorld();
      render.render(scene, cam);
      return [render.info.render.triangles, render.domElement.toDataURL("image/png").split(",")[1]];
    };
  });

  for (const entry of sites) {
    const site = entry.目录;
    const data = await json(site + "/地点.json");
    const subject = {
      id: entry.编号,
      name: data.名称,
      kind: data.类型,
      context: data.依据 === "D",
      box: [data.位置[0], data.位置[2], ...data.范围宽深高],
      yaw: data.取景绕Y弧度,
      ids: data.定位楼翼,
    };
    const cases = await json(site + "/07-测试用例/多视角复核.json");
    const dest = join(out, subject.id);
    await mkdir(dest, { recursive: true });
    await p.evaluate((x) => window.plan(x), subject);
    for (const view of cases.模型) {
      const path = site + "/02-标准视图/" + view.机位 + "/";
      const cam = await json(path + "相机参数.json");
      const [rule] = await json(path + "验收标准.json");
      assert.equal(rule.编号, view.断言);
      const [triangles, png] = await p.evaluate((q) => window.shoot(q), {
        position: cam.位置,
        target: cam.目标,
        up: cam.上方向,
        height: cam.正交高度,
        near: cam.近平面,
        far: cam.远平面,
      });
      const rendered = await sharp(Buffer.from(png, "base64"))
        .webp({ quality: 89, effort: 3 })
        .toBuffer();
      const reference = await readFile(join(dataset, path, "原模型投影.webp"));
      const { iou, intersection, union, diff } = await compare(rendered, reference);
      const filename = subject.id + "/" + view.断言;
      const pass = iou >= 0.98 && triangles > 0;
      await writeFile(join(out, filename + ".webp"), rendered);
      if (!pass)
        await sharp(diff, { raw: { width: 1280, height: 720, channels: 1 } })
          .png()
          .toFile(join(out, filename + "-diff.png"));
      log.push({
        地点: subject.id,
        编号: view.断言,
        状态: pass ? "通过" : "失败",
        观测: "模型轮廓 IoU " + iou.toFixed(6),
        证据: filename + ".webp",
        intersection,
        union,
        triangles,
        hash: createHash("sha256").update(rendered).digest("hex"),
      });
    }
    console.log(subject.id, subject.name);
  }
  await writeFile(join(out, "models.json"), JSON.stringify(log, null, 2));
  console.log(log.filter((t) => t.状态 === "通过").length, log.length);
} finally {
  await browser?.close();
  await s.close();
  await rm(base, { recursive: true, force: true });
}
