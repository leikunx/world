// All inputs are serialized into the report. Never load a second data file.
function coverageSummary() {
  const { target, thresholds } = report.quality;
  const root = el("section", "audit-overview");
  root.setAttribute("aria-label", "实景与建模验收进度");
  const n = places.length;
  const targetCount = target ? Math.ceil(n * target / 100) : null;
  const row = el("div", "goal-line");
  if (targetCount) {
    row.append(el("strong", "", "覆盖目标 " + target + "% · 各 " + targetCount + " 处"));
    for (const [name,count] of [["实景",totals.有实景影像],["合格五视图",totals.即梦合格五视图]]) {
      row.append(el("span", count < targetCount ? "deficit" : "ok",
        name + (count < targetCount ? "还差 " + (targetCount - count) + " 处" : "已达覆盖目标")));
    }
  }
  row.append(el("span", "rule", "五向取最低分 · 白模 ≥ " + thresholds.white + "% · 图板 ≥ " +
    thresholds.sheet + "% · 缺证待核，关键结构错误判退"));
  const line = el("div", "pills");
  line.id = "acceptance-filters";
  const rate = k => n ? (100 * k / n).toFixed(2).replace(/\.?0+$/,"") + "%" : "—";
  for (const [key,label,num,percent] of [
    ["有 Sculta 白模","已建白模",totals.Sculta白模,true],
    ["合格白模","合格白模",totals.Sculta合格白模,true],
    ["白模判退","白模判退",totals.Sculta判退],
    ["白模待核","白模待核",totals.Sculta待核],
    ["即梦五视图","已登记五格",totals.即梦五视图,true],
    ["即梦待核","图板待核",totals.即梦待核],
    ["即梦判退","图板判退",totals.即梦判退],
    ["即梦已重生","已有纠错版",totals.已重生],
    ["无即梦原板","尚未出图",n - totals.即梦有原板],
    ["白模缺独立机位","白模缺独立机位",places.filter(p=>shortOfCameras(p,"white")).length],
    ["图板缺独立机位","图板缺独立机位",places.filter(p=>shortOfCameras(p,"sheet")).length],
  ]) {
    if (!num && !percent) continue;
    const b = button(label + " " + num + (percent ? " · " + rate(num) : ""), "pill", () =>
      applyFilter(filter.value === key ? "全部地点" : key));
    filterButtons.set(key,b);
    line.append(b);
  }
  root.append(row,line);
  $("metrics").after(root);
}
function stateBadge(status) {
  const badge = el("span", "review-state", status);
  badge.dataset.state = status;
  return badge;
}
function verdictText(v) {
  if (v.score == null) return v.status + " · 已测 " + v.measured + "/5";
  return v.status + " · 最低 " + metricPercent(v.score) + "（" + v.worst.join("、") + "）";
}
function metricPercent(score) {
  // A rounded 97.9999 must never read as 98 or suggest a pass.
  return (Math.floor(score * 100) / 100).toFixed(2) + "%";
}
function annotationDetails(p, v, f) {
  const d = details("查看 " + f.direction + " 的量测依据");
  const paired = el("div","measured-pair");
  const ref = p.photos.find(a => a.hash === f.reference);
  const image = (v.images || p.boards).find(a => a.hash === f.image);
  for (const [title,img,data] of [["独立实景",ref,f.labels.photo],["同向对照",image,f.labels.result]]) {
    const sample = el("div");
    const visual = el("div", "measure-chart");
    const canvas = el("canvas");
    const bounds = img === image && f.region ? f.region : [0,0,img.width,img.height];
    const [x,y,w,h] = bounds;
    canvas.width = Math.min(1250,w);
    canvas.height = Math.max(1, Math.round(canvas.width*h/w));
    canvas.setAttribute("aria-label", title + " · 轮廓、构件与关键点叠合图");
    const pic = new Image();
    pic.onload = () => {
      const c = canvas.getContext("2d");
      c.drawImage(pic,x,y,w,h,0,0,canvas.width,canvas.height);
      const scale = canvas.width / w;
      c.scale(scale,scale);
      c.translate(-x,-y);
      c.lineWidth = 2/scale;
      function draw(points, color, close=true) {
        c.strokeStyle = color;
        c.beginPath();
        for (const [u,v] of points) c.lineTo(u,v);
        if (close) c.closePath();
        c.stroke();
      }
      draw(data.外轮廓,"#00d899");
      for (const poly of Object.values(data.构件)) draw(poly,"#ff9a26");
      draw(data.标尺,"#00b5ff",false);
      for (const [u,v] of Object.values(data.关键点)) {
        c.fillStyle = "#ff284f";
        c.beginPath();
        c.arc(u,v,4/scale,0,2*Math.PI);
        c.fill();
      }
    };
    d.addEventListener("toggle", () => { if (d.open && !pic.src) pic.src = img.src; });
    visual.append(canvas);
    sample.append(visual,button(title + " · 查看原图", "text-action",
      () => openViewer([img],0,title)));
    paired.append(sample);
  }
  d.append(paired,el("p","muted","绿色为外轮廓，橙色为构件，蓝线为标尺，红点为独立核对点。"),
    el("p","",f.scale + " " + f.calibration),
    el("p","","轮廓重合 " + metricPercent(100*f.silhouette) + " · 关键点 " + metricPercent(100*f.landmarks) +
      " · 最大偏移 " + f.maxErrorPx.toFixed(2) + " 像素"),
    el("p","",Object.entries(f.elements).map(([k,v])=>k + " " + metricPercent(100*v)).join(" · ")),
    el("p","",f.validation));
  return d;
}
function localComparisons(p,v) {
  const white = v.kind === "white";
  const source = white && v.predecessor && p.quality.white.find(other => other.version === v.predecessor);
  const inherited = !v.checks.length && source;
  const basis = inherited ? source : v;
  const checks = basis.checks;
  if (!checks.length) return null;
  const kind = white ? "白模" : "图板";
  const label = inherited ? "查看上版 " + source.version + " 的局部对照与修订依据" : "查看实拍与" + kind + "的局部对照";
  const section = details(label + " · " + checks.length + " 处");
  section.append(el("p","muted", "局部对照只核实看得清的构件，不折算为整面分数。点击照片可查看取景框和原图。"));
  // Avoid loading the full archive until the user opens these observations.
  section.addEventListener("toggle", function show(){
    if (!section.open) return;
    section.removeEventListener("toggle",show);
    checks.forEach(c=>{
      const owner = places.find(r=>r.id === c.id);
      const real = { ...owner.photos.find(ph=>ph.hash === c.reference), region:c.region };
      const region = basis.faces.find(f=>f.direction === c.direction)?.region;
      const other = white ? basis.images.find(img=>img.direction === c.direction) :
        { ...p.boards.find(b=>b.hash === basis.hash), region };
      const item = el("div","spot-check");
      const title = basis.version + " · " + c.direction;
      const left = c.role + (c.id === p.id ? "" : " · " + owner.name);
      const right = kind + (white || region ? " · " + c.direction + "图" : " · 整板");
      const pair = [real,other].filter(Boolean);
      for (const [i,caption] of [left,right].entries()) {
        const figure = el("figure");
        figure.append(pair[i] ? frame(pair[i],pair,i,title + " · 局部核对") :
          el("span","missing","缺图"),el("figcaption","",caption),
          el("p",i && c.critical ? "rejection" : "",i ? (c.critical ? "判退　" : "") + c.modeled : c.observed));
        item.append(figure);
      }
      section.append(item);
    });
  });
  return section;
}
function cameraEvidence(p,v) {
  const pool = v.cameras;
  if (!pool) return el("p","muted","建模或出图用过的照片还需核实，暂不统计独立机位。");
  const images = pool.candidates.map(hash => p.photos.find(image => image.hash === hash));
  const label = "可供独立核对的机位 " + images.length + " 个";
  const panel = details(label + (pool.shortfall
    ? " · 至少还缺 " + pool.shortfall + " 个" : " · 查看各机位"));
  panel.className = "camera-evidence";
  const inputs = v.kind === "white" ? "建白模" : "建白模或写出图提示词";
  panel.append(el("p","muted","从本地点精选的 " + p.photos.length + " 张实景中，排除" + inputs +
    "用过的照片及相同机位，只保留方位和来源清楚的照片。每个机位只算一次。"));
  panel.append(el("p","muted","还要核实正面、背面、左侧、右侧和俯视能否看全并量测。相近角度和局部特写不能补齐缺失的方向。"));
  if (images.length) {
    const list = el("div","camera-links");
    images.forEach((image,i) => {
      const title = image.direction + " · " + image.view;
      list.append(button(title, "text-action", () => openViewer(images,i,"独立核对候选")));
    });
    panel.append(list);
  }
  return panel;
}

