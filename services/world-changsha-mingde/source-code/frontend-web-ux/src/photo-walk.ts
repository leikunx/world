import * as T from "three";
import { campus } from "./campus";
import { lighting } from "./light";
import { surface } from "./navigation";
import { academicians, taibai, chuci, bars, ringTrees, shuren } from "./cultural-stops";
import { markCrowns } from "./photo-crowns";
import { spotsFor, retainSpot } from "./photo-spots";
import { findPlace } from "./site";
import { clockPlaqueFact, sizhenDoorFact, sizhenExhibitNote } from "./hall-interpretation";
import { clockPlaqueWalkHref, clockPlaqueLabel } from "./atlas/clock-plaque";
import {
  beforeStand,
  laterBend,
  edition,
  earlyBend,
  originalPlan,
  editionName,
  previousGround,
  editionQuery,
  returnToCampus,
} from "./edition";
import "./photo-walk.css";

// The central circle, pitch corners, curved lanes, stairs and stand provide
// the camera fit. The oblique includes a slight roll and a non-centred pitch.
function aerial(camera: T.PerspectiveCamera) {
  const az = 0.88604479,
    down = 0.326037406;
  const depth = 208.942481364,
    focal = 678.851928701;
  const right = new T.Vector3(Math.cos(az), 0, Math.sin(az));
  const up = new T.Vector3(
    Math.sin(az) * Math.sin(down),
    Math.cos(down),
    -Math.cos(az) * Math.sin(down),
  );
  const back = right.clone().cross(up);
  camera.position
    .set(-106.6, -2.845, -64.2)
    .addScaledVector(back, depth)
    .addScaledVector(right, (69.053845288 * depth) / focal)
    .addScaledVector(up, (37.359499176 * depth) / focal);
  camera.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, back));
  camera.rotateZ(-0.071482233);
  camera.fov = (360 / Math.PI) * Math.atan(266.5 / focal);
}

const lakeViews = [academicians, taibai, chuci];
const groveViews = [findPlace("lake")!, findPlace("gate")!];
const aerialPhoto = "https://www.tx1993.com/upload/system/16799027660_560157001679902766.jpg";
const historyMap = "https://livingatlas.arcgis.com/wayback/";
const anniversary = "https://v.youku.com/v_show/id_XNjk1NTMyMTI4.html";
const exerciseFilm = "https://v.youku.com/v_show/id_XNDg1MTkyNjc2.html";
const sportsMeet = "https://www.bilibili.com/video/av492086508/?t=2";

