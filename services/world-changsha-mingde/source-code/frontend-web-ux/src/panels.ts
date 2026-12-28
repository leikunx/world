import { editionQuery, whiteModelURL } from "./edition";
import { visitSchool } from "./school-walk";
import { icon } from "./icons";
import { places, type Place } from "./site";
import { type State, nearest } from "./navigation";
import { drawPlan } from "./plan";
import { el } from "./hud";
import { onSite } from "./district/extent";
interface Actions {
  route?: string | null;
  exit: (p?: Place, walk?: boolean) => void;
  challenge?: () => void;
  snap?: () => { url: string; name: string };
}
const format = (n: number) => String(n).padStart(2, "0");
const stopIndex = (p: Place) => format(places.indexOf(p) + 1);
export function panels(st: State, actions: Actions) {
  const modal = document.createElement("dialog");
  modal.id = "dialog";
  modal.setAttribute("aria-labelledby", "dialog-title");
  document.body.append(modal);
  function sheetUrl(id?: string, model = false) {
    const link = new URL(location.href);
    if (id) link.searchParams.set("sheet", id);
    else link.searchParams.delete("sheet");
    if (model) link.searchParams.set("source", "sculta");
    else if (link.searchParams.get("source") === "sculta") link.searchParams.delete("source");
    if (link.href !== location.href) history.replaceState(null, "", link);
  }
  function close(place?: Place, walk = false) {
    sheetUrl();
    modal.close();
    modal.replaceChildren();
    actions.exit(place, walk);
  }
  modal.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  modal.onclick = (e) => {
    if (e.target === modal) close();
  };
  function open(id: string, title: string, code: string, body: string) {
    modal.className = id;
    modal.innerHTML =
      '<article><div class="panel-title"><div><small>' +
      code +
      '</small><h2 id="dialog-title">' +
      title +
      '</h2></div><button id="close" aria-label="关闭">' +
      icon("close") +
      "</button></div>" +
      body +
      "</article>";
    el("close").onclick = () => close();
    if (!modal.open) modal.showModal();
    el("close").focus({ preventScroll: true });
    modal.scrollTop = 0;
  }
  function map(select = nearest(st)) {
    sheetUrl();
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1200;
    canvas.setAttribute("aria-label", "明德中学校园平面示意图");
    const ctx = canvas.getContext("2d")!;
    drawPlan(ctx, 3);
    const stations = places
      .map(
        (p) =>
          '<button data-id="' +
          p.id +
          '" aria-label="选择' +
          p.name +
          '"><span>' +
          stopIndex(p) +
          "</span>" +
          p.name +
          (st.visited.includes(p.id) ? icon("check") : "") +
          "</button>",
      )
      .join("");
    open(
      "atlas",
      "校园地图",
      "MINGDE　 /　已到访 " + st.visited.length + " · " + places.length,
      '<div class="spread"><div id="drawing"><div class="north">↑ 北</div></div><section><div class="stations">' +
        stations +
        `</div><div id="choice"></div></section></div><aside><a href="/sky-view?mode=sandbox${editionQuery}">全景沙盘 ↗</a> · <a href="/sky-view?mode=sandbox&view=district${editionQuery}">周边街区 ↗</a> · <a href="/?gate=south${editionQuery}">南门 ↗</a> · <a href="/?place=student-dining${editionQuery}">学生食堂 ↗</a> · <a href="/?place=staff-dining${editionQuery}">教师食堂 ↗</a> · <a href="/?place=market${editionQuery}">豹子岭生鲜超市 ↗</a> · <a href="/?place=gallery${editionQuery}">乐诚堂外廊 ↗</a> · <a href="/sky-view?mode=whitebox${editionQuery}">建筑白模 ↗</a> · <a href="${whiteModelURL}">白模鸟瞰 ↗</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="/map-data.json" download>地图数据</a> · 校园示意，仅供漫游</aside>`,
    );
    const directory = document.createElement("button");
    directory.id = "buildings";
    directory.innerHTML = icon("explore") + "楼栋导览";
    el("close").before(directory);
    directory.onclick = () => {
      open(
        "visits",
        "楼栋导览",
        "MINGDE　 /　选择入口",
        '<div id="building-list">正在展开楼栋…</div><div class="actions"><button id="return-map-list">返回地图</button></div>',
      );
      const list = el("building-list");
      el("return-map-list").onclick = () => map(select);
      void import("./visit")
        .then(({ directory }) => directory(list, close, onSite(st.x, st.z), st, actions.route))
        .catch(() => {
          list.textContent = "未能载入楼栋，请返回地图重试。";
        });
    };
    const drawing = el("drawing");
    drawing.prepend(canvas);
    for (const p of places) {
      const pin = document.createElement("button");
      pin.dataset.id = p.id;
      pin.textContent = stopIndex(p);
      pin.setAttribute("aria-label", "地图上的" + p.name);
      pin.title = p.name;
      pin.style.left = 50 + p.pin[0] / 4 + "%";
      pin.style.top = 50 + p.pin[2] / 4 + "%";
      drawing.append(pin);
    }
    const arrow = document.createElement("i");
    arrow.className = "here";
    arrow.style.left = 50 + st.x / 4 + "%";
    arrow.style.top = 50 + st.z / 4 + "%";
    arrow.style.transform = "translate(-50%,-50%) rotate(" + st.yaw + "rad)";
    const outside = !onSite(st.x, st.z);
    if (!outside) drawing.append(arrow);
    function choose(p: Place, reveal = false) {
      for (const btn of modal.querySelectorAll<HTMLButtonElement>("[data-id]")) {
        btn.setAttribute("aria-pressed", String(btn.dataset.id === p.id));
        btn.onclick = () => choose(places.find((t) => t.id === btn.dataset.id)!, true);
      }
      el("choice").innerHTML =
        "<h3>" +
        p.name +
        (p.sheet ? '<button id="study">' + icon("sheet") + "三视图</button>" : "") +
        "</h3><p>" +
        p.note +
        "</p>" +
        (p.id === "clock" || p.id === "garden"
          ? '<div class="school-links"><button id="passage">穿连廊</button><button id="stairs">走楼梯</button><button id="classroom">进教室</button></div>'
          : p.id === "walk"
            ? `<div class="school-links"><a href="/?place=academicians${editionQuery}">院士墙</a><a href="/?place=covered-walk${editionQuery}">从教室沿长廊走到食堂（一楼漫游） →</a></div>`
            : p.id === "lake"
              ? `<div class="school-links"><a href="/?place=chuci${editionQuery}">楚辞亭</a><a href="/?place=lake-walk${editionQuery}">过桥走石阶</a><a href="/?place=lake-ramp${editionQuery}">过桥走坡道</a></div>`
              : p.id === "gate"
                ? `<div class="school-links"><a href="/?place=book${editionQuery}">前坪书雕</a><a href="/?route=R20${editionQuery}">书雕、院士墙与楚辞亭 →</a></div>`
                : p.id === "track" || p.id === "gym"
                  ? '<div class="school-links"><button id="visit-court">篮球场</button><button id="visit-terrace">高台石阶</button></div>'
                  : "") +
        '<div class="actions"><button id="walk-to">' +
        icon("route") +
        '步行前往</button><button id="jump" class="primary">直接前往' +
        icon("next") +
        "</button></div>";
      for (const id of ["visit-court", "visit-terrace"]) {
        const btn = modal.querySelector<HTMLButtonElement>("#" + id);
        if (btn)
          btn.onclick = async () => {
            const m = await import("./field-plan");
            if (btn.isConnected) close(id === "visit-court" ? m.courtside : m.platform);
          };
      }
      for (const btn of modal.querySelectorAll<HTMLButtonElement>(
        ".school-links button:not([id^=visit-])",
      ))
        btn.onclick = () => close(visitSchool(btn.id));
      el("walk-to").hidden = outside;
      el("jump").onclick = () => close(p);
      el("walk-to").onclick = () => close(p, true);
      if (p.sheet) el("study").onclick = () => album(p);
      // Keep the full map at first open. After an explicit selection, move
      // only the dialog and only by the distance needed to reveal the actions.
      if (reveal) {
        const hidden =
          el("choice").getBoundingClientRect().bottom + 12 - modal.getBoundingClientRect().bottom;
        if (hidden > 0) modal.scrollTop += Math.ceil(hidden);
      }
    }
    choose(select);
  }
  function album(p: Place, model = new URL(location.href).searchParams.get("source") === "sculta") {
    sheetUrl(p.sheet, model);
    const caption = model
      ? "正面、左侧与屋顶取自同一模型，尺寸为估值。点图放大，拖动查看细节。"
      : "即梦 AI 生成的正面、侧面与背面供设计参考。点图放大，拖动查看细节。";
    open(
      "album",
      p.name + " · 三视图",
      model ? "模型投影　 /　 SCULTA" : "设计参考　 /　 SEEDREAM 5.5",
      '<div class="sheet"><span>正在加载图稿…</span></div><div class="tabs">' +
        places
          .filter((t) => t.sheet)
          .map(
            (t) =>
              '<button data-id="' +
              t.id +
              '" aria-pressed="' +
              (t === p) +
              '">' +
              t.name +
              "</button>",
          )
          .join("") +
        "</div><p>" +
        caption +
        '</p><div class="actions"><a id="save-sheet" hidden>保存图稿</a><button id="return-map">返回地图</button><button id="jump" class="primary">前往' +
        p.name +
        icon("next") +
        "</button></div>",
    );
    const toggle = document.createElement("div");
    toggle.className = "sheet-source";
    toggle.setAttribute("role", "group");
    toggle.setAttribute("aria-label", "选择图稿来源");
    toggle.innerHTML =
      '<button id="reference" aria-pressed="' +
      !model +
      '">即梦参考</button>' +
      '<button id="projection" aria-pressed="' +
      model +
      '">Sculta 模型</button>';
    el("close").before(toggle);
    const switchSource = (value: boolean) => {
      if (model === value) return;
      album(p, value);
      el(value ? "projection" : "reference").focus({ preventScroll: true });
    };
    el("reference").onclick = () => switchSource(false);
    el("projection").onclick = () => switchSource(true);
    for (const btn of modal.querySelectorAll<HTMLButtonElement>("[data-id]"))
      btn.onclick = () => album(places.find((q) => q.id === btn.dataset.id)!);
    el("return-map").onclick = () => map(p);
    el("jump").onclick = () => close(p);
    const frame = modal.querySelector<HTMLElement>(".sheet")!;
    async function load() {
      try {
        const { drawing, inspectSheet } = await import("./album");
        const url = await drawing((model ? "ortho-" : "") + p.sheet!);
        const img = new Image();
        img.alt = p.name + (model ? "正面、左侧和屋顶模型投影" : "正、侧、背立面设计参考");
        img.src = url;
        await img.decode();
        if (!frame.isConnected) return;
        frame.replaceChildren(img);
        const save = el("save-sheet") as HTMLAnchorElement;
        save.href = url;
        save.download = "明德中学-" + p.name + (model ? "-Sculta" : "") + "-三视图.webp";
        save.hidden = false;
        inspectSheet(frame, img, p.sheet!, model);
      } catch {
        frame.innerHTML = '<button id="retry">图稿加载失败 · 重试</button>';
        frame.querySelector("button")!.onclick = load;
      }
    }
    void load();
  }
  function collection() {
    open(
      "cards",
      "校园明信片",
      "明德漫游　 /　仅存于当前浏览器",
      '<div id="card-list">正在翻开明信片…</div><div class="actions"><button id="shoot-again">拍一张</button><button id="resume" class="primary">继续漫游</button></div>',
    );
    const list = el("card-list");
    el("shoot-again").onclick = () => photo();
    el("resume").onclick = () => close();
    void import("./postcards")
      .then((mod) => mod.showCards(list, (card) => photo(card)))
      .catch(() => {
        list.textContent = "无法读取本机相册。你仍可拍照后下载到设备。";
      });
  }
  function photo(saved?: import("./postcards").Postcard) {
    if (!actions.snap) return;
    const card = saved ?? { ...actions.snap(), dusk: st.dusk, id: Date.now() };
    const { url, name } = card;
    open(
      "postcard",
      "校园留影",
      "",
      '<img id="shot" alt="校园照片"><div class="actions">' +
        (saved
          ? '<button id="forget-card">移除</button><button id="all-cards">全部明信片</button>'
          : '<button id="resume">继续漫游</button><button id="save-card">收入明信片</button>') +
        '<a class="primary" id="download">保存照片 ' +
        icon("next") +
        "</a></div>",
    );
    modal.querySelector("small")!.textContent = name + "　/　" + (card.dusk ? "暮色" : "日光");
    const photo = el("shot") as HTMLImageElement;
    photo.src = url;
    const download = el("download") as HTMLAnchorElement;
    download.href = url;
    download.download = "明德中学-" + name + ".jpg";
    if (saved) {
      el("all-cards").onclick = collection;
      const remove = el("forget-card");
      remove.onclick = async () => {
        if (remove.dataset.confirm !== "true") {
          remove.dataset.confirm = "true";
          remove.textContent = "确认移除";
          return;
        }
        try {
          await (await import("./postcards")).removeCard(saved.id);
          if (photo.isConnected) collection();
        } catch {
          remove.textContent = "重试移除";
        }
      };
    } else {
      el("resume").onclick = () => close();
      const save = el("save-card") as HTMLButtonElement;
      save.onclick = async () => {
        save.disabled = true;
        try {
          await (await import("./postcards")).keep(card);
          save.textContent = "已收藏 · 查看";
          save.onclick = collection;
        } catch {
          save.textContent = "收藏失败 · 重试";
        } finally {
          save.disabled = false;
        }
      };
    }
  }
  function pause() {
    open(
      "pause-menu",
      "已暂停",
      "明德漫游　 /　已到访 " + st.visited.length + " · " + places.length,
      `<div class="menu-grid">
         <button id="pause-photo">${icon("camera")}校园留影</button>
         <button id="pause-help">${icon("help")}操作说明</button>
         <button id="pause-map">${icon("map")}校园地图</button>
         <button id="pause-home">${icon("home")}回到东门</button>
         <button id="challenge">${icon("timer")}东门计时跑</button>
         <button id="postcards">${icon("cards")}明信片</button>
         <a href="/sky-view?mode=sandbox${editionQuery}">${icon("explore")}全景沙盘 ↗</a>
         <a href="/sky-view?mode=whitebox${editionQuery}">${icon("sheet")}建筑白模 ↗</a>
       </div>
       <div class="actions"><button id="resume" class="primary">${icon("play")}继续漫游</button></div>`,
    );
    el("pause-photo").onclick = () => photo();
    el("challenge").onclick = () => {
      close();
      actions.challenge?.();
    };
    el("postcards").onclick = collection;
    el("pause-help").onclick = help;
    el("pause-map").onclick = () => map();
    el("pause-home").onclick = () => close(places[0]!);
    el("resume").onclick = () => close();
    el("resume").focus({ preventScroll: true });
  }
  function help() {
    open(
      "help",
      "漫游指南",
      "明德中学　 /　 书香路校区",
      `
  <p>点小地图选择景点或打开楼栋导览。步行到南门，按 E 或点门柱开关控制伸缩门。</p>
  <dl>
   <dt>移动与转向</dt><dd>W A S D 或摇杆移动。Shift 加速，手机可按住冲刺或轻点切换。拖动转向，Home 回正。</dd>
   <dt>进入教室</dt><dd>在地图选乐诚堂或教学内院。沿外廊进教室，两侧门都能通行。走上楼梯后，在平台转身接着走。</dd>
   <dt>视角与移动</dt><dd>V 切换第一、第三视角，C 回正。点击画面锁定鼠标，Esc 松开。空格跳跃。</dd>
   <dt>角色与皮肤</dt><dd>X 或衣服按钮切换长风机甲、蓝羽和白鹭。按 K 或点涂装名，在霜刃、曜金、潮汐之间切换。角色与涂装会分别保存。</dd>
   <dt>骑行与驾驶</dt><dd>平地上 B 骑行、E 驾驶，再按一次下车。A / D 转向，W / S 前进或倒车。南门附近 E 操作铁帘。</dd>
   <dt>课堂与球场</dt><dd>按 J 查看教室板书或四箴堂模拟展廊的木刻，用左右键切换。在室外球场或怀求体育馆靠近红队，按 J 投篮。</dd>
   <dt>自动漫游</dt><dd>在地图中打开「楼栋导览」可选校园路线及方向。按 G 暂停或继续。读完板书、木刻或投篮后，按 G 接着走。手动移动结束路线。</dd>
   <dt>飞行与鸟瞰</dt><dd>F 起降，E / Q 升降。R 鸟瞰。拖动旋转，点标注落地，点指南针复位。</dd>
   <dt>东门计时跑</dt><dd>从暂停菜单进入，或按 Y。回到东门，沿提示依次跑过各个打卡点。</dd>
   <dt>地图与留影</dt><dd>M 地图　L 光线　P 拍照　H 隐藏界面　Esc 返回</dd>
  </dl>
  <p class="fine">进度仅存在本机。校内地面海拔为遥感估计，楼高、部分外观及绿化为推定。<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL</a></p>
  <div class="actions"><button id="home">${icon("home")}回到东门</button><button id="sheets">${icon("sheet")}三视图</button><a class="primary" href="${whiteModelURL}">白模鸟瞰 ↗</a></div>`,
    );
    el("home").onclick = () => close(places[0]!);
    el("sheets").onclick = () => album(nearest(st).sheet ? nearest(st) : places[0]!);
  }
  return { map, photo, help, pause, album, dispose: () => modal.remove() };
}