function reviewVersion(p,v) {
  const box = el("div","review-version");
  const head = el("div","review-heading");
  const white = v.kind === "white";
  head.append(el("strong","",(white ? "Sculta 白模" : "即梦图板") + " · " + v.version),
    stateBadge(v.status),el("span","muted",v.score == null ? "已量测 " + v.measured + " / 5 向" :
      "最低 " + metricPercent(v.score) + " · " + v.worst.join("、")));
  box.append(head);
  if (v.reason && !v.reason.startsWith("待核 正面、背面、左侧、右侧、俯视")) {
    box.append(el("p",v.status === "判退" ? "rejection" : "muted",v.reason));
  }
  if (v.fix) box.append(el("p", "revision", "纠错建议　" + v.fix));
  if (v.note) box.append(el("p","",v.note));
  if (v.clarification) box.append(el("p","gap-line","复核说明　" + v.clarification));
  box.append(cameraEvidence(p,v));
  if (white) {
    const track = el("div","white-views");
    for (const dir of directions) {
      const figure = el("figure");
      const index = v.images.findIndex(im=>im.direction===dir);
      figure.append(index >= 0 ? frame(v.images[index],v.images,index,"Sculta 白模") :
        el("span","missing","缺图"), el("figcaption","",dir + "图"));
      track.append(figure);
    }
    box.append(track);
  } else {
    const index = p.boards.findIndex(b=>b.hash === v.hash);
    if (index >= 0) box.append(button("打开这版原图 ↗","text-action",()=>openViewer(p.boards,index,"即梦 5.5")));
  }
  const local = localComparisons(p,v);
  if (local) box.append(local);
  const rows = el("div","face-checks");
  for (const face of v.faces) {
    const row = el("div","face");
    const info = el("div");
    const reason = face.status === "判退" || !face.review ? face.reason : face.review;
    info.append(el("p","",reason));
    if (!white && face.region) {
      const sheet = p.boards.find(a=>a.hash===v.hash);
      info.append(button("查看" + face.direction + "图格","text-action",()=>
        openViewer([{...sheet,region:face.region}],0,"即梦原板 · " + face.direction)));
    }
    if (face.score != null) info.append(annotationDetails(p,v,face));
    row.append(el("strong","",face.direction),stateBadge(face.status),el("span","face-score",
      face.score == null ? "—" : metricPercent(face.score)),info);
    rows.append(row);
  }
  box.append(rows);
  const record = details(white ? "模型文件与推理实景" : "版本信息与生成记录");
  const facts = el("div","details-body");
  if (white) {
    facts.append(el("p","", "Sculta " + v.tool + " · " + v.nodes + " 个网格节点 · " +
      (v.clean ? "严格几何检查通过" : "几何待复核") + "。几何检查只验证模型文件。"));
    const originals = p.photos.filter(ph => v.fit.includes(ph.hash));
    originals.forEach((ph,i) => facts.append(button("实景 " + (i+1) + " · " + ph.view,"text-action",
      ()=>openViewer(originals,i,"建模依据"))));
    if (v.anchored) {
      const extra = v.fit.filter(hash => !originals.some(ph => ph.hash === hash));
      if (extra.length) facts.append(el("p","muted","另有 " + extra.length +
        " 张建模用原图未入选画廊。已排除这些照片和同机位照片。原图摘要 " +
        extra.map(hash => hash.slice(0,12)).join("、")));
    }
    for (const ref of v.context) {
      const loc = places.find(place => place.id === ref.id);
      const pic = loc?.photos.find(ph=>ph.hash === ref.hash);
      if (pic) facts.append(button("相关地点 " + ref.id + " · " + ref.note,"text-action",
        ()=>openViewer([pic],0,"旁证 · " + loc.name)));
    }
    for (const path of [v.source,v.mesh]) {
      const a = el("a","",path);
      a.href = "../" + path.split("/").map(encodeURIComponent).join("/");
      a.download = path.split("/").at(-1);
      facts.append(a);
    }
  } else {
    if (v.predecessor) facts.append(el("p","","上一版　" + v.predecessor));
    if (v.generation) facts.append(el("p","","生成标识　" + v.generation));
    const model = p.quality.white.find(m=>m.hash === v.sourceModel);
    if (model) facts.append(el("p","","对应白模　" + model.version));
    const sheet = p.boards.find(b=>b.hash === v.hash);
    if (sheet) facts.append(provenance(sheet));
  }
  facts.append(el("p","", (white ? "投影清单" : "原图") + " SHA-256　" + v.hash));
  record.append(facts);
  box.append(record);
  return box;
}
function markRegion(sample) {
  const [x,y,w,h] = sample.bounds;
  if (!sample.points.length) return sample.bounds;
  const axes = [0,1].map(i => sample.points.map(p => p[i]));
  const [l,t] = axes.map(a => Math.min(...a));
  const [r,b] = axes.map(a => Math.max(...a));
  const size = Math.max(r-l, b-t, 64);
  const mx = Math.max(size*.2, (b-t)*.5, 24);
  const my = Math.max(size*.22, 24);
  const x0 = Math.max(x,Math.floor(l-mx)), y0 = Math.max(y,Math.floor(t-my));
  return [x0,y0,Math.min(x+w,Math.ceil(r+mx))-x0,Math.min(y+h,Math.ceil(b+my))-y0];
}
function markComparisons(place, observation) {
  const { type, direction, feature, samples, labels, note } = observation;
  const discrepancy = samples.slice(1).some(sample => sample.mismatch);
  const count = type === "计数";
  const label = count ? "构件数量" : "四点间距";
  const section = details(direction + " · " + label + "对照" +
    (discrepancy ? " · " + (count ? "数量不同" : "比例有差异") : ""));
  section.className = "local-marks";
  const candidates = [...place.photos, ...place.quality.white.flatMap(v => v.images), ...place.boards];
  const images = samples.map(s => ({
    ...candidates.find(img => img.hash === s.hash), region: markRegion(s),
  }));
  const strip = el("div","mark-strip");
  section.append(el("p","", feature),strip);
  let showMarks = true;
  const views = samples.map((sample,i) => {
    const img = images[i], figure = el("figure");
    const chart = button("", "mark-chart", () => openViewer(images,i,feature));
    const title = sample.role + " · " + direction + "图";
    chart.setAttribute("aria-label", "打开原图 " + title);
    const canvas = el("canvas");
    const [x,y,w,h] = img.region;
    canvas.width = 850;
    canvas.height = 480;
    const scale = Math.min(810/w,440/h);
    const x0 = (canvas.width-w*scale)/2, y0 = (canvas.height-h*scale)/2;
    const pic = new Image();
    function draw() {
      if (!pic.naturalWidth) return;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(pic,x,y,w,h,x0,y0,w*scale,h*scale);
      if (!showMarks) return;
      for (const [n,pt] of sample.points.entries()) {
        const u=x0+(pt[0]-x)*scale, v=y0+(pt[1]-y)*scale;
        ctx.beginPath();
        ctx.arc(u,v,10,0,Math.PI*2);
        ctx.strokeStyle="#142a2c"; ctx.lineWidth=8; ctx.stroke();
        ctx.strokeStyle="#ffdd38"; ctx.lineWidth=4; ctx.stroke();
        if (!count) {
          const letter = "ABCD"[n];
          ctx.font="bold 31px sans-serif";ctx.textAlign="center";
          ctx.lineWidth=7;ctx.strokeStyle="#142a2c";ctx.fillStyle="#fff";
          const dy=v<55?48:-21;
          ctx.strokeText(letter,u,v+dy);ctx.fillText(letter,u,v+dy);
        }
      }
    }
    pic.onload = draw;
    pic.onerror = () => chart.replaceChildren(el("span","missing","无法读取本地图片"));
    chart.append(canvas);
    const value = count ? sample.count + " 处" : "交比 " + sample.ratio.toFixed(3);
    figure.append(chart, el("figcaption",sample.mismatch ? "rejection" : "",title + " · " + value));
    if (!count) figure.append(el("p","muted","按 ±" + sample.tolerance + " 像素估算 " +
      sample.low.toFixed(3) + " – " + sample.high.toFixed(3)));
    strip.append(figure);
    return { pic, draw };
  });
  section.addEventListener("toggle",() => {
    if (section.open) views.forEach(({pic},i) => { if (!pic.src) pic.src=images[i].src; });
  });
  const toggle = button("隐藏标点","text-action",()=>{
    showMarks=!showMarks;
    toggle.textContent=showMarks?"隐藏标点":"显示标点";
    toggle.setAttribute("aria-pressed",String(showMarks));
    views.forEach(v=>v.draw());
  },true);
  section.append(toggle, el("p","",note));
  if (!count) {
    section.append(el("p","muted",labels.map((l,i)=>"ABCD"[i]+" "+l).join(" · ")),
      el("p","muted","四点在同一直线上时，换角度拍摄也应保留相同的间距关系。交比按 AC × BD ÷ (AD × BC) 计算。区间只考虑沿线标点误差，镜头畸变等仍需复核。"));
  }
  section.append(el("p","muted","点击图片可查原图。这里只对照标出的局部和版本，不折算成整面匹配度。"));
  return section;
}

