"use strict";
const $ = id => document.getElementById(id);
const report = JSON.parse($("catalog").textContent);
const { places, totals, directions } = report;
function shortOfCameras(place, kind) {
  const versions = place.quality[kind];
  const current = versions.find(v => v.hash === place.quality[kind + "Hash"]);
  return Boolean(current?.cameras?.shortfall);
}
const photoTitle = image => [...new Set([image.direction, image.view,
  image.view && image.title?.endsWith(" · " + image.view) ? "" : image.title].filter(Boolean))].join(" · ");
const bearingLabels = ["左后", "背面", "右后", "左侧", "俯视", "右侧", "左前", "正面", "右前"];
const names = { photos: "实景影像", boards: "即梦 5.5", models: "模型投影" };

function el(tag, className, content) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (content != null) item.textContent = content;
  return item;
}
function button(label, css, action, pressed) {
  const b = el("button", css, label);
  b.type = "button";
  b.addEventListener("click", action);
  if (pressed != null) b.setAttribute("aria-pressed", String(pressed));
  return b;
}
function details(label, expanded = false) {
  const d = el("details");
  d.open = expanded;
  d.append(el("summary", "", label));
  return d;
}
function notes(title, lines, expanded = false) {
  const d = details(title, expanded);
  const ul = el("ul");
  for (const line of lines) ul.append(el("li", "", line));
  d.append(ul);
  return d;
}
const previewSources = new WeakMap();
function visibleImages() {
  if (typeof IntersectionObserver !== "function") return;
  return new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      observer.unobserve(target);
      target.replaceWith(picture(previewSources.get(target)));
    }
  });
}
const covers = visibleImages(), previews = visibleImages();
function preview(image, observer) {
  if (!observer) return picture(image);
  const slot = el("span", "preview");
  previewSources.set(slot, image);
  observer.observe(slot);
  return slot;
}
function picture(image, label = "") {
  const img = el("img");
  img.loading = "lazy";
  img.decoding = "async";
  img.alt = label;
  img.addEventListener("error", () => img.replaceWith(el("span", "muted", "图片不可读，请重新生成报告")));
  img.src = image.src;
  if (!image.region) return img;
  const [x, y, w, h] = image.region;
  const window = el("span", "crop");
  const inner = el("span");
  inner.style.width = `min(100cqw, ${100 * w / h}cqh)`;
  inner.style.aspectRatio = w + " / " + h;
  Object.assign(img.style, {
    width: image.width / w * 100 + "%", height: image.height / h * 100 + "%",
    left: -x / w * 100 + "%", top: -y / h * 100 + "%",
  });
  inner.append(img);
  window.append(inner);
  return window;
}
function origin(meta, label = "打开原始出处 ↗") {
  if (!meta.origin) return null;
  if (!/^https?:\/\//i.test(meta.origin)) return el("p", "", meta.origin);
  const a = el("a", "", label);
  a.href = meta.origin;
  a.target = "_blank";
  a.rel = "noreferrer noopener";
  return a;
}
function provenance(image) {
  const d = details(image.prompt ? "生成记录与出处" : "图片信息与出处");
  const body = el("div", "details-body");
  const facts = [
    image.width + " × " + image.height,
    image.eventDate && "活动日期 " + image.eventDate,
    image.published && "发布于 " + image.published,
    image.date && (image.angles ? "生成于 " : "拍摄于 ") + image.date,
    image.collected && "采集于 " + image.collected,
    image.second != null && "视频第 " + image.second + " 秒",
    image.series && "图组 " + image.series,
    image.author && "作者或提供方 " + image.author, image.license,
    image.attribution && "归属依据 " + image.attribution, image.prompt, decodeURIComponent(image.src),
  ];
  for (const value of facts.filter(Boolean)) body.append(el("p", "", value));
  if (image.origin) body.append(origin(image));
  for (const item of image.aliases || []) body.append(origin(item, (item.title || "其他出处") + " ↗"));
  d.append(body);
  return d;
}

const filters = new Map([
  ["全部地点", () => true],
  ...weightFilters(),
  ...(totals.增补地点 ? [
    ["增补地点", p => p.added],
    ["增补有实景", p => p.added && p.photos.length],
    ["增补有模型", p => p.added && p.models.length],
    ["增补缺模型", p => p.added && !p.models.length],
  ] : []),
  ["有实景影像", p => p.photos.length],
  ["无实景影像", p => !p.photos.length],
  ["有图但不足五个视角", p => p.photos.length && p.views < 5],
  ["不足五个视角", p => p.views < 5],
  ["至少三个视角", p => p.views >= 3],
  ["至少五个视角", p => p.views >= 5],
  ["至少五个已知方位", p => p.bearings >= 5],
  ["机位 ≥ 5，已知方位 < 5", p => p.views >= 5 && p.bearings < 5],
  ["白模缺独立机位", p => shortOfCameras(p, "white")],
  ["图板缺独立机位", p => shortOfCameras(p, "sheet")],
  ["即梦有原板", p => p.boards.length],
  ["无即梦原板", p => !p.boards.length],
  ["即梦五视图", p => p.five],
  ["合格五视图", p => p.quality.sheetStatus === "合格"],
  ["即梦待核", p => p.quality.sheetStatus === "待核"],
  ["即梦判退", p => p.quality.sheetStatus === "判退"],
  ["即梦已重生", p => p.quality.sheet.some(v => v.generation && v.predecessor)],
  ["有 Sculta 白模", p => p.quality.white.length],
  ["合格白模", p => p.quality.whiteStatus === "合格"],
  ["白模待核", p => p.quality.whiteStatus === "待核"],
  ["白模判退", p => p.quality.whiteStatus === "判退"],
  ["整体五视图", p => p.five && !p.partial],
  ["仅局部五视图", p => p.partial],
  ["缺即梦五视图", p => !p.five],
  ["仅即梦三视图", p => p.three],
  ["有模型投影", p => p.models.length],
  ["待判读或复核", p => p.unread],
  ...(report.stairs ? [["楼梯相关地点", p => !!buildingFor(p.id)]] : []),
  ["来源待采集", p => p.leads.length],
  ["文件问题", p => p.errors.length],
  ...report.otherKinds.map(kind => [kind, p => p.other.some(i => i.kind === kind)]),
]);
const query = $("query");
const filter = $("filter");
const sort = $("sort");
let current = location.hash.slice(1);
let direction = "";
let selected = {};
const filterButtons = new Map();
for (const [key, test] of filters) {
  filter.add(new Option(`${key} (${places.filter(test).length})`, key));
}
document.title += " · " + report.service;
$("service").textContent = [report.service, report.version].filter(Boolean).join("  /  ");
$("stamp").textContent = new Date(report.generated).toLocaleString("zh-CN", { hour12: false });
function applyFilter(key) {
  filter.value = key;
  query.value = "";
  renderList();
}
for (const [key, label, n] of [
  ["全部地点", "正式地点", totals.地点],
  ["有实景影像", "有实景影像", totals.有实景影像],
  ["即梦有原板", "即梦已生成", totals.即梦有原板],
  ["合格五视图", "即梦合格五视图", totals.即梦合格五视图],
]) {
  const b = button(null, "metric", () => applyFilter(key));
  const value = el("strong", "", n);
  const all = key === "全部地点";
  if (!all) value.append(el("small", "", " / " + places.length));
  const ratio = !places.length ? "—" : (100 * n / places.length).toFixed(2).replace(/\.?0+$/, "") + "%";
  const bar = el("progress");
  bar.max = places.length || 1;
  bar.value = n;
  bar.setAttribute("aria-label", label);
  b.append(el("span", "name", label), value, el("span", "ratio", all ? "按编号去重" : ratio), bar);
  $("metrics").append(b);
  filterButtons.set(key, b);
}
coverageSummary();
weightSummary();
function filterPill(line, key, label, n) {
  const b = button(`${label}（${n} 处）`, "pill", () =>
    applyFilter(filter.value === key ? "全部地点" : key));
  filterButtons.set(key, b);
  line.append(b);
}
if (totals.增补地点) {
  const line = el("div", "pills");
  line.id = "additions";
  line.setAttribute("role", "group");
  line.setAttribute("aria-label", "增补范围");
  line.append(el("strong", "", `原索引 ${places.length - totals.增补地点} 处`));
  filterPill(line, "增补地点", "增补地点", totals.增补地点);
  filterPill(line, "增补有实景", "有实景", totals.增补有实景);
  filterPill(line, "增补有模型", "有模型", totals.增补有模型);
  filterPill(line, "增补缺模型", "缺模型", totals.增补地点 - totals.增补有模型);
  line.append(el("span", "", "增补地点单独审查，原评分范围不变。"));
  $("categories").before(line);
}
if (places.length) {
  const line = el("div", "pills");
  line.id = "coverage";
  line.append(el("strong", "", `精选实景原图 ${totals.实景原图} 张`),
    el("span", "", `每处最多 ${report.photoLimit} 张 · 各地点独立视角合计 ${totals.地点独立视角合计} 个`));
  for (const [key, label] of [["至少五个视角", "实景视角 ≥ 5"], ["无实景影像", "缺实景"], ["有图但不足五个视角", "有实景但不足五个视角"],
    ["至少五个已知方位", "已知方位 ≥ 5"], ["机位 ≥ 5，已知方位 < 5", "机位 ≥ 5，已知方位 < 5"],
    ["有模型投影", "有模型投影"], ["整体五视图", "整体五视图"],
    ["仅局部五视图", "仅局部五视图"], ["仅即梦三视图", "仅三视图"]]) {
    const n = places.filter(filters.get(key)).length;
    if (!n) continue;
    filterPill(line, key, label, n);
  }
  $("categories").before(line);
}
$("categories").append(el("span", "", "辅助图片 · 地点数"));
for (const kind of report.otherKinds) {
  const b = button(`${kind}  ${totals[kind]}`, "pill", () =>
    applyFilter(filter.value === kind ? "全部地点" : kind));
  filterButtons.set(kind, b);
  $("categories").append(b);
}
if (!report.indexed) $("issues").append(el("p", "", "尚无有效地点索引，覆盖率未知。"));
if (report.errors.length) $("issues").append(notes("索引问题", report.errors, true));
if (report.unlisted.length) $("issues").append(notes("未登记目录 · " + report.unlisted.length, report.unlisted));
if (report.unassigned.length) $("issues").append(notes("图板待关联地点 · " + report.unassigned.length, report.unassigned));
if (places.some(p => p.errors.length)) {
  $("issues").append(button("有图片或资料无法读取，查看受影响地点 →", "", () => applyFilter("文件问题")));
}
reviewIndex();
const fold = value => value.trim().toLocaleLowerCase();
function renderList() {
  const q = fold(query.value);
  const rows = places.filter(p => filters.get(filter.value)(p)
    && fold([p.id, p.name, p.type, ...p.aliases, buildingFor(p.id) ? "楼梯 梯间 梯口" : ""].join(" ")).includes(q));
  rows.sort((a, b) => {
    const byId = Number(a.id) - Number(b.id);
    if (sort.value === "weight") return b.importance.weight - a.importance.weight || byId;
    if (sort.value === "gap") {
      const part = Object.keys(scoreLabels).find(k => scoreLabels[k] === filter.value);
      const gap = p => part ? p.score[part] : p.score.limit - p.score.earned;
      return gap(b) - gap(a) || byId;
    }
    if (sort.value === "few") return a.views - b.views || byId;
    if (sort.value === "many") return b.views - a.views || byId;
    if (sort.value === "priority") return (a.priority || "Z").localeCompare(b.priority || "Z") || byId;
    return byId;
  });
  for (const [key, b] of filterButtons) b.setAttribute("aria-pressed", String(key === filter.value));
  $("hits").textContent = `地点 · ${rows.length} / ${places.length}`;
  const list = $("places");
  covers?.disconnect();
  list.replaceChildren();
  for (const p of rows) {
    const b = button(null, "place", event => {
      choose(p);
      if (!event.detail || matchMedia("(max-width:880px)").matches) {
        $("detail").querySelector("h2").focus({ preventScroll: true });
        $("detail").scrollIntoView({ block: "start" });
      }
    });
    b.id = "place-" + p.id;
    const cell = el("span", "cell");
    cell.append(p.photos.length ? preview(p.photos[0], covers) : el("span", "lack missing", "待实拍"));
    const info = el("span");
    info.append(el("strong", "", p.name), el("small", "", [p.id, p.importance ? p.importance.tier + " ×" + p.importance.weight : p.priority, p.added && "增补", p.errors.length && "文件问题"].filter(Boolean).join(" · ")));
    cell.append(info);
    const boardCell = el("span","board-cell");
    boardCell.append(el("span","",p.partial ? "局部五格" : p.five ? "五格" : p.three ? "三格" : p.boards.length ? "部分" : "—"));
    if (p.boards.length) boardCell.append(stateBadge(p.quality.sheetStatus));
    b.append(cell, el("span", p.views >= 5 ? "ok" : "lack", p.views + " 个"),boardCell);
    list.append(b);
  }
  if (!rows.length) {
    previews?.disconnect();
    const empty = el("div", "empty", places.length ? "没有匹配的地点" : "暂无正式地点");
    if (places.length) empty.append(button("重置筛选", "", () => applyFilter("全部地点")));
    $("detail").replaceChildren(empty);
    return;
  }
  choose(rows.find(p => p.id === current) || rows[0]);
}

function choose(p) {
  const old = $("place-" + current);
  if (old) old.removeAttribute("aria-current");
  if (current !== p.id) {
    direction = "";
    selected = {};
  }
  current = p.id;
  const active = $("place-" + p.id);
  active.setAttribute("aria-current", "true");
  if (location.hash !== "#" + current) history.replaceState(null, "", "#" + current);
  const list = $("places");
  const rect = active.getBoundingClientRect();
  const bounds = list.getBoundingClientRect();
  if (rect.top < bounds.top || rect.bottom > bounds.bottom) list.scrollTop += rect.top - bounds.top;
  renderDetail(p);
}

function paintFrame(b, image, title) {
  b.setAttribute("aria-haspopup", "dialog");
  b.setAttribute("aria-label", "放大" + title + " " + photoTitle(image));
  b.replaceChildren(picture(image, photoTitle(image)), el("span", "expand", image.region ? "查看原图" : "放大"));
}
function frame(image, group, index, title) {
  const b = button(null, "frame", () => openViewer(group, index, title));
  paintFrame(b, image, title);
  return b;
}
function deck(p, key) {
  const model = p.quality.white.find(v=>v.hash === p.quality.whiteHash);
  const white = key === "models" && model && !selected.standard;
  const all = white ? model.images : p[key];
  const items = all.filter(i => !direction || i.direction === direction || i.angles?.includes(direction));
  const panel = el("article", "deck " + key);
  const title = white ? "Sculta 白模" : names[key];
  const header = el("div", "deck-title");
  header.append(el("h3", "", title), el("span", "muted", items.length + " 张"));
  if (key === "models" && model && p.models.length) {
    header.append(button(white ? "看基准投影" : "看白模", "view-switch", () => {
      selected.standard = !selected.standard;
      delete selected.models;
      const next = deck(p, key);
      panel.replaceWith(next);
      next.querySelector(".view-switch")?.focus();
    }));
  }
  panel.append(header);
  if (!items.length) {
    const reason = direction && all.length ? "此方向暂无登记" :
      key === "photos" ? "待采集本地实拍或航拍" : key === "boards" ? "暂无即梦图板" : "暂无模型投影";
    const blank = el("div", "frame");
    blank.append(el("span", "empty", reason));
    panel.append(blank);
    return panel;
  }
  let index;
  const display = button(null, "frame", () => openViewer(items, index, title, show));
  const thumbs = el("div", "thumbs");
  const info = el("div", "deck-info");
  panel.append(display);
  if (items.length > 1) {
    items.forEach((item, num) => {
      const b = button(null, "thumb", () => show(num), false);
      b.title = `第 ${num + 1} 张 · ${photoTitle(item)}`;
      b.setAttribute("aria-label", title + " · " + b.title);
      b.append(preview(item, previews));
      if (key === "photos" && item.direction) b.append(el("span", "thumb-label", item.direction));
      thumbs.append(b);
    });
    panel.append(thumbs);
  }
  panel.append(info);
  function show(num) {
    if (num === index || (index != null && !panel.isConnected)) return;
    thumbs.children[index]?.setAttribute("aria-pressed", "false");
    index = num;
    const image = items[index];
    selected[key] = image.src;
    paintFrame(display, image, title);
    const active = thumbs.children[index];
    if (active) {
      active.setAttribute("aria-pressed", "true");
      requestAnimationFrame(() => {
        const y = active.getBoundingClientRect().top - thumbs.getBoundingClientRect().top;
        if (y < 0 || y + active.offsetHeight > thumbs.clientHeight) thumbs.scrollTop += y;
      });
    }
    const expanded = info.querySelector("details")?.open;
    const label = image.angles ? (image.angles.join("、") || "方向待核") : photoTitle(image);
    info.replaceChildren(el("span", "sheet-caption", label));
    if (key === "boards") {
      const checked = p.quality.sheet.find(v => v.hash === image.hash);
      if (checked) info.append(el("strong","",checked.version + " · " + verdictText(checked)));
      info.append(el("p", "notes", (image.partial ? "局部构件 · " + image.title + " · D 级" : "AI 设计参考 · D 级") + (image.review ? "。"+image.review : "")));
    } else if (image.note && image.note !== image.caption?.可见内容) info.append(el("p", "notes", image.note));
    if (key !== "models") {
      const source = provenance(image);
      source.open = !!expanded;
      info.append(source);
    }
    if (key === "photos") $("reading").replaceChildren(camera(p, image));
  }
  const preferred = selected[key] || (key === "boards" && items.find(b=>b.hash===p.quality.sheetHash)?.src);
  show(Math.max(0, items.findIndex(item => item.src === preferred)));
  return panel;
}

function camera(p, image) {
  const panel = el("section", "camera");
  const compass = el("div");
  const available = [...new Set(p.photos.map(i => i.direction).filter(Boolean))];
  const relative = available.length && available.every(side => bearingLabels.includes(side));
  const grid = el("div", relative ? "bearings" : "bearings local-sides");
  for (const side of relative ? bearingLabels : available) {
    const match = p.photos.find(i => i.direction === side);
    if (!match) grid.append(el("span", "", side));
    else grid.append(button(side, "", () => {
      direction = side;
      selected.photos = match.src;
      renderComparison(p, true);
    }, image.direction === side));
  }
  compass.append(grid, el("div", "muted", relative ? "相对站位 · 正面在下方" :
    available.length ? "实际站位 · 点选可筛图" : "拍摄方位待核"));
  const info = el("div");
  const text = el("dl");
  for (const key of ["站位", "朝向", "俯仰", "可见内容", "遮挡", "可信度"]) {
    text.append(el("dt", "", key), el("dd", "", image.caption[key] || "待判读"));
  }
  info.append(el("h3", "", "AI 机位判读 · " + image.kind), text);
  panel.append(compass, info);
  return panel;
}

function renderComparison(p, restoreFocus = false) {
  previews?.disconnect();
  const controls = $("angles");
  controls.replaceChildren();
  const options = new Set(["", ...p.photos.map(i => i.direction).filter(Boolean), ...directions,
    ...p.boards.flatMap(i => i.angles), ...p.models.map(i => i.direction).filter(Boolean)]);
  controls.append(el("span", "muted", "实景张数"));
  for (const side of options) {
    const count = side ? p.photos.filter(i => i.direction === side).length : p.photos.length;
    const label = (side || "全部方向") + " " + count;
    const b = button(label, count ? "pill" : "pill no-photo", () => {
      direction = side;
      renderComparison(p, true);
    }, side === direction);
    b.title = (side || "全部方向") + " · " + (count ? `实景 ${count} 张` : "暂无实景，可查看对应图板和模型");
    controls.append(b);
  }
  if (restoreFocus) controls.querySelector('[aria-pressed="true"]').focus();
  $("reading").replaceChildren();
  $("comparison").replaceChildren(...Object.keys(names).map(key => deck(p, key)));
}

function renderDetail(p) {
  const detail = $("detail");
  const title = el("div", "title");
  title.append(el("span", "code", p.id), el("h2", "", p.name),
    el("span", "meta", [p.type, p.priority, p.added && "增补", p.stage].filter(Boolean).join(" · ")));
  const stats = [`实景 ${p.photos.length} 张`, `独立视角 ${p.views} 个`, p.photos.length && `已知方位 ${p.bearings} 个`,
    p.partial ? "即梦仅局部构件有五格" : p.five ? "即梦五视图已登记" : p.three ? "即梦仅有三视图" : "即梦五视图待补",
    p.unread && `待判读或复核 ${p.unread} 张`,
    p.duplicates && `合并 ${p.duplicates} 张重复图片`];
  detail.replaceChildren(title, el("p", "hint", stats.filter(Boolean).join("　/　")));
  title.querySelector("h2").tabIndex = -1;
  const badges = el("div", "review-strip");
  for (const [label,status] of [["白模",p.quality.whiteStatus],["即梦",p.quality.sheetStatus]]) {
    badges.append(el("span","",label),stateBadge(status));
  }
  badges.append(button("查看五向验收 ↓","text-action",()=>{
    const label = $("reality-label");
    label.tabIndex = -1;
    label.focus({preventScroll:true});
    label.scrollIntoView({block:"start"});
  }));
  detail.append(badges);
  if (p.importance) detail.append(weightDetail(p));
  if (p.notices.length) detail.append(notes("地点复核", p.notices, true));
  if (p.selection) detail.append(notes("选片依据", [p.selection]));
  if (p.errors.length) {
    const warnings = notes("文件问题 · " + p.errors.length, p.errors, true);
    warnings.className = "danger";
    detail.append(warnings);
  }
  const stair = stairPanel(p);
  if (stair) detail.append(stair);
  for (const name of ["angles", "comparison", "reading"]) {
    const div = el("div", name === "angles" ? "pills" : "");
    div.id = name;
    detail.append(div);
  }
  renderComparison(p);
  detail.append(reviewPanel(p));
  for (const [i, group] of report.pending.entries()) {
    if (!group.refs.includes(p.id)) continue;
    const shortcut = button("查看待核影像 · " + group.name + " ↗", "pending-link", () => {
      const box = $("pending-index");
      const item = box.querySelectorAll(":scope > .pending")[i];
      box.open = item.open = true;
      item.querySelector("summary").focus({ preventScroll: true });
      item.scrollIntoView({ block: "start" });
    });
    detail.append(shortcut);
  }
  if (p.other.length) {
    const box = el("section", "block");
    const wall = el("div", "other");
    box.append(el("h3", "", "辅助资料与待核图片 · " + p.other.length), wall);
    p.other.forEach((image, index) => {
      const tile = el("article");
      tile.append(frame(image, p.other, index, "辅助资料"), el("strong", "", image.kind + " · " + image.title));
      if (image.reason) tile.append(el("p", "lack", image.reason));
      if (image.note) tile.append(el("p", "muted", image.note));
      tile.append(provenance(image));
      wall.append(tile);
    });
    detail.append(box);
  }
  if (p.gaps.length) {
    const gaps = notes("待补与复核 · " + p.gaps.length, p.gaps, true);
    gaps.className = "block";
    detail.append(gaps);
  }
  if (p.leads.length) {
    const leads = details("待采集来源 · " + p.leads.length);
    leads.className = "block";
    if (p.sourceHint) leads.append(el("p", "hint", p.sourceHint));
    const list = el("ul");
    for (const lead of p.leads) {
      const item = el("li", "", [lead.title, lead.note].filter(Boolean).join(" · ") + " ");
      if (lead.origin) item.append(origin(lead));
      list.append(item);
    }
    leads.append(list);
    detail.append(leads);
  }
}

const viewer = $("viewer");
let gallery, at, groupName, selectImage;
function setZoom(full) {
  $("canvas").classList.toggle("full", full);
  $("zoom").textContent = full ? "适应窗口" : "原尺寸";
}
function move(step) {
  at = (at + step + gallery.length) % gallery.length;
  const image = gallery[at];
  setZoom(false);
  $("caption").scrollTop = $("canvas").scrollTop = $("canvas").scrollLeft = 0;
  $("large").alt = photoTitle(image);
  $("large").src = image.src;
  const mark = $("region");
  const toggle = $("mark");
  toggle.hidden = mark.hidden = !image.region;
  toggle.setAttribute("aria-pressed", String(!!image.region));
  toggle.textContent = "隐藏标框";
  $("original").style.setProperty("--aspect", image.width / image.height);
  if (image.region) {
    const [x, y, width, height] = image.region;
    Object.assign(mark.style, {
      left: x / image.width * 100 + "%", top: y / image.height * 100 + "%",
      width: width / image.width * 100 + "%", height: height / image.height * 100 + "%",
    });
  }
  const heading = [...new Set([image.direction, image.view].filter(Boolean))].join(" · ") || image.title;
  $("viewer-title").textContent = [groupName, heading].filter(Boolean).join(" · ");
  $("position").textContent = `${at + 1} / ${gallery.length}`;
  $("prev").disabled = $("next").disabled = gallery.length < 2;
  const caption = Object.entries(image.caption || {}).map(([k, v]) => k + " " + v);
  $("caption").textContent = [image.kind, image.title !== heading && image.title, image.angles?.join("、"),
    image.note !== image.caption?.可见内容 && image.note, image.version, image.acceptance, image.review,
    image.reason, ...caption, image.date, image.second != null && "第 " + image.second + " 秒",
    image.width + " × " + image.height].filter(Boolean).join("　·　");
}
function openViewer(items, index, name, select) {
  selectImage = select;
  gallery = items;
  at = index;
  groupName = name;
  move(0);
  viewer.showModal();
}
$("zoom").onclick = $("large").onclick = () => setZoom(!$("canvas").classList.contains("full"));
$("mark").onclick = () => {
  const hidden = $("region").hidden = !$("region").hidden;
  $("mark").textContent = hidden ? "显示标框" : "隐藏标框";
  $("mark").setAttribute("aria-pressed", String(!hidden));
};
$("prev").onclick = () => move(-1);
$("next").onclick = () => move(1);
$("close").onclick = () => viewer.close();
viewer.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || gallery.length < 2) return;
  if (event.target === $("canvas") && $("canvas").classList.contains("full")) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  }
});
viewer.addEventListener("close", () => {
  if (viewer.open) return;
  $("large").removeAttribute("src");
  selectImage?.(at);
  selectImage = null;
});
query.addEventListener("input", renderList);
filter.addEventListener("change", renderList);
sort.addEventListener("change", renderList);
window.addEventListener("hashchange", () => {
  const place = places.find(p => p.id === location.hash.slice(1));
  if (place) {
    if (!$("place-" + place.id)) applyFilter("全部地点");
    choose(place);
  }
});
renderList();
