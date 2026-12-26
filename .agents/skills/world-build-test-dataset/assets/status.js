"use strict";
const $ = id => document.getElementById(id);
const report = JSON.parse($("catalog").textContent);
const { places, totals, directions } = report;
const photoTitle = image => [...new Set([image.view || image.direction, image.title].filter(Boolean))].join(" · ");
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
function picture(image, label = "") {
  const img = el("img");
  img.loading = "lazy";
  img.decoding = "async";
  img.alt = label;
  img.addEventListener("error", () => img.replaceWith(el("span", "muted", "图片不可读，请重新生成报告")));
  img.src = image.src;
  return img;
}
function origin(meta) {
  if (!meta.origin) return null;
  if (!/^https?:\/\//i.test(meta.origin)) return el("p", "", meta.origin);
  const a = el("a", "", "打开原始出处 ↗");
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
    image.date && (image.angles ? "生成于 " : "拍摄于 ") + image.date,
    image.collected && "采集于 " + image.collected,
    image.second != null && "视频第 " + image.second + " 秒",
    image.series && "图组 " + image.series,
    image.license, image.prompt, decodeURIComponent(image.src),
  ];
  for (const value of facts.filter(Boolean)) body.append(el("p", "", value));
  if (image.origin) body.append(origin(image));
  d.append(body);
  return d;
}

