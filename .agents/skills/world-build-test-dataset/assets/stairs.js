"use strict";

function wingIncludes(wing, id) {
  return wing.地点 === id || wing.关联地点.includes(id) || wing.梯间.some(w => w.地点 === id);
}
function buildingFor(id) {
  return report.stairs?.buildings.find(b => b.地点 === id || b.楼翼.some(w => wingIncludes(w, id)));
}

function pendingGroup(group) {
  const d = details("待核影像 · " + group.name + "　" + group.images.length + " 张");
  d.className = "pending";
  d.addEventListener("toggle", () => {
    if (!d.open || d.querySelector("article")) return;
    const gallery = el("div", "pending-images");
    d.append(el("p", "hint", "仅供比对，不计入正式地点的实景数量与视角。"), gallery);
    group.images.forEach((image, index) => {
      const tile = el("article");
      tile.append(frame(image, group.images, index, group.name),
        el("strong", "", image.view || image.title), el("p", "", image.caption.可见内容),
        el("p", "lack", image.note), notes("AI 机位判读", Object.entries(image.caption).map(([k,v]) => k + "　" + v)),
        provenance(image));
      gallery.append(tile);
    });
  });
  return d;
}

function reviewIndex() {
  const container = $("reviews");
  if (report.stairs) {
    const { totals: stats, buildings, current } = report.stairs;
    const box = details("楼梯核对　" + stats.楼栋 + " 栋　·　" + (current ?
      "模型双向通过 " + stats.双向通过 + " / " + stats.跨层连接 + " 段" : "模型需复测") +
      "　·　实测点 " + stats.实测点 + " 个");
    box.id = "stair-index";
    const list = el("div", "building-list");
    for (const b of buildings) {
      const count = b.楼翼.reduce((sum, w) => sum + w.梯间.length, 0);
      const jump = button(null, "building", () => {
        filter.value = "全部地点";
        query.value = "";
        currentPlace(b.地点);
        box.open = false;
        const card = $("stairs");
        if (card) {
          card.open = true;
          card.querySelector("summary").focus({ preventScroll: true });
          card.scrollIntoView({ block: "start" });
        }
      });
      jump.append(el("strong", "", b.名称), el("span", count ? "ok" : "muted", count ? "模型梯间 " + count : "梯间待补"));
      list.append(jump);
    }
    box.append(el("p", "hint", "选择楼栋查看各层。楼梯模型能否通行与实景位置分别核对，楼翼与梯口不增加地点总数。"), list);
    container.append(box);
  }
  if (report.pending.length) {
    const distinct = new Set(report.pending.flatMap(group => group.images.map(image => image.hash)));
    const d = details("待核影像　" + distinct.size + " 张 / " + report.pending.length + " 组　·　待核关联不计实景");
    d.id = "pending-index";
    for (const group of report.pending) d.append(pendingGroup(group));
    container.append(d);
  }
}
function currentPlace(id) {
  current = id;
  direction = "";
  selected = {};
  renderList();
}

function pickOne(items, label, selected, render) {
  const wrap = el("div", "pills");
  wrap.setAttribute("role","group");
  wrap.setAttribute("aria-label", label);
  for (const item of items) {
    const b = button(item.label, "pill", () => {
      for (const child of wrap.children) child.setAttribute("aria-pressed", String(child === b));
      render(item.value);
    }, item.value === selected);
    wrap.append(b);
  }
  return wrap;
}