function reviewPanel(p) {
  const q = p.quality;
  const panel = el("section","reality-panel block");
  const h = el("h3","","五向实景验收");
  h.id = "reality-label";
  panel.setAttribute("aria-labelledby",h.id);
  panel.append(h);
  if (q.front) panel.append(el("p","", q.front));
  if (q.gap) panel.append(el("p","gap-line", "待补　" + q.gap));
  if (q.action) panel.append(el("p","",q.action));
  for (const item of q.measurements || []) panel.append(markComparisons(p,item));
  for (const [versions,selected,name] of [[q.white,q.whiteHash,"Sculta 白模"],[q.sheet,q.sheetHash,"即梦图板"]]) {
    if (!versions.length) { panel.append(el("p","muted",name + "尚无本地原件")); continue; }
    const part = el("div");
    const current = versions.find(v=>v.hash===selected);
    if (versions.length > 1) {
      const switcher = el("select");
      switcher.setAttribute("aria-label", "查看" + name + "历史版本");
      for (const v of [...versions].reverse()) {
        const option = el("option","",v.version + " · " + v.status + (v.hash === selected ? " · 当前展示" : ""));
        option.value = v.hash; option.selected = v.hash === selected;
        switcher.append(option);
      }
      switcher.onchange = () => part.replaceChildren(reviewVersion(p,versions.find(v=>v.hash===switcher.value)));
      panel.append(switcher);
    }
    part.append(reviewVersion(p,current));
    panel.append(part);
  }
  if (q.prompt) {
    const next = details("查看待生成的即梦提示词");
    next.append(el("p","prepared-prompt",q.prompt));
    panel.append(next);
  }
  if (q.references.length) panel.append(notes("补证线索与归属核对",q.references));
  return panel;
}