function lakeNote(id: string) {
  if (id === "academicians")
    return "校庆影像 8 分 48 秒起可见石基、铜浮雕和深色小传牌。右端题石刻着「院士摇篮」。人物、次序与小字仅作示意。";
  if (id === "taibai")
    return "校庆影像 9 分 05 秒起可见柱头小坐狮与栏板题字。对岸另有石狮，两者大小不同。栏板的位置和坐狮的数量为推定。";
  return "校庆影像 9 分 14 秒起可见双层飞檐、浅色柱身和红褐花格。门前楹联参考其他年份的照片与旧址记载。";
}
function groveNote(spot: string) {
  switch (spot) {
    case "east-bank":
      return "沿水边向西看，近处是北池和荷叶，对岸能看到楚辞亭和成德楼。东北角的树带依据历年影像估种。";
    case "pond-top":
      return "从上方看，树带在池水和书香路之间，最密的一段靠近东北角。点「走到地面」会站在东岸，面向北池。";
    case "east-wall":
      return "站在东门以南往外看，墙头上方能看到书香路两侧的树冠。田径场航拍里，楼顶挡住了部分枝叶，无法确定树高和株数。";
    default:
      return "从太白桥往北看，右侧的树带沿东岸延伸到成德楼。它可能是田径场航拍里两座楼之间的远景之一，树位和高度按影像估算。";
  }
}
function fieldNote(high: boolean) {
  if (!high && laterBend)
    return "2025 年运动会影像里，两道深色台沿顺着弯道延伸。前排是深色立杆，后排有两组浅色顶架。单双杠按校友记忆布置，分组和高度的现状仍待核实。";
  if (!high)
    return beforeStand
      ? "校庆短片 1 分 05 秒处可见紫色立柱、青色横杆、黄色双人健身器和三级台阶。西南角的位置依据校友记忆，排列与尺寸为推定，现状仍待核实。"
      : "西南角靠体育馆的一端是校友记忆中的单双杠。器材配色参考 2012 年校庆短片。后期航拍可见绿地，不能确认器材位置，现状仍待核实。";
  if (beforeStand)
    return "2012 年 8 月的影像中，西直道沿线还是一条绿带。这里按五段树影估种，南弯道标出两排 17 个树冠。只复原运动场这两处的早期布局。";
  if (earlyBend)
    return "2016 年 3 月，西侧已能看见蓝顶看台。南弯道仍保留 2012 年可见的两排树，一排沿弯道延伸，另一排斜向体育馆。树冠位置按影像估算。";
  return "近处四座树池沿围墙转弯，跑道和篮球场之间可数出 13 个树冠。航拍里可单独辨认的 65 个树冠逐个定位，8 处重叠林带和 10 处远景按轮廓估种，树高为推定。";
}
function hallNote(wide: boolean, westGallery: boolean) {
  if (earlyBend)
    return (
      "此版保留四箴堂旧展柜和模拟门廊，切换到「模拟展廊」可查看现状复原。" +
      sizhenDoorFact +
      clockPlaqueFact
    );
  if (previousGround)
    return (
      (westGallery
        ? "旧地面对照保留向西的七级台阶。新版从低台沿短坡走到西翼。"
        : "旧地面对照保留八级台阶。前坪实拍显示四箴堂入口较低，八级台阶拍自钟楼。") +
      sizhenDoorFact +
      clockPlaqueFact
    );
  if (westGallery) {
    const view = originalPlan
      ? "初版模型从三级台阶进入展廊。切换到「模拟展廊」，在同一位置向西看，比较地坪和出口。"
      : "在游戏里，右手是高窗，左手是木刻展墙。向西沿短坡下到旧翼。";
    return view + sizhenExhibitNote;
  }
  const view = originalPlan
    ? "初版模型保留了四箴堂原有的游戏入口，供同机位对照。"
    : wide
      ? "2019 年的合影中，四牌门廊在乐诚堂钟楼。前坪旧影中四箴堂北门的踏步较低。"
      : "从前坪登上浅灰三级台阶进入模拟木刻展廊。阶高和西侧坡道尺寸为估算。";
  return view + sizhenDoorFact + clockPlaqueFact;
}
function credits(key: string, wide: boolean) {
  const items: [string, string][] = [];
  if (key === "grove") {
    items.push([aerialPhoto, "田径场航拍原图"], [historyMap, "Esri · 历史影像"]);
  } else if (key === "lake" || key === "shuren") {
    if (key === "shuren")
      items.push(
        wide
          ? ["https://www.meipian.cn/29b8qm4k", "美篇 · 乐诚堂门廊合影"]
          : [
              "https://www.icswb.com/h/100104/20180116/520526.html",
              "长沙晚报 · 2018 年报道首图（乐诚堂）",
            ],
      );
    items.push([anniversary, "2013 年校庆影像"]);
  } else {
    if (key === "bars" && laterBend)
      items.push([
        "https://www.bilibili.com/video/BV1BQCQBDEqF/?t=87",
        "2025 年运动会 · 1 分 27 秒",
      ]);
    else if (key === "bars" && !originalPlan)
      items.push([exerciseFilm, "2012 年校庆短片 · 1 分 05 秒"]);
    if (key === "track" && !earlyBend) {
      items.push([
        "https://www.tx1993.com/news/5ecf180c67f74/p-the_second_sports_meeting_and_the_32nd_track_and_field_games_of_mingde_middle_school_ended_perfectly_on_the_track_of_tongxin.html",
        "同欣体育 · 2019 年报道第三图",
      ]);
      if (!originalPlan) items.push([aerialPhoto, "航拍原图"]);
    } else items.push([historyMap, "Esri · 历史影像"]);
    if (!originalPlan) {
      items.push([sportsMeet, "2023 年运动会"]);
      if (key === "bars")
        items.push(["https://www.hunantoday.cn/news/xhn/202511/30890404.html", "湖南日报"]);
    }
  }
  return items
    .map(
      ([url, title]) =>
        `<a class="photograph" target="_blank" rel="noreferrer" href="${url}">${title} ↗</a>`,
    )
    .join("");
}

