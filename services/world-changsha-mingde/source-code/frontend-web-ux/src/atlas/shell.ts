import { editionQuery, returnToCampus, whiteModelURL } from "../edition";
import { buildings, campusCount, catalog, topics } from "./catalog";
import { westDiningName } from "../dining-places";
export const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const glyphs = {
  search: '<circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6"/>',
  gates: '<path d="M2 20h20M4 20V9h16v11M2 9l3-2h14l3 2M6 7V4h12v3M8 20v-7h8v7"/>',
  plan: '<path d="M3 4h18v16H3zM11 4v7H3m8 5v4m5-16v8h5"/>',
  view: '<path d="m2 10 10-6 10 6-10 6zM2 14l10 6 10-6"/>',
  district: '<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15m8-12v15"/>',
  water: '<path d="M2 14q2 2 5 0t5 0 5 0 5 0M2 18q2 2 5 0t5 0 5 0 5 0M4 10q2-6 8-6t8 6"/>',
  trees: '<path d="m12 2-6 9h3l-5 7h16l-5-7h3zM12 18v4"/>',
  labels:
    '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  wall: '<path d="M2.5 5h19v14h-19zM3 12h18m-8-7v7m-6 0v7m10-7v7"/>',
  camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  link: '<path d="m9 15 6-6M6 12l-2 2a4.24 4.24 0 0 0 6 6l3-3M11 7l3-3a4.24 4.24 0 0 1 6 6l-2 2"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 0 1 6 0c0 2-3 2-3 4v.6m0 3h.01"/>',
  reset: '<path d="M4 4v5h5M4 9a8 8 0 1 1 0 6"/>',
  focus: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
};
export function icon(name: keyof typeof glyphs) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${glyphs[name]}</svg>`;
}
const tool = (id: string, name: keyof typeof glyphs, text: string) =>
  `<button id="${id}" title="${text}">${icon(name)}<span>${text}</span></button>`;
const round = (id: string, name: keyof typeof glyphs, text: string) =>
  `<button id="${id}" aria-label="${text}" title="${text}">${icon(name)}</button>`;
const select = (id: string, title: string) =>
  `<select id="${id}" aria-label="${title}"><option value="">${title}</option></select>`;
export function shell(canvas: HTMLCanvasElement) {
  document.title = "校园全景沙盘 · 长沙市明德中学";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#fbfaf5");
  document
    .querySelector('link[rel="canonical"]')
    ?.setAttribute("href", location.origin + "/sky-view");
  const mount = document.createElement("main");
  mount.id = "atlas";
  mount.innerHTML = `
    <header>
      <h1><img src="/favicon.svg" alt="" width="38" height="38"><span>长沙市明德中学<small>书香路校区 · 校园沙盘</small></span></h1>
      <nav aria-label="模型"><button id="color" aria-pressed="false">全景沙盘</button><button id="white" aria-pressed="false">建筑白模</button></nav>
      <div class="utilities">${round("share", "link", "复制当前视角链接")}${round("capture", "camera", "保存鸟瞰图")}${round("help", "help", "操作说明")}<a href="${returnToCampus}" id="return">返回漫游 ${icon("arrow")}</a></div>
    </header>
    <div id="stage">
      <div id="markers" role="group" aria-label="校园地点"></div>
      <div class="toolbar" id="tools">
        <div class="views panel" role="group" aria-label="常用视角">${tool("overview", "view", "全校鸟瞰")}${tool("plan", "plan", "垂直俯视")}${tool("lake", "water", "屈子湖")}${tool("district", "district", "周边街区")}</div>
        <div class="pickers">
          <button id="browse" aria-label="${campusCount} 处地点" aria-haspopup="dialog" aria-controls="directory">${icon("search")}${campusCount} 处地点</button>
          ${select("places", "重点建筑")}${select("topics", "专题定位")}
          <button id="gateBrowse" aria-haspopup="dialog" aria-controls="directory">${icon("gates")}校门索引</button>
        </div>
      </div>
      <div id="rail" role="group" aria-label="方向与图层">
        <button id="north" aria-label="朝北" title="朝北 · N"><svg viewBox="0 0 36 44" aria-hidden="true"><path d="M14 11V3l8 8V3"/><path d="M18 14 7 38l11-6z" fill="#b3462f" stroke="none"/><path d="M18 14 29 38l-11-6z" fill="currentColor" stroke="none"/></svg></button>
        ${tool("trees", "trees", "植被")}${tool("labels", "labels", "标注")}${tool("perimeter", "wall", "围墙")}
      </div>
      <div id="summary" class="panel">
       <strong id="count"></strong><p id="tip"></p>
      </div>
      <section id="detail" class="panel" hidden aria-labelledby="name">
        <div class="placeHeader"><div><small id="areaTitle"></small><h2 id="name"></h2></div>
          <button id="building-guide" hidden aria-haspopup="dialog" aria-label="楼层与入口">${icon("view")}楼层<span>与入口</span></button>
          ${round("close", "close", "取消选择")}</div>
        <p id="note"></p><p id="source"></p>
        <div id="angles"><button id="previous" aria-label="上一机位">‹</button><span id="angle"></span><select id="gateAngle" aria-label="校门机位" hidden><option value="0">机位 1</option><option value="1">机位 2</option><option value="2">机位 3</option></select><button id="next" aria-label="下一机位">›</button><button id="elevations" aria-haspopup="dialog" hidden>五视图</button></div>
        <div id="actions"><button id="focus" title="聚焦建筑">${icon("focus")}聚焦</button><button id="sheet" aria-haspopup="dialog">三视图</button><a id="gallery" hidden href="/?place=gallery${editionQuery}">走廊</a><a id="classroom" hidden href="/?place=classroom${editionQuery}">教室</a><a id="hallDoor" hidden></a><a id="middleDorm" hidden href="/?place=hall-dorm-middle${editionQuery}">中楼</a><a id="southDorm" hidden href="/?place=hall-dorm-south${editionQuery}">南楼</a><a id="studentDining" href="/?place=student-dining${editionQuery}" hidden>学生食堂</a><a id="staffDining" href="/?place=staff-dining${editionQuery}" hidden>教师食堂</a><a id="westDining" href="/?place=west-dining${editionQuery}" hidden>${westDiningName}</a><a id="enter">进入漫游 ${icon("arrow")}</a></div>
      </section>
      <div id="groundPicker" hidden>
        <i id="landingPin" aria-hidden="true"></i>
        <div id="landingMenu" role="group" aria-label="自选落点" aria-describedby="landingHint">
          <p id="landingHint" role="status">轻点调整落点，遇阻就近落脚</p>
          <div><a id="landHere">在此落脚</a><a id="flyHere">飞到附近</a>${round("cancelPoint", "close", "取消选点")}</div>
        </div>
      </div>
      <div id="zoom" class="panel"><button id="plus" aria-label="放大">+</button><button id="minus" aria-label="缩小">−</button></div>
      <div id="status" class="panel" role="status" hidden><span></span><button id="retry" hidden>重试</button></div>
      <button id="show" hidden>显示操作</button>
    </div>
    <footer><div><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="/map-data.json" download>地图数据</a></div>
    <span class="mouse">拖动旋转　右键平移　滚轮缩放　点空地选落点</span><span class="touch">单指旋转　双指缩放　点空地选落点</span><span id="scale"></span></footer>
    <dialog id="directory" aria-labelledby="directoryTitle">
      <div class="row"><h2 id="directoryTitle">地点索引</h2><button id="pointHere">${icon("labels")}自选落点</button>${round("close-directory", "close", "关闭索引")}</div>
      <div class="filters"><label>${icon("search")}<input type="search" id="search" aria-label="搜索地点、别名或区域" placeholder="搜索地点、别名或区域" enterkeyhint="search"></label>
      ${select("area", "全部区域")}${select("category", "全部类别")}</div>
      <div id="results" role="status"></div><div id="scenes"></div>
    </dialog>
    <dialog id="study" aria-labelledby="study-heading">
      <div class="row"><h2 id="study-heading"></h2>${round("close-study", "close", "关闭五视图")}</div>
      <div id="study-body"></div>
    </dialog>
    <dialog id="projection" aria-labelledby="drawingTitle">
      <div class="row"><h2 id="drawingTitle"></h2>${round("close-sheet", "close", "关闭三视图")}</div>
      <div class="sources"><button id="sculta">Sculta 正交三视图</button><button id="seedream">即梦 5.5 参考图</button></div>
      <div id="paper" class="sheet"></div><div class="row"><p id="caption"></p><a id="save-sheet" download>保存图稿</a></div>
    </dialog>
    <dialog id="guide" aria-labelledby="guideTitle">
      <div class="row"><h2 id="guideTitle">沙盘操作</h2>${round("close-guide", "close", "关闭说明")}</div>
      <dl>
        <dt>查看</dt><dd>拖动或单指旋转，右键或 Shift 拖动平移。滚轮、双指或 ＋ / − 缩放。</dd>
        <dt>落点</dt><dd>轻点空地或按 G，选「在此落脚」步行，或选「飞到附近」俯瞰。可再点别处或用方向键微调。遇到建筑或水面，会在附近寻找可站立的空地。Esc 取消。</dd>
        <dt>定位</dt><dd>点选楼宇、标注或搜索地点，切换机位后选择「进入漫游」。沙盘本身不会更改漫游存档。</dd>
        <dt>键盘</dt><dd>方向键旋转，Shift 加方向键平移。1 全校，2 俯视，3 屈子湖，4 周边街区。N 朝北，L 标注，T 植被，H 隐藏操作，/ 搜索，Esc 取消选择。</dd>
        <dt>周边</dt><dd>点「周边街区」或缩小沙盘，选择路名后可落地漫游。点「全校鸟瞰」回校。可搜索周边小区、楼号、街道和超市。</dd>
        <dt>资料</dt><dd>Sculta 模型依据地图轮廓制作。校外参考 Che 等的 3D-GloBFP、Wu 等的 CNBH，地面参考 GEDTM30。楼高、地坪为估算，立面含艺术复原。</dd>
      </dl>
      <div class="row"><a href="${whiteModelURL}">独立白模与高清导出 ↗</a><button id="hide-ui">隐藏操作</button></div>
    </dialog>`;
  document.body.append(mount);
  canvas.tabIndex = 0;
  canvas.setAttribute(
    "aria-label",
    "明德中学校园沙盘。拖动旋转，双指平移缩放，方向键调整视角。点空地或按 G 选择落点。",
  );
  el("stage").prepend(canvas);
  for (const l of buildings)
    el<HTMLSelectElement>("places").add(new Option(l.place.name, l.place.id));
  for (const topic of topics) el<HTMLSelectElement>("topics").add(new Option(topic.name, topic.id));
  for (const id of ["area", "category"] as const)
    for (const key of new Set(catalog.map((l) => l[id])))
      el<HTMLSelectElement>(id).add(new Option(key, key));
  for (const dialog of mount.querySelectorAll("dialog")) {
    dialog.querySelector<HTMLButtonElement>('.row button[id^="close-"]')!.onclick = () =>
      dialog.close();
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) {
        const box = dialog.getBoundingClientRect();
        if (
          e.clientX < box.left ||
          e.clientX > box.right ||
          e.clientY < box.top ||
          e.clientY > box.bottom
        )
          dialog.close();
      }
    });
  }
  return mount;
}