// Turn the plan to match the approach from the gallery. Never infer missing walls.
function modelPlan(plan, floor, link, lower) {
  const canvas = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const w = plan.右 - plan.左, d = plan.后 - plan.前;
  const scale = Math.min(512 / w, 154 / d);
  const turn = (link?.平台 || lower?.平台 || floor.走廊)[2] > floor.走廊[2];
  const x = n => 14 + (turn ? plan.右 - n : n - plan.左) * scale;
  const z = n => 10 + (turn ? plan.后 - n : n - plan.前) * scale;
  canvas.setAttribute("viewBox", [0, 0, w * scale + 28, d * scale + 20].join(" "));
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", floor.层 + " 层模型平面，亮色为梯间，圆点为走廊和梯口");
  function shape(tag, attrs, name) {
    const node = document.createElementNS(canvas.namespaceURI, tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    const title = document.createElementNS(canvas.namespaceURI, "title");
    title.textContent = name;
    node.append(title);
    canvas.append(node);
  }
  const base = { y: 10, height: d * scale, stroke: "#fff", "stroke-width": 2 };
  shape("rect", { ...base, x:14, width:w * scale, fill:"#dae6e2" }, "楼翼轮廓");
  const labels = { stair:"楼梯间", room:"房间", link:"连接段", under:"底层架空段", single:"单开间" };
  for (const b of plan.开间) {
    const hit = b.左 <= floor.走廊[0] && b.右 >= floor.走廊[0] && b.用途 === "stair";
    const fill = hit ? "#f3ce89" : b.用途 === "room" || (b.用途 === "under" && floor.层 > 1) ? "#d2e1dd" : "#e7eeeb";
    shape("rect", { ...base, x: x(turn ? b.右 : b.左), width:(b.右-b.左)*scale, fill }, labels[b.用途] || "开间");
  }
  shape("line", { x1:14, x2:14 + w * scale, y1:z(floor.走廊[2]), y2:z(floor.走廊[2]), stroke:"#94b6af", "stroke-dasharray":"4 4" }, "走廊定位线");
  const markers = [[floor.走廊,"#163d36","走廊"],[floor.上行口,"#007557","上行口"],[floor.下行口,"#a05023","下行口"],
    [link?.平台 || lower?.平台, "#526b9b", link ? "上方半层平台" : "下方半层平台"]];
  for (const [p,fill,name] of markers) {
    if (p) shape("circle", { cx:x(p[0]), cy:z(p[2]), r:4.7, fill, stroke:"white", "stroke-width":1.4 }, name);
  }
  const wrap = el("div", "stair-plan");
  const delta = turn ? plan.右 - floor.走廊[0] : floor.走廊[0] - plan.左;
  wrap.append(el("p", "muted", "楼翼模型平面　·　从下方走廊面向梯口，按人站立时的左右看图"), canvas,
    el("p", "scale-label", "走廊定位点距图左端约 " + delta.toFixed(1) + " 米，楼翼全长约 " + w.toFixed(1) + " 米"));
  const legend = el("div", "stair-key");
  for (const [p, color, name] of markers) {
    if (!p) continue;
    const marker = el("span", "", name);
    marker.style.setProperty("--dot", color);
    legend.append(marker);
  }
  wrap.append(legend);
  return wrap;
}

function floorDetail(wing, well, f) {
  const { current, system, method } = report.stairs;
  const top = well.跨层.find(r => r.从 === f.层);
  const bottom = well.跨层.find(r => r.至 === f.层);
  const locals = well.实景.filter(a => a.层 === f.层);
  const wrap = el("div");
  const columns = el("div", "stair-columns");
  const model = el("div", "step-card");
  model.append(el("h3", "", "模型通行 · " + f.层 + " 楼"), el("p", "", f.朝向));
  for (const [r, action] of [[top,"上行"], [bottom,"下行"]]) {
    if (!r) continue;
    const status = !current ? "需复测" : r[action];
    const label = action + "至 " + (r === top ? r.至 : r.从) + " 楼";
    const line = el("div", "run");
    line.append(el("span", "", label), el("strong", status === "通过" ? "ok" : "lack", status));
    model.append(line);
    if (current) model.append(el("p", "muted", "半层存档恢复　" + r.半层恢复));
  }
  if (!top && !bottom) model.append(el("p", "muted", "暂无模型连接"));
  const reality = el("div", "step-card site-check");
  reality.append(el("h3", "", "实景定位 · " + f.层 + " 楼"));
  const coords = p => p.map(v => Number(v.toFixed(3))).join("，");
  if (!locals.length) {
    reality.append(el("strong", "lack", "梯口位置待核"),
      el("p", "", "缺能把楼翼、层号和梯口连在一起的证据。"),
      el("p", "muted", "待补走廊接近、梯口转向、半层平台与到达层回望。精确坐标另需带尺度的现场校核。"));
  }
  for (const a of locals) {
    const field = a.等级 === "S";
    reality.append(el("strong", field ? "ok" : "lack", a.部位 + (field ? " · 实测" : " · 相对位置")),
      el("p", "", a.说明));
    if (field) {
      reality.append(el("p", "", "实测点（米） " + coords(a.坐标) + "　误差 " + a.误差米 + " 米"),
        el("p", "muted", a.控制点 + " · " + a.标定方法),
        el("p", "", a.模型偏差米 == null ? "暂无可比较的模型点" : "模型与实测点相距 " + a.模型偏差米.toFixed(2) + " 米"));
    }
    reality.append(frame(a.依据, [a.依据], 0, "梯口定位依据"));
  }
  columns.append(model, reality);
  if (wing.模型平面) wrap.append(modelPlan(wing.模型平面, f, top, bottom));
  const records = details("模型坐标与复测方法");
  records.append(el("p", "hint", system + "　·　X、Y、Z，单位为米。以下数值仅用于模型复测。"));
  const dl = el("dl");
  for (const [label, p] of [["走廊", f.走廊],["上行口", f.上行口],["下行口", f.下行口],
    ["上方半层平台",top?.平台],["下方半层平台",bottom?.平台]]) {
    if (p) dl.append(el("dt", "", label), el("dd", "", coords(p)));
  }
  records.append(dl, el("p", "hint", method));
  wrap.append(columns, records);
  return wrap;
}

function stairPanel(p) {
  const building = buildingFor(p.id);
  if (!building) return;
  const wing = building.楼翼.find(w => wingIncludes(w,p.id)) || building.楼翼[0];
  const mainStair = wing.梯间.find(w => w.地点 === p.id);
  const d = details("楼梯核对 · " + building.名称 + "　/　" +
    (wing.梯间.length ? "查看各层梯口和通行" : "室内梯间待补"), !!mainStair);
  d.id = "stairs";
  const body = el("div");
  function drawWing(w) {
    body.replaceChildren();
    const label = w.模型层数 == null ? "模型层数未知" : "模型 " + w.模型层数 + " 层";
    body.append(el("p", "hint", [w.名称, label, w.说明].filter(Boolean).join("　·　")));
    if (!w.梯间.length) return;
    const region = el("div");
    function drawWell(s) {
      const level = el("div");
      const initial = s.楼层[0];
      function drawLevel(f) { level.replaceChildren(floorDetail(w, s, f)); }
      region.replaceChildren(el("h3", "", s.名称 + "　·　" + s.编号),
        pickOne(s.楼层.map(f => ({label:f.层 + " 楼", value:f})), "选择楼层", initial, drawLevel), level);
      drawLevel(initial);
    }
    const initial = w === wing && mainStair || w.梯间[0];
    if (w.梯间.length > 1) body.append(pickOne(w.梯间.map(s => ({label:s.名称,value:s})), "选择梯间", initial, drawWell));
    body.append(region);
    drawWell(initial);
  }
  d.append(el("p", "hint", building.说明));
  if (building.楼翼.length > 1) d.append(pickOne(building.楼翼.map(w => ({label:w.名称,value:w})), "选择楼翼", wing, drawWing));
  d.append(body);
  drawWing(wing);
  return d;
}
