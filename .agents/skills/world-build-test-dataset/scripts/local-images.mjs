import { readFileSync, realpathSync, readdirSync, statSync } from "node:fs";
import { join, relative, isAbsolute, sep, posix } from "node:path";

export const directions = ["正面", "背面", "左侧", "右侧", "俯视"];
export const imagePath = path => typeof path === "string" && /\.(?:jpe?g|png|webp)$/i.test(path);
export const text = value => typeof value === "string" ? value.trim() : "";
export const list = value => Array.isArray(value) ? value : [];
export const isSeedream = value => /(?:Seedream|即梦(?:\s*AI)?)\s*5\.5(?![\d.])/i.test(text(value));

// Read the original within the service, then emit a URL relative to test/.
// A file:// report never fetches JSON or reaches out to the source website.
export function localFiles(root) {
  const cache = new Map();
  function inside(path) {
    if (!text(path) || /[\\:\0]|^\/|(^|\/)\.\.(\/|$)/.test(path)) {
      throw Error("需要服务内相对路径");
    }
    const full = realpathSync(join(root, path));
    const rel = relative(root, full);
    if (isAbsolute(rel) || rel === ".." || rel.startsWith(".." + sep)) throw Error("路径越界");
    return full;
  }
  function json(path, errors, fallback, required = false) {
    try {
      return JSON.parse(readFileSync(inside(path), "utf8"));
    } catch (e) {
      if (required || e.code !== "ENOENT") {
        errors.push(`${path} · ${e.code === "ENOENT" ? "缺少文件" : e instanceof SyntaxError ? "JSON 无效" : "无法读取或路径越界"}`);
      }
      return fallback;
    }
  }
  function dirs(path, errors) {
    try {
      return readdirSync(inside(path), { withFileTypes: true })
        .filter(item => item.isDirectory()).map(item => item.name).sort();
    } catch (e) {
      if (e.code !== "ENOENT") errors.push(`${path} · 无法读取目录或路径越界`);
      return [];
    }
  }
  async function decode(full) {
    if (!statSync(full).isFile() || !imagePath(full)) throw Error("需要本地图片文件");
    const bytes = readFileSync(full);
    let metadata;
    try {
      const input = new Bun.Image(bytes);
      metadata = await input.metadata();
      // Reading a header alone can accept a truncated image.
      await input.resize(2, 2).png().bytes();
    } catch {
      throw Error("图片损坏或不能解码");
    }
    const ext = full.split(".").at(-1).toLowerCase().replace(/^jpg$/, "jpeg");
    if (metadata.format !== ext) throw Error("图片内容与扩展名不符");
    const src = relative(join(root, "test"), full).split(sep).map(encodeURIComponent).join("/");
    return { src, hash: Bun.SHA256.hash(bytes, "hex"), width: metadata.width, height: metadata.height };
  }
  async function image(record, errors) {
    const path = record.路径;
    try {
      const full = inside(path);
      if (!cache.has(full)) cache.set(full, decode(full));
      const result = await cache.get(full);
      const digest = record.SHA256 ?? (/^[a-f\d]{64}$/i.test(record.摘要) ? record.摘要 : null);
      if (digest != null && text(digest).toLowerCase() !== result.hash) throw Error("图片摘要不符");
      return result;
    } catch (e) {
      errors.push(`${path} · ${e.code ? "图片缺失或不可读" : e.message}`);
      return null;
    }
  }
  // The original campus atlas embeds a JSON table of reviewed 3/5-view
  // plates. Read only that table, never load or execute the page's scripts.
  function reviewedPlates(errors) {
    const path = "not-code/校园图志.html";
    try {
      const html = readFileSync(inside(path), "utf8");
      const data = html.match(/<script type="application\/json" id="plates">([\s\S]*?)<\/script>/);
      const sites = data ? list(JSON.parse(data[1])?.sites) : [];
      return new Map(sites.filter(s => text(s?.design?.file)).map(s =>
        [posix.join("not-code", s.design.file), { id: s.id, ...s.design }]));
    } catch (e) {
      if (e.code !== "ENOENT") errors.push(`${path} · 无法读取图板登记`);
      return new Map();
    }
  }
  function matches(source) {
    try {
      return /^[a-f0-9]{64}$/i.test(text(source?.SHA256)) &&
        Bun.SHA256.hash(readFileSync(inside(source.路径)), "hex") === source.SHA256.toLowerCase();
    } catch {
      return false;
    }
  }
  return { json, dirs, image, reviewedPlates, matches };
}