export async function openPhoto(key: string) {
  const high = key === "track",
    hall = key === "shuren",
    grove = key === "grove",
    lake = key === "lake";
  const places = grove ? groveViews : lake ? lakeViews : [high ? ringTrees : hall ? shuren : bars];
  const views = places.flatMap((place) => spotsFor(place.id));
  const query = new URLSearchParams(location.search).get("spot");
  const shot = views.find((v) => v.id === query) ?? views[0]!;
  const stop = places.find((place) => spotsFor(place.id).includes(shot))!;
  const film = key === "bars" && beforeStand && shot.id === "film";
  const suffix = shot.id ? "&spot=" + shot.id : "";
  const wide = hall && shot.id === "portico",
    westGallery = hall && shot.id === "west-gallery",
    overhead = high && !shot.id;
  const subject = grove ? "林带" : lake ? "湖畔" : high ? "田径场" : hall ? "模拟门廊" : "西南角";
  const caption = lake
    ? "湖畔 · 院士墙"
    : high
      ? "田径场 · 西南角"
      : hall
        ? shuren.name
        : "西南角 · 单双杠";
  const title = shot.id ? subject + " · " + shot.label : caption;
  const fixed = lake || hall || grove;
  const oldGallery = hall && earlyBend;
  const version = grove ? "航拍复原" : lake ? "校庆复原" : "模拟展廊";
  const note = hall
    ? hallNote(wide, westGallery)
    : originalPlan
      ? "初版模型保留原来的植被和建筑布局，供同机位对照。它没有对应的实拍年份。"
      : grove
        ? groveNote(shot.id)
        : lake
          ? lakeNote(stop.id)
          : fieldNote(high);
  const modes = [
    ...(hall ? [["ground8", "旧地面对照"] as const] : []),
    ["", "航拍复原"],
    ["2012", "2012 西直道"],
    ["memory", "早期南弯道"],
    ["plan", "初版模型"],
  ] as const;
  const mode =
    previousGround && hall ? "ground8" : fixed && !originalPlan && !oldGallery ? "" : edition;
  const mark = overhead && !originalPlan;
  const canvas = document.getElementById("world") as HTMLCanvasElement;
  const low = matchMedia("(pointer:coarse)").matches;
  const aspect = overhead ? 800 / 533 : wide ? 750 / 563 : hall && !shot.id ? 1 : 16 / 9;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const [fov, near, far] = shot.lens ?? [film ? 42 : wide ? 47.5 : 57, 0.12, 1070];
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(fov, aspect, near, far);
  const [x, z, heading, pitch, rise = 0] = shot.pose ?? [stop.x, stop.z, stop.heading, stop.pitch];
  const flying = overhead || rise > 0;
  if (overhead) aerial(camera);
  else {
    camera.position.set(x, (rise ? 0.12 + rise : surface(x, z)) + 1.7, z);
    camera.rotation.set(T.MathUtils.degToRad(pitch), -T.MathUtils.degToRad(heading), 0, "YXZ");
  }
  camera.updateProjectionMatrix();
  const lights = lighting(scene, low);
  // Like the walk, present once more when the lake's mirror finishes
  // compiling. A still view needs no persistent animation loop.
  let redraw: (() => void) | undefined;
  const site = campus(scene, renderer, camera, low, () => redraw?.());
  await site.base();
  // These fixed views look across the school boundary. They need the
  // actual street trees but never the playing field, even above the pond.
  if (grove) await Promise.all([site.surroundings(), stop.zone && site.load(stop.zone)]);
  else await site.required(x, z, flying, overhead ? 72 : rise);
  site.overview(false);
  lights.set(false);
  site.rooms(x, z, 0, !flying, false);
  lights.shadows(x, z, overhead || rise > 39, true);
  if (overhead) lights.afternoon();
  if (beforeStand && key === "bars" && !retainSpot(shot, "")) lights.winterLight();
  site.dusk(false);
  // Queue the programs before building the controls and painting labels.
  renderer.compile(scene, camera);
  const main = document.createElement("main");
  main.className = "study";
  main.innerHTML = `
    <header><a href="${returnToCampus}"><span aria-hidden="true">‹ </span>明德漫游</a>
      <nav aria-label="对照地点">${[
        ["track", "田径场"],
        ["bars", "单双杠"],
        ["shuren", "四箴堂"],
        ["lake", "湖畔"],
        ["grove", "林带"],
      ]
        .map(
          ([id, name]) =>
            `<a href="/?study=${id}${editionQuery}" ${key === id ? 'aria-current="page"' : ""}>${name}</a>`,
        )
        .join("")}</nav>
    </header>
    <figure>
      <nav class="angles" aria-label="选择视角">${key === "bars" && !beforeStand ? '<a href="/?study=bars&spot=film&edition=2012">2012 校庆镜头</a>' : ""}${views.map((s) => `<a href="/?study=${key}${s.id ? "&spot=" + s.id : ""}${editionQuery}" ${shot === s ? 'aria-current="page"' : ""}>${hall && !s.id ? "四箴堂北门" : s.label}</a>`).join("")}</nav>
      <div class="photo-field"><div class="print"></div></div>
      <div class="toolbar">
        <nav aria-label="场景版本">${modes
          .filter(
            ([v]) =>
              !fixed || !v || v === "plan" || v === "ground8" || (oldGallery && v === edition),
          )
          .map(
            ([v, name]) =>
              `<a href="/?study=${key}${retainSpot(shot, v) ? suffix : ""}${v === "ground8" ? "&ground=8" : v ? "&edition=" + v : ""}" ${v === mode ? 'aria-current="page"' : ""}>${oldGallery && v === edition ? "旧展柜对照" : fixed && !v ? version : name}</a>`,
          )
          .join("")}</nav>
        <div class="tools">${mark ? '<button type="button" id="crowns"></button>' : ""}<button type="button" id="zoom" aria-pressed="false">放大细看</button></div>
      </div>
      <figcaption><div><small>长沙市明德中学　／　${oldGallery ? "旧展柜对照" : fixed && !originalPlan && !previousGround ? version : editionName}</small>
       <h1>${title}</h1><p>${note}</p>
       ${hall ? `<a class="location-link" href="${clockPlaqueWalkHref}">${clockPlaqueLabel(edition)} →</a>` : ""}
       ${credits(key, wide)}</div>
       <a class="walk-in" href="/?place=${stop.id}&view=first${editionQuery}${suffix}">${rise ? "走到地面" : "走进画面"} <span aria-hidden="true">→</span></a>
      </figcaption>
    </figure><footer>三维复原　·　<a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">© OpenStreetMap contributors</a></footer>`;
  document.body.append(main);
  const wrap = main.querySelector<HTMLElement>(".photo-field")!;
  const print = main.querySelector<HTMLElement>(".print")!;
  print.append(canvas);
  canvas.setAttribute("aria-label", title);
  const nav = main.querySelector<HTMLElement>(".angles")!;
  const selected = nav.querySelector<HTMLElement>("[aria-current]")!;
  if (selected.offsetLeft + selected.offsetWidth > nav.clientWidth)
    nav.scrollLeft = selected.offsetLeft - (nav.clientWidth - selected.offsetWidth) / 2;
  canvas.dataset.spot = shot.id;
  canvas.dataset.aspect = overhead ? "aerial" : wide ? "wide" : aspect === 1 ? "square" : "ground";
  canvas.dataset.edition = previousGround ? "ground8" : edition || "photo";
  canvas.dataset.study = key;
  document.title = (shot.id ? shot.label : caption) + " · 明德漫游";
  const centerCrown = mark
    ? markCrowns(
        print,
        camera,
        main.querySelector<HTMLButtonElement>("#crowns")!,
        main.querySelector<HTMLAnchorElement>(".walk-in")!,
      )
    : undefined;
  const zoom = main.querySelector<HTMLButtonElement>("#zoom")!;
  let enlarged = false;
  function draw() {
    const width = Math.max(
      1,
      Math.min(wrap.clientWidth, wrap.clientHeight * aspect) * (enlarged ? 2.25 : 1),
    );
    const ratio = Math.min(devicePixelRatio, 2, (low ? 1800 : 2560) / width);
    renderer.setSize(Math.round(width * ratio), Math.round((width * ratio) / aspect), false);
    print.style.width = width + "px";
    print.style.height = width / aspect + "px";
    renderer.shadowMap.needsUpdate = true;
    site.tick(0, false, camera, false);
    renderer.render(scene, camera);
  }
  function magnify(cx = 0.5, cy = 0.5) {
    enlarged = !enlarged;
    wrap.classList.toggle("large", enlarged);
    zoom.setAttribute("aria-pressed", String(enlarged));
    zoom.textContent = enlarged ? "还原全景" : "放大细看";
    draw();
    if (enlarged && centerCrown?.()) return;
    wrap.scrollTo(
      Math.max(0, cx * print.offsetWidth - wrap.clientWidth / 2),
      Math.max(0, cy * print.offsetHeight - wrap.clientHeight / 2),
    );
  }
  zoom.onclick = () => magnify();
  canvas.onclick = (e) => magnify(e.offsetX / canvas.clientWidth, e.offsetY / canvas.clientHeight);
  redraw = draw;
  draw();
  new ResizeObserver(() => {
    draw();
    if (enlarged) centerCrown?.();
  }).observe(wrap);
  canvas.addEventListener("webglcontextrestored", draw);
  document.getElementById("boot")?.remove();
  performance.mark("mingde-interactive");
}