const filters = new Map([
  ["全部地点", () => true],
  ["有实景影像", p => p.photos.length],
  ["无实景影像", p => !p.photos.length],
  ["不足五个视角", p => p.views < 5],
  ["至少三个视角", p => p.views >= 3],
  ["至少五个视角", p => p.views >= 5],
  ["即梦五视图", p => p.five],
  ["缺即梦五视图", p => !p.five],
  ["仅即梦三视图", p => p.three],
  ["有模型投影", p => p.models.length],
  ["待判读或复核", p => p.unread],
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
  ["至少五个视角", "实景视角 ≥ 5", totals.五个以上实景视角],
  ["即梦五视图", "即梦五视图", totals.即梦五视图],
]) {
  const b = button(null, "metric", () => applyFilter(key));
  const value = el("strong", "", n);
  const all = key === "全部地点";
  if (!all) value.append(el("small", "", " / " + places.length));
  const ratio = !places.length ? "—" : (100 * n / places.length).toFixed(1).replace(/\.0$/, "") + "%";
  const bar = el("progress");
  bar.max = places.length || 1;
  bar.value = n;
  bar.setAttribute("aria-label", label);
  b.append(el("span", "name", label), value, el("span", "ratio", all ? "按编号去重" : ratio), bar);
  $("metrics").append(b);
  filterButtons.set(key, b);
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
const fold = value => value.trim().toLocaleLowerCase();
function renderList() {
  const q = fold(query.value);
  const rows = places.filter(p => filters.get(filter.value)(p)
    && fold([p.id, p.name, p.type, ...p.aliases].join(" ")).includes(q));
  rows.sort((a, b) => {
    const byId = Number(a.id) - Number(b.id);
    if (sort.value === "few") return a.views - b.views || byId;
    if (sort.value === "many") return b.views - a.views || byId;
    if (sort.value === "priority") return (a.priority || "Z").localeCompare(b.priority || "Z") || byId;
    return byId;
  });
  for (const [key, b] of filterButtons) b.setAttribute("aria-pressed", String(key === filter.value));
  $("hits").textContent = `地点 · ${rows.length} / ${places.length}`;
  const list = $("places");
  list.replaceChildren();
  for (const p of rows) {
    const b = button(null, "place", () => choose(p));
    b.id = "place-" + p.id;
    const cell = el("span", "cell");
    const thumb = p.photos[0] || p.models[0] || p.boards[0] || p.other[0];
    if (thumb) cell.append(picture(thumb));
    const info = el("span");
    info.append(el("strong", "", p.name), el("small", "", [p.id, p.priority, p.errors.length && "文件问题"].filter(Boolean).join(" · ")));
    cell.append(info);
    b.append(cell, el("span", p.views >= 5 ? "ok" : "lack", p.views + " 个"),
      el("span", p.five ? "ok" : "muted", p.five ? "五视图" : p.three ? "三视图" : p.boards.length ? "部分" : "—"));
    list.append(b);
  }
  if (!rows.length) {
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

function frame(image, group, index, title) {
  const b = button(null, "frame", () => openViewer(group, index, title));
  b.setAttribute("aria-label", "放大" + title + " " + photoTitle(image));
  b.append(picture(image, photoTitle(image)), el("span", "expand", "放大"));
  return b;
}
function deck(p, key) {
  const all = p[key];
  const items = all.filter(i => !direction || i.direction === direction || i.angles?.includes(direction));
  const panel = el("article", "deck " + key);
  const title = names[key];
  const header = el("div", "deck-title");
  header.append(el("h3", "", title), el("span", "muted", items.length + " 张"));
  panel.append(header);
  if (!items.length) {
    const reason = direction && all.length ? "此方向暂无登记" :
      key === "photos" ? "待采集本地实拍或航拍" : key === "boards" ? "暂无即梦图板" : "暂无模型投影";
    const blank = el("div", "frame");
    blank.append(el("span", "empty", reason));
    panel.append(blank);
    return panel;
  }
  const index = Math.max(0, items.findIndex(item => item.src === selected[key]));
  const image = items[index];
  selected[key] = image.src;
  panel.append(frame(image, items, index, title));
  if (items.length > 1) {
    const thumbs = el("div", "thumbs");
    items.forEach((item, num) => {
      const b = button(null, "thumb", () => {
        selected[key] = item.src;
        renderComparison(p);
      }, num === index);
      b.title = photoTitle(item) || `第 ${num + 1} 张`;
      b.setAttribute("aria-label", title + " · " + b.title);
      b.append(picture(item));
      thumbs.append(b);
    });
    panel.append(thumbs);
  }
  const label = image.angles ? (image.angles.join("、") || "方向待核") : photoTitle(image);
  panel.append(el("span", "sheet-caption", label));
  if (key === "boards") {
    panel.append(el("p", "notes", "AI 设计参考 · D 级" + (image.review ? "。"+image.review : "")));
  } else if (image.note && image.note !== image.caption?.可见内容) panel.append(el("p", "notes", image.note));
  if (key !== "models") panel.append(provenance(image));
  return panel;
}

function camera(p, image) {
  const panel = el("section", "camera");
  const compass = el("div");
  const grid = el("div", "bearings");
  for (const side of bearingLabels) {
    const match = p.photos.find(i => i.direction === side);
    if (!match) grid.append(el("span", "", side));
    else grid.append(button(side, "", () => {
      direction = side;
      selected.photos = match.src;
      renderComparison(p);
    }, image.direction === side));
  }
  compass.append(grid, el("div", "muted", "相对站位 · 正面在下方"));
  const info = el("div");
  const text = el("dl");
  for (const key of ["站位", "朝向", "俯仰", "可见内容", "遮挡", "可信度"]) {
    text.append(el("dt", "", key), el("dd", "", image.caption[key] || "待判读"));
  }
  info.append(el("h3", "", "AI 机位判读 · " + image.kind), text);
  panel.append(compass, info);
  return panel;
}

function renderComparison(p) {
  const controls = $("angles");
  controls.replaceChildren();
  const options = new Set(["", ...directions, ...p.photos.map(i => i.direction).filter(Boolean)]);
  for (const side of options) controls.append(button(side || "全部方向", "pill", () => {
    direction = side;
    renderComparison(p);
  }, side === direction));
  $("comparison").replaceChildren(...Object.keys(names).map(key => deck(p, key)));
  const photo = p.photos.find(i => i.src === selected.photos && (!direction || i.direction === direction));
  $("reading").replaceChildren(...(photo ? [camera(p, photo)] : []));
}

function renderDetail(p) {
  const detail = $("detail");
  const title = el("div", "title");
  title.append(el("span", "code", p.id), el("h2", "", p.name),
    el("span", "meta", [p.type, p.priority, p.stage].filter(Boolean).join(" · ")));
  const stats = [`实景 ${p.photos.length} 张`, `独立视角 ${p.views} 个`,
    p.five ? "即梦五视图已登记" : p.three ? "即梦仅有三视图" : "即梦五视图待补",
    p.unread && `待判读或复核 ${p.unread} 张`,
    p.duplicates && `合并 ${p.duplicates} 张重复图片`];
  detail.replaceChildren(title, el("p", "hint", stats.filter(Boolean).join("　/　")));
  if (p.errors.length) {
    const warnings = notes("文件问题 · " + p.errors.length, p.errors, true);
    warnings.className = "danger";
    detail.append(warnings);
  }
  for (const name of ["angles", "comparison", "reading"]) {
    const div = el("div", name === "angles" ? "pills" : "");
    div.id = name;
    detail.append(div);
  }
  renderComparison(p);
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
let gallery, at, groupName;
function setZoom(full) {
  $("canvas").classList.toggle("full", full);
  $("zoom").textContent = full ? "适应窗口" : "原尺寸";
}
function move(step) {
  at = (at + step + gallery.length) % gallery.length;
  const image = gallery[at];
  setZoom(false);
  $("large").alt = photoTitle(image);
  $("large").src = image.src;
  $("viewer-title").textContent = groupName + " · " + photoTitle(image);
  $("position").textContent = `${at + 1} / ${gallery.length}`;
  $("prev").disabled = $("next").disabled = gallery.length < 2;
  const caption = Object.entries(image.caption || {}).map(([k, v]) => k + " " + v);
  $("caption").textContent = [image.kind, image.angles?.join("、"),
    image.note !== image.caption?.可见内容 && image.note, image.review,
    image.reason, ...caption, image.date, image.second != null && "第 " + image.second + " 秒",
    image.width + " × " + image.height].filter(Boolean).join("　·　");
}
function openViewer(items, index, name) {
  gallery = items;
  at = index;
  groupName = name;
  move(0);
  viewer.showModal();
}
$("zoom").onclick = $("large").onclick = () => setZoom(!$("canvas").classList.contains("full"));
$("prev").onclick = () => move(-1);
$("next").onclick = () => move(1);
$("close").onclick = () => viewer.close();
viewer.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  }
});
viewer.addEventListener("close", () => $("large").removeAttribute("src"));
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