function legacyViews(item, plate) {
  if (Array.isArray(item.方向)) return item.方向;
  if (plate?.n === 3) return ["正面", "侧面", "背面"];
  if (plate?.n === 5) return directions;
  // Only a positive review of all panels can attest to a five-view sheet.
  const review = text(item.图格复核);
  if (item.状态 === "已核图" && !/缺失|缺少|待确认/.test(review)
    && /^(?:有?五(?:个图)?格|[^。]*?五格[齐。]|正背、左右和俯视分开)/.test(review)) return directions;
  return [];
}

// Legacy catalogs use stable keys or explicit names. Ambiguous matches are
// left for review. Never guess a location or directions from a file name.
export function supplements(files, places, errors, unassigned) {
  const extra = new Map(places.map(p => [p.编号, []]));
  const keys = new Map();
  for (const p of places) {
    for (const key of new Set([p.定位键, p.代码, p.目录.slice(p.编号.length + 1)].filter(text))) {
      keys.set(key, keys.has(key) ? null : p.编号);
    }
  }
  function add(id, row, path) {
    if (extra.has(id)) extra.get(id).push(row);
    else errors.push(`${path} · 无法关联正式地点 ${id ?? row.编号 ?? ""}`);
  }
  const input = files.json("test/图像补录.json", errors, []);
  if (!Array.isArray(input)) errors.push("test/图像补录.json 应为数组");
  const reviewed = new Map();
  for (const row of list(input)) {
    add(row?.地点, row ?? {}, "图像补录");
    if (row?.影像类型 !== "即梦图板" || !text(row.归属依据)) continue;
    if (row.等级 !== "D" || !isSeedream(row.工具) || !text(row.复核) || !Array.isArray(row.方向) ||
        !extra.has(row.地点) || !files.matches(row) || reviewed.has(row.路径)) {
      errors.push("即梦图板复核缺少有效归属、方向、摘要或重复登记 · " + text(row.路径));
    } else reviewed.set(row.路径, row);
  }
  let plates;
  const archive = "not-code/建模/即梦原图";
  for (const path of [
    "not-code/resources/现状/即梦五视图/图板索引.json",
    "not-code/resources/补录/即梦五视图/index.json",
    "data/survey/seedream/index.json",
    archive + "/index.json",
  ]) {
    const doc = files.json(path, errors, null);
    if (!doc || !isSeedream(doc.工具 ?? doc.model)) continue;
    const panels = path.startsWith(archive + "/")
      ? files.json(archive + "/方位图板/views.json", errors, {}) : null;
    for (const item of list(doc.图板 ?? doc.images)) {
      // An older hash-only catalog has no local file-to-place mapping.
      if (!item?.本机原图 && !item?.file && !item?.place && !item?.编号) continue;
      if (item.本机原图 == null && posix.isAbsolute(text(item.file))) {
        errors.push(`${path} · 图板需要相对路径 · ${item.id ?? item.编号 ?? ""}`);
        continue;
      }
      const file = item.本机原图 ?? (text(item.file) && posix.join(posix.dirname(path), item.file));
      plates ??= files.reviewedPlates(errors);
      const plate = plates.get(file);
      const key = item.编号 ?? item.place;
      const id = key ? (extra.has(key) ? key : keys.get(key)) : (keys.get(item.id) ?? plate?.id);
      const checked = reviewed.get(file);
      if (checked) {
        const expected = item.SHA256 ?? item.sha256;
        if ((id && checked.地点 !== id) || (plate && checked.地点 !== plate.id) ||
            (expected && text(expected).toLowerCase() !== text(checked.SHA256).toLowerCase())) {
          errors.push(file + " · 图板复核与原索引冲突");
        }
        continue;
      }
      if (!id) {
        unassigned.push(`${item.id ?? ""} · ${key ?? item.name ?? file}`);
        continue;
      }
      if (plate && id !== plate.id) {
        errors.push(`${file} · 图板关联的地点不一致`);
        continue;
      }
      const panel = panels?.[item.id];
      const labels = panel && text(panel.source) && panel.source === item.sha256
        ? list(panel.panels).map(p => text(p.label)) : [];
      const views = labels.map(label => label.split(" · ")[0].replace(/图$/, "")).filter(d => directions.includes(d));
      const review = [item.图格复核, item.review || plate?.note, item.设计参考, item.待纠正, item.notes,
        labels.join("，"), doc.usage].filter(text).join(" ");
      add(id, {
        编号: item.id ?? item.编号, 题名: item.name ?? item.对象, 等级: "D", 影像类型: "即梦图板",
        工具: doc.工具 ?? doc.model, 路径: file, SHA256: item.SHA256 ?? item.sha256,
        方向: labels.length ? views : legacyViews(item, plate),
        生成日期: item.生成日 ?? item.date ?? doc.generated, 复核: review,
        提示词: item.提示词 ?? item.prompt, 授权: doc.权限 ?? doc.rights, 出处: path,
      }, path);
    }
  }
  return extra;
}
