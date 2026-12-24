import {landCover,forestFloor} from "./land-cover";
import {entrance as baminEntrance} from "./bamin";
import {download} from "./model-parts";
declare const CAMPUS_PARTS:string[];
﻿import {stadium} from "./stadium";
import {library} from "./library";
import { entrance } from "./entrance";
import { grove } from "./grove";
import { startTelemetry } from "@libraries/telemetry";
declare const BENCH_PARTS: string[];
import { courts } from "./courts";
import { linJican } from "./lin-jican";
import { musicStage } from "./music-stage";
import { landmarkDetails } from "./landmark-details";
import { eastBank, lakeside } from "./lakeside";
import { finish, surfaceDetail } from "./materials";
import { gradeCampus } from "./terrain";
import { elevation } from "./elevation";
import sites from "./sites.json";
import { extendCampus, districts, plantCampus } from "./extension";
import { Sky } from "three/addons/objects/Sky.js";
import { nearPlane, overviewScale, farPlane } from "./camera-depth";
import { createTourView } from "./tour-view";
import { TourClock } from "./tour-clock";
import { setupPlay } from "./play";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";


const status = document.querySelector("#status");
async function init() {
  const renderer = new T.WebGLRenderer({ antialias: true });
  document.body.prepend(renderer.domElement);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  const scene = new T.Scene();
  scene.background = new T.Color(0xe0efe9);
  scene.fog = new T.FogExp2(0xe0efe9, 0.000065);
  const camera = new T.PerspectiveCamera(44, 1, 1.9, farPlane);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.maxPolarAngle = 1.48;
  controls.minDistance = 14;
  controls.maxDistance = 7900;
  const sun = new T.DirectionalLight(0xfff1d9, 3.05);
  sun.position.set(-350, 600, 250);
  scene.add(sun, new T.HemisphereLight(0xfffef4, 0xc0cbdc, 1.58));
  const sky = new Sky();
  sky.scale.setScalar(2500);
  const atmosphere = sky.material.uniforms;
  atmosphere.sunPosition.value.copy(sun.position).normalize();
  atmosphere.turbidity.value = 4;
  atmosphere.rayleigh.value = 1.6;
  sky.material.fragmentShader = sky.material.fragmentShader.replace(
    "#include <tonemapping_fragment>",
    "gl_FragColor.rgb = 1.0 - exp(-gl_FragColor.rgb * 0.36);",
  );
  scene.add(sky);
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -560, right: 980, top: 560, bottom: -560, far: 1800 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.32;
  sun.shadow.bias = -0.00065;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const model = (await new GLTFLoader().parseAsync(await download(CAMPUS_PARTS),"")).scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.material.flatShading = !o.geometry.attributes.normal;
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  linJican(model);
  eastBank(model);
  const displayContours = gradeCampus(model);
  const contours = document.querySelector<HTMLButtonElement>("#contours")!;
  contours.onclick = () => {
    const enabled = contours.getAttribute("aria-pressed") !== "true";
    contours.setAttribute("aria-pressed", String(enabled));
    document.querySelector<HTMLElement>("#reliefKey")!.hidden = !enabled;
    draw();
  };
  stadium(model);
  courts(model);
  lakeside(model);
  const stage = musicStage(model);
  const details = landmarkDetails(scene);
  extendCampus(model);
  await library(model,scene);
  entrance(scene,model);
  landCover(model);
  grove(scene, model);
  const surfaces = surfaceDetail();
  const bark = await finish(model, undefined, surfaces.upgrades);
  const loadForest=forestFloor(model);
  plantCampus(scene);
  scene.traverse((o)=>{
    if(o.name!=="CampusBark"||!(o instanceof T.Mesh)||!bark)return;
    o.material=bark;
    const uv=o.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*3);
  });
  scene.add(model);
  const bench = (await new GLTFLoader().parseAsync(await download(BENCH_PARTS), "")).scene;
  bench.traverse((part) => {
    if (!part.isMesh) return;
    part.material = new T.MeshStandardMaterial({
      color: /seat|back/.test(part.name) ? 0x905637 : 0x484f51,
      roughness: 0.72,
    });
    part.castShadow = part.receiveShadow = true;
  });
  for (const side of [-1, 1]) {
    const seat = bench.clone();
    const x = -50 + side * 5;
    const hit = new T.Raycaster(
      new T.Vector3(x, elevation(x, 343) + 4, 343),
      new T.Vector3(0, -1, 0),
    ).intersectObject(model, true)[0];
    if (!hit) continue;
    seat.position.copy(hit.point);
    seat.rotation.y = (-side * Math.PI) / 2;
    scene.add(seat);
  }
  renderer.shadowMap.needsUpdate = true;
  const v = (x, y, h = 0) =>
    new T.Vector3((x - 500) / 2, h + elevation((x - 500) / 2, (y - 800) / 2), (y - 800) / 2);
  const views = [
    ["全景", new T.Vector3(-210, 0, -365), new T.Vector3(0, 2460, 1390)],
    ["南门", v(400, 1410, 8), new T.Vector3(16, 52, 118)],
    ["德旺图书馆", v(366, 978, 21), new T.Vector3(-80, 110, 155)],
    ["湖岸", v(580, 565), new T.Vector3(115, 135, 92)],
    ["航空航天学院", v(270, 305, 10), new T.Vector3(8, 78, 142)],

    ["小巨蛋 · 学生广场", v(802, 402, 4), new T.Vector3(65, 68, 81)],
    ["金泉楼", v(1146, 647, 12), new T.Vector3(72, 125, 150)],
    ["和木楼", v(1500, 680, 12), new T.Vector3(-70, 135, 180)],
    ["希平楼", v(1525, 959, 12), new T.Vector3(70, 124, 152)],
    ["运动场", v(1824, 220), new T.Vector3(-35, 254, 167)],
    ["南存钿楼", v(1750, 1199, 15), new T.Vector3(-35, 115, 187)],
    ["东门", v(1930, 484, 8), new T.Vector3(110, 62, 25)],
  ];
  views.push(["南门台阶", v(366, 1165, 2), new T.Vector3(12, 18, 58)]);
  for (const [name, x, z] of districts)
    views.push([name, new T.Vector3(x, 10 + elevation(x, z), z), name === "八闽园" ? new T.Vector3(45,890,263) : name === "西南山地" ? new T.Vector3(268, 83, 136) : new T.Vector3(60, 235, 230)]);
  views.push(["八闽园入口",new T.Vector3(baminEntrance[0],elevation(...baminEntrance)+3,baminEntrance[1]),new T.Vector3(-13,2.3,11.5)]);
  views.push(["爱秋馆正门",new T.Vector3(-142,elevation(-142,-570)+10,-517),new T.Vector3(-17,8,75)]);
  views.push(["爱秋馆曲檐",new T.Vector3(-142,elevation(-142,-570)+10,-570),new T.Vector3(-134,42,85)]);
  views.push(["学生活动中心",new T.Vector3(358,elevation(358,-311)+8,-311),new T.Vector3(-102,30,34)]);
  views.push(["林积灿楼屋面",new T.Vector3(358,elevation(358,-311)+7,-311),new T.Vector3(-72,87,97)]);
  views.push(["游泳馆正门",new T.Vector3(-10,elevation(0,-562)+8,-492),new T.Vector3(0,-3,28)]);
  views.push(["游泳馆屋盖",new T.Vector3(0,elevation(0,-562)+8,-562),new T.Vector3(100,74,151)]);
  views.push(["群贤北路桥",new T.Vector3(183,15,-500),new T.Vector3(15,8,72)]);
  views.push(["北侧水口",new T.Vector3(147,16,-660),new T.Vector3(-5,25,-45)]);
  views.push(["广场北桥",new T.Vector3(214,15,-301),new T.Vector3(6,7,-65)]);
  views.push(["进入德旺图书馆",new T.Vector3(),new T.Vector3()],["进入爱秋体育馆",new T.Vector3(),new T.Vector3()]);
  const walks:Record<string,number[]>={"中部林间步道":[-350,-370,1.38],"南安宿舍步行":[486,-603,-1.57],"德旺湖滨步行":[-78,-20,0],"西区林荫道":[-481,-292,0]};
  for(const [name,[x,z]] of Object.entries(walks))views.push([name,new T.Vector3(x,16,z),new T.Vector3(0,5,18)]);
  views.push(["坤銮楼庭院",new T.Vector3(69,24,82),new T.Vector3(-73,93,106)]);
  views.push(["德旺湖滨广场",new T.Vector3(-78,15,-30),new T.Vector3(-19,40,-62)]);
  views.push(["教学楼间广场",new T.Vector3(123,15,76),new T.Vector3(7,31,-72)]);
  views.push(["湖畔漫步",new T.Vector3(220,15,-98.75),new T.Vector3(0,4,16)]);
  views.push(["芙蓉湖木栈道",new T.Vector3(242,15,-112),new T.Vector3(-29,11,24)]);
  views.push(["芙蓉湖桥",new T.Vector3(50,15,-92),new T.Vector3(-72,6,5)]);
  views.push(["竞丰前广场",new T.Vector3(493,26,-509),new T.Vector3(-45,10,1)]);
  views.push(["竞丰与一期综合楼",new T.Vector3(490,24,-478),new T.Vector3(-113,86,52)]);
  views.push(["竞丰二楼连通处",new T.Vector3(494,26,-467),new T.Vector3(-28,17,-6)]);
  views.push(["芙蓉上坡",new T.Vector3(418,20,-447),new T.Vector3(-35,36,75)]);
  views.push(["厦大天文台",new T.Vector3(-466,elevation(-466,-104)+7,-104),new T.Vector3(2,3,39)]);
  views.push(["丰庭路口",new T.Vector3(-952,27,-239),new T.Vector3(-38,91,91)]);
  views.push(["南强西路弯道",new T.Vector3(-946,29,-427),new T.Vector3(-99,90,55)]);
  views.push(["芙蓉上坡路",new T.Vector3(416,elevation(416,-441)+1,-441),new T.Vector3(-12,10,36)]);
  views.push(["教学区人行道",new T.Vector3(1,elevation(1,125)+1,125),new T.Vector3(13,7,23)]);
  views.push(["宿舍区小径",new T.Vector3(-765,elevation(-765,-350)+1,-350),new T.Vector3(-42,52,65)]);
  views.push(["东门路口",new T.Vector3(701,elevation(701,-158)+1,-158),new T.Vector3(-48,37,19)]);
  views.push(["二期田径场",new T.Vector3(-933,27,-349),new T.Vector3(-142,147,0)]);
  views.push(["二期篮球场",new T.Vector3(-901,32,-470),new T.Vector3(-46,77,59)]);
  views.push(["网球与排球场",new T.Vector3(514,17,-351),new T.Vector3(-69,121,105)]);
  views.push(["二期场地高差",new T.Vector3(-919,30,-441),new T.Vector3(-40,16,39)]);
  let frame;
  const tour = document.querySelector<HTMLButtonElement>("#tour")!;
  const exitTour = document.querySelector<HTMLButtonElement>("#exitTour")!;
  const savedPosition = new T.Vector3();
  const savedTarget = new T.Vector3();
  let savedPlace: Element | null = null;
  const tourLabel = tour.textContent;
  const clock = new TourClock();
  let tourState: "idle" | "running" | "paused" = "idle";
  const nav = document.querySelector("nav");
  scene.add(sun.target);
  let reflect:((near:boolean)=>void)|undefined;
  let loadingWater=false;
  const lightOffset = sun.position.clone();
  let roomScene:T.Scene|null=null;
  function draw() {
    if(roomScene){camera.near=.045;camera.far=180;camera.updateProjectionMatrix();renderer.render(roomScene,camera);return;}
    const near = document.body.classList.contains("playing");
    const radius = near ? 105 : 1500;
    const center = near ? camera.position : new T.Vector3(-210, 0, -380);
    if (sun.shadow.camera.right !== radius || sun.target.position.distanceTo(center) > 38) {
      sun.target.position.copy(center);
      sun.position.copy(center).addScaledVector(lightOffset, near ? 1 : 3);
      Object.assign(sun.shadow.camera, {
        left: -radius,
        right: radius,
        top: radius,
        bottom: -radius,
        far: near ? 1200 : 4600,
      });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.bias = near ? -0.00006 : -0.00055;
      sun.shadow.normalBias = near ? 0.07 : 0.6;
      renderer.shadowMap.needsUpdate = true;
    }
    displayContours(
      contours.getAttribute("aria-pressed") === "true" &&
        !document.body.classList.contains("playing"),
    );
    camera.near = nearPlane(camera.position.y - elevation(camera.position.x, camera.position.z));
    camera.far = Math.max(farPlane, camera.position.length() + 2700);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    const {x,y,z}=camera.position;
    const closeToLake=y<44&&y>13.65&&x>-270&&x<365&&z<28&&z>-495;
    if(closeToLake&&!loadingWater){
      loadingWater=true;
      import("./lake-view").then(async ({ lakeView, timberMaterial }) => {
        if (renderer.extensions.has("EXT_color_buffer_float")) reflect = lakeView(model, sun);
        draw();
        await timberMaterial(model);
        draw();
      }).catch(console.warn);
    }
    loadForest(camera.position).then(changed=>{if(changed)draw()}).catch(console.warn);
    reflect?.(closeToLake);
    if (document.body.dataset.ready) {
      camera.updateMatrixWorld();
      surfaces.update(near || camera.position.y < 220, draw);
      stage(camera, draw);
      details(camera, draw);
    }
    renderer.render(scene, camera);
  }
  const white = document.querySelector<HTMLButtonElement>("#whiteModel")!;
  const atrium = document.querySelector<HTMLButtonElement>("#atrium")!;
  const libraryWalk = document.querySelector<HTMLButtonElement>("#libraryWalk")!;
  libraryWalk.onclick = () => exitPlay.libraryWalk();
  const priorPosition = new T.Vector3(), priorTarget = new T.Vector3();
  function leaveAtrium() {
    if (atrium.getAttribute("aria-pressed") !== "true") return;
    controls.maxPolarAngle = 1.48;
    camera.fov = 44;
    camera.updateProjectionMatrix();
    camera.position.copy(priorPosition);
    controls.target.copy(priorTarget);
    atrium.setAttribute("aria-pressed","false");
    document.body.classList.remove("atrium-view");
    atrium.textContent = "仰看穹顶";
    controls.update();
  }
  atrium.onclick = () => {
    if (atrium.getAttribute("aria-pressed") === "true") {
      leaveAtrium();
      return;
    }
    priorPosition.copy(camera.position);
    priorTarget.copy(controls.target);
    controls.maxPolarAngle = Math.PI;
    controls.target.copy(building.position);
    controls.target.y += 41;
    camera.position.copy(building.position);
    camera.position.y += 7;
    camera.fov = Math.max(62, 2 * Math.atan(0.56 / camera.aspect) * 180 / Math.PI);
    camera.updateProjectionMatrix();
    camera.position.z += 0.01;
    atrium.setAttribute("aria-pressed","true");
    document.body.classList.add("atrium-view");
    atrium.textContent = "返回外景";
    controls.update();
    draw();
  };
  const building = model.getObjectByName("XA02_Dewang")!;

  const originals = building.children.map(o => (o as T.Mesh).material);
  const chalk = new T.MeshStandardMaterial({color:0xeee9df,side:T.DoubleSide});
  function showWhite(on: boolean) {
    building.children.forEach((o,i) => {
      if (!(o instanceof T.Mesh) || /486578|9fc6df|595552/.test(o.name)) return;
      o.material = on ? chalk : originals[i];
    });
    white.setAttribute("aria-pressed", String(on));
    white.textContent = on ? "恢复材质" : "查看 V4 白模";
  }
  white.onclick = () => {
    showWhite(white.getAttribute("aria-pressed") !== "true");
    draw();
  };
  const exitPlay = setupPlay(
    model,
    camera,
    controls,
    renderer.domElement,
    draw,
    stop,
    focus,
    status,
    (s:T.Scene|null)=>{roomScene=s},
  );
  function stop() {

    leaveAtrium();
    libraryWalk.hidden = white.hidden = atrium.hidden = true;
    showWhite(false);
    tourState = "idle";
    clock.reset();
    exitTour.hidden = true;
    tour.textContent = tourLabel;
    exitPlay();
    cancelAnimationFrame(frame);
    controls.enabled = true;
    status.textContent = "拖动旋转 · 滚轮或双指缩放";
  }
  let autoOverview = false;
  let savedOverview = false;
  // A tap starts an orbit gesture without moving the camera.
  let interacting = false;
  controls.addEventListener("start", () => {
    interacting = true;
  });
  controls.addEventListener("end", () => {
    interacting = false;
  });
  function focus(i) {
    sitePicker.value = "";
    visit.disabled = true;
    autoOverview = i === 0;
    stop();
    if(views[i][0]==="进入德旺图书馆")return exitPlay.indoor("library");
    if(views[i][0]==="进入爱秋体育馆")return exitPlay.indoor("arena");
    const walk=walks[views[i][0]];
    if(walk)return exitPlay.walkAt(walk[0],walk[1],walk[2]);
    if(views[i][0]==='湖畔漫步')return exitPlay.shoreWalk();
    const [, target, offset] = views[i];
    libraryWalk.hidden = white.hidden = atrium.hidden = views[i][0] !== "德旺图书馆";
    controls.target.copy(target);
    if (autoOverview) fitOverview();
    else if (views[i][0] === "游泳馆正门" && camera.aspect < .75)
      camera.position.copy(target).add(new T.Vector3(0,-3,45));
    else if (views[i][0] === "厦大天文台") camera.position.copy(offset).multiplyScalar(Math.max(1.15, 1.14*innerHeight/innerWidth)).add(target);
    else camera.position.copy(offset).add(target);
    controls.update();
    [...nav.children].forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    draw();
  }
  views.forEach(([name], i) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.onclick = () => focus(i);
    nav.append(button);
  });
  const sitePicker = document.querySelector<HTMLSelectElement>("#site")!;
  const visit = document.querySelector<HTMLButtonElement>("#visit")!;
  const sorted = [...sites].sort(
    (a, b) => a.name.localeCompare(b.name, "zh-CN", { numeric: true }) || a.z - b.z,
  );
  sorted.forEach((site, i) => {
    const label =
      (site.id === 383107 ? "一期综合楼" : site.id === 383144 ? "爱秋体育馆（综合体育馆）" :
        site.id === 383146 ? "映雪1（学生社区服务站）" : site.name) +
      (sorted[i - 1]?.id === site.id ? "（南）" : sorted[i + 1]?.id === site.id ? "（北）" : "");
    sitePicker.add(new Option(label, String(i)));
  });
  sitePicker.onchange = () => {
    if (!sitePicker.value) {
      focus(0);
      return;
    }
    const t = sorted[Number(sitePicker.value)];
    stop();
    libraryWalk.hidden = white.hidden = atrium.hidden = t.name !== "德旺图书馆";
    autoOverview = false;
    for (const button of nav.children) button.setAttribute("aria-pressed", "false");
    const ground = elevation(t.x, t.z);
    controls.target.set(t.x, 12 + ground, t.z);
    const span = Math.max(75, t.w, t.d) * Math.max(1, 0.78 / camera.aspect);
    camera.position.set(t.x + span * 0.35, ground + span * 0.86, t.z + span * 1.42);
    if(t.id===383106){
      controls.target.set(358,elevation(358,-311)+8,-311);
      camera.position.copy(controls.target).add(new T.Vector3(-95,29,32).multiplyScalar(Math.min(2.8,Math.max(1,1.21/camera.aspect))));
    }
    if(t.id===384285){
      controls.target.set(t.x,ground+7,t.z);
      camera.position.set(t.x+16,ground+19,t.z+Math.max(42,48*innerHeight/innerWidth));
    }
    if(t.id===384276){controls.target.z+=36;camera.position.set(t.x+span*.06,ground+span*1.77,t.z+36+span*.57);}
    controls.update();
    status.textContent =
      sitePicker.selectedOptions[0].textContent + " · 地面海拔约 " + Math.round(ground) + " 米";
    visit.disabled = false;
    visit.onclick = () => exitPlay.visit(t.x, t.z);
    draw();
  };
  const updateView = createTourView(v);
  function restoreView() {
    if (tourState === "idle") return;
    stop();
    autoOverview = savedOverview;
    camera.position.copy(savedPosition);
    if (autoOverview) fitOverview();
    controls.target.copy(savedTarget);
    savedPlace?.setAttribute("aria-pressed", "true");
    controls.update();
    draw();
    tour.focus({ preventScroll: true });
  }
  exitTour.onclick = restoreView;
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.repeat) restoreView();
  });
  tour.onclick = () => {
    if (tourState === "running") {
      cancelAnimationFrame(frame);
      tourState = "paused";
      tour.textContent = "▷ 继续漫游";
      status.textContent = "已暂停 · " + Math.round(clock.progress * 100) + "%";
      return;
    }
    if (tourState === "idle") {
      stop();
      savedOverview = autoOverview;
      autoOverview = false;
      savedPosition.copy(camera.position);
      savedTarget.copy(controls.target);
      savedPlace = nav.querySelector('[aria-pressed="true"]');
      exitTour.hidden = false;
    }
    tourState = "running";
    tour.textContent = "Ⅱ 暂停漫游";
    controls.enabled = false;
    for (const b of nav.children) b.setAttribute("aria-pressed", "false");
    const now = performance.now();
    clock.resume(now);
    function tick(now) {
      const t = clock.advance(now);

      updateView(t, camera.position, controls.target);
      camera.lookAt(controls.target);
      draw();
      status.textContent = "路线预览 " + Math.round(100 * t) + "% · 再次点击暂停";
      if (t < 1) frame = requestAnimationFrame(tick);
      else stop();
    }
    tick(now);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && tourState === "running") tour.click();
  });
  function fitOverview() {
    const [, target, offset] = views[0];
    camera.position.copy(offset).multiplyScalar(overviewScale(camera.aspect)).add(target);
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    if (autoOverview && controls.enabled) {
      fitOverview();
      controls.update();
    }
    camera.updateProjectionMatrix();
    draw();
  }
  window.addEventListener("resize", resize);
  controls.addEventListener("change", () => {
    if (interacting) autoOverview = false;
    draw();
  });
  resize();
  focus(0);
  for (const button of document.querySelectorAll<HTMLButtonElement>("#start, #tour"))
    button.disabled = false;
  if (location.hostname === "127.0.0.1" && location.search.includes("audit=1"))
    Object.assign(window, { captureGrid: (await import("./capture")).capture(renderer, scene, sky) });
  document.body.dataset.ready = "true";
  surfaces.warm();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) draw();
  });
  startTelemetry("xmu-xiangan", ["/", "/campus", "/sky-view", "/sky_view"]);
}
init().catch((error) => {
  status.textContent = "加载失败，请检查 WebGL 2 和模型文件";
  console.error(error);
});
