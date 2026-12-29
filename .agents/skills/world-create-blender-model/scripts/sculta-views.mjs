// Offline only. Use the copy of Sculta pinned by the owning World service.
import { readFileSync, writeFileSync, existsSync, realpathSync, mkdirSync, rmSync, renameSync } from "node:fs";
import { dirname, relative, resolve, isAbsolute, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

export const sides = { 正面: "front", 背面: "back", 左侧: "left", 右侧: "right", 俯视: "top" };
const hash = data => Bun.SHA256.hash(data, "hex");
function below(root, path) {
  const rel = relative(root, path);
  if (!rel || isAbsolute(rel) || rel.startsWith(".." + sep) || rel === "..") throw Error("需要服务内路径");
  return rel.split(sep).join("/");
}

// Interior elevations may need an explicit cut through the near wall. The
// complete model is always checked and exported in its own untouched session.
export function sectionPlan(config, digest, parts) {
  if (config === undefined) return {};
  const groups = config?.隐藏构件;
  if (config?.源文件SHA256 !== digest || !groups || typeof groups !== "object" ||
      Array.isArray(groups) || !Object.keys(groups).length) throw Error("室内剖视缺少方向或源版本不符");
  for (const [dir, names] of Object.entries(groups)) {
    if (!Object.hasOwn(sides, dir) || !Array.isArray(names) || !names.length ||
        names.length >= Object.keys(parts).length || new Set(names).size !== names.length ||
        names.some(name => typeof name !== "string" || !Object.hasOwn(parts, name))) {
      throw Error("剖视方向或构件清单无效 " + dir);
    }
  }
  return groups;
}

function renderSection(engine, code, parts, name, names) {
  const section = engine.createSession();
  try {
    const hidden = new Set(names);
    const expected = Object.fromEntries(Object.entries(parts).filter(([key]) => !hidden.has(key)));
    const cut = names.map(key => "del(" + JSON.stringify(key) + ")").join("\n");
    const result = section.eval(code.toString() + "\n" + cut, { strict: true, unit: "m" });
    if (!result.ok || result.boolean_approximate || !isDeepStrictEqual(result.parts, expected))
      throw Error("剖视改变了保留的构件 " + name);
    const lint = section.lint();
    if (!lint.clean || lint.findings.length) throw Error("剖视严格检查未通过 " + name);
    return Buffer.from(section.exportScenePngBytes(1200, name));
  } finally {
    section.free();
  }
}

export async function whitebox(service, source, out, config) {
  const root = realpathSync(service);
  const src = realpathSync(resolve(root, source));
  const file = below(root, src);
  const output = resolve(root, out);
  const folder = below(root, output);
  if (!file.startsWith("models/") || !file.endsWith(".sculta")) throw Error("白模源应在服务 models/ 中");
  if (!folder.startsWith("not-code/") || existsSync(output)) throw Error("请使用 not-code 下未占用的新版本目录");
  let ancestor = dirname(output);
  while (!existsSync(ancestor)) ancestor = dirname(ancestor);
  if (realpathSync(ancestor) !== ancestor) throw Error("输出路径含软链接");
  const code = readFileSync(src);
  const path = resolve(root, "node_modules/sculta-3d");
  const version = JSON.parse(readFileSync(resolve(path, "package.json"), "utf8")).version;
  const { loadSculta } = await import(pathToFileURL(resolve(path, "lib/index.mjs")).href);
  const engine = await loadSculta();
  const app = engine.createSession();
  const work = output + ".tmp-" + crypto.randomUUID();
  const save = (name, data) => {
    writeFileSync(resolve(work, name), data, { flag: "wx", mode: 0o600 });
    return { 路径: folder + "/" + name, SHA256: hash(data) };
  };
  try {
    const result = app.eval(code.toString(), { strict: true, unit: "m" });
    if (!result.ok || result.boolean_approximate) throw Error(result.text || "Sculta 白模求值失败");
    const lint = app.lint();
    const parts = Object.values(result.parts);
    if (!lint.clean || lint.findings.length || parts.some(p => !p.watertight || !p.consistent_winding ||
      p.boundary_edges || p.degenerate_faces || p.non_manifold_edges || p.nan_verts)) {
      throw Error("Sculta 白模待修正 " + JSON.stringify(lint.findings.slice(0, 4)));
    }
    const sections = sectionPlan(config, hash(code), result.parts);
    const mesh = Buffer.from(app.exportSceneBytes("glb"));
    if (mesh.toString("ascii", 0, 4) !== "glTF" || mesh.readUInt32LE(8) !== mesh.length) throw Error("GLB 不完整");
    const model = JSON.parse(mesh.toString("utf8", 20, 20 + mesh.readUInt32LE(12)));
    const nodes = model.nodes?.filter(n => n.mesh != null);
    if (!nodes?.length || nodes.some(n => !model.meshes?.[n.mesh]?.primitives?.length ||
      n.extras?.sculta?.watertight === false)) throw Error("缺失可用网格");
    mkdirSync(dirname(output), { recursive: true });
    mkdirSync(work, { mode: 0o700 });
    const data = {
      工具: "Sculta", 版本: version, 单位: "m", 朝向: "源坐标正面为 -Y，Z 朝上。GLB 为 Y 朝上。",
      源文件: { 路径: file, SHA256: hash(code) }, 导出: save("white.glb", mesh),
      网格节点: nodes.length, 严格检查: save("strict.json", JSON.stringify({
        strict: true, scene: true, ok: result.ok, boolean_approximate: result.boolean_approximate,
        parts: result.parts, lint,
      })), 投影: {},
    };
    for (const [dir, name] of Object.entries(sides)) {
      const whole = Buffer.from(app.exportScenePngBytes(1200, name));
      const hidden = sections[dir];
      const bytes = hidden ? renderSection(engine, code, result.parts, name, hidden) : whole;
      const meta = await new Bun.Image(bytes).metadata();
      if (meta.width !== 1200 || meta.height !== 1200) throw Error("投影尺寸异常 " + dir);
      data.投影[dir] = save(name + ".png", bytes);
      if (hidden) {
        if (hash(bytes) === hash(whole)) throw Error("剖视未改变可见范围 " + dir);
        data.投影[dir].室内剖视 = {
          隐藏构件: hidden, 完整投影: save(name + "-full.png", whole),
          保留构件数: parts.length - hidden.length,
        };
      }
    }
    if (config && hash(app.exportSceneBytes("glb")) !== data.导出.SHA256) throw Error("剖视改变了完整场景");
    const manifest = save("views.json", JSON.stringify(data, null, 2) + "\n");
    if (existsSync(output) || hash(readFileSync(src)) !== hash(code)) throw Error("白模版本在导出期间发生变化");
    renameSync(work, output);
    return manifest;
  } finally {
    app.free();
    rmSync(work, { force: true, recursive: true });
  }
}
if (import.meta.main) {
  const [service, src, dest, ...extra] = process.argv.slice(2);
  if (!dest || (extra.length && (extra.length !== 2 || extra[0] !== "--sections")))
    throw Error("用法 bun sculta-views.mjs <服务> models/地点.sculta not-code/runtime/白模/地点/版本 [--sections 剖视.json]");
  const config = extra.length ? JSON.parse(readFileSync(extra[1], "utf8")) : undefined;
  console.log(JSON.stringify(await whitebox(service, src, dest, config)));
}
