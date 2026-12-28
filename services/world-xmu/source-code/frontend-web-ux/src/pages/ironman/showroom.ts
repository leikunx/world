import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ironMan, type ArmorMotion } from "../home/ironman";
import { reflection } from "../home/ironman-surface";
import { glance, flightPitch, compose, shotAt } from "./replay";
import { armorFps } from "../home/ironman-motion";

import stage from "./stage.html?raw";
import "./showroom.css";

document.body.innerHTML = stage;
const $ = <E extends Element = HTMLElement>(selector: string) =>
  document.querySelector<E>(selector)!;
const all = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
const canvas = $<HTMLCanvasElement>("canvas");
const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const scene = new T.Scene();
scene.environment = reflection();
scene.environmentIntensity = 1.18;
const camera = new T.PerspectiveCamera(29, 1, 0.018, 48);
const orbit = new OrbitControls(camera, canvas);
orbit.enableDamping = true;
orbit.dampingFactor = 0.12;
orbit.autoRotateSpeed = 1.6;
orbit.minDistance = 0.43;
orbit.maxDistance = 9;
orbit.enablePan = false;
const key = new T.DirectionalLight(0xffdfbf, 2.6);
key.position.set(-2, 3.7, 3);
const edge = new T.DirectionalLight(0xc0e6ff, 3.1);
edge.position.set(3, 1, -2.5);
const crown = new T.DirectionalLight(0xffddbf, 1.55);
crown.position.set(-2.75, 1.3, -3);
const soft = new T.HemisphereLight(0xdcecff, 0xa8937b, 0.85);
scene.add(key, edge, crown, soft);
const base = new T.Group();
scene.add(base);
function circle(r: number, w: number, color: number, opacity: number) {
  const ring = new T.Mesh(
    new T.RingGeometry(r, r + w, 144),
    new T.MeshBasicMaterial({
      transparent: true,
      color,
      opacity,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.01;
  base.add(ring);
}
circle(0.71, 0.0027, 0xf7c989, 0.37);
circle(0.755, 0.001, 0xeeeeff, 0.25);
circle(0.001, 0.7, 0xc3aea1, 0.046);
const ink = document.createElement("canvas");
ink.width = ink.height = 128;
const brush = ink.getContext("2d")!;
const grad = brush.createRadialGradient(64, 64, 4, 64, 64, 64);
grad.addColorStop(0, "#000000e8");
grad.addColorStop(0.48, "#00000072");
grad.addColorStop(1, "#00000000");
brush.fillStyle = grad;
brush.fillRect(0, 0, 128, 128);
const shadow = new T.Mesh(
  new T.PlaneGeometry(1.42, 0.95),
  new T.MeshBasicMaterial({
    map: new T.CanvasTexture(ink),
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -0.004;
base.add(shadow);

const track = $<HTMLInputElement>("#track");
const text = (id: string, value: string) => {
  $(id).textContent = value;
};
function mark(selector: string, key: string, value: string) {
  for (const button of all(selector))
    button.setAttribute("aria-pressed", String(button.dataset[key] === value));
}
function updateBar(n: number) {
  const i = T.MathUtils.clamp(Math.floor(n), 0, 247);
  track.value = String(i);
  track.style.setProperty("--pct", (i * 100) / 247 + "%");
  text("#counter", String(i).padStart(3, "0") + " / 247");
}
function flight(pose: string): ArmorMotion {
  const gliding = pose === "Glide";
  return {
    flying: gliding || pose === "Hover",
    falling: false,
    speed: gliding ? 32 : 0,
    boosted: gliding,
    firstPerson: false,
    biking: false,
    closeCamera: false,
  };
}
const startAngle = 0.39;
const views: Record<string, number[]> = {
  body: [0.775, 4.98, startAngle, 0.114],
  head: [1.63, 1.18, 0.32, 0.018],
  chest: [1.315, 1.79, 0.38, 0.07],
  back: [1.11, 3.51, Math.PI, -0.01],
  sole: [0.17, 1.74, Math.PI, -1.21],
};
async function run() {
  const loader = new GLTFLoader();
  const transfer = import.meta.env.PROD ? await import("../home/model-transfer") : undefined;
  const gltf = transfer
    ? await loader.parseAsync(await transfer.modelBytes("ironman.glb"), "")
    : await loader.loadAsync("/assets/ironman.glb");
  const body = gltf.scene;
  scene.add(body);
  const actor = ironMan(body, gltf.animations, true);
  const mixer = new T.AnimationMixer(body);
  const actions = new Map(gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
  const head = body.getObjectByName("Head")!;
  const headBase = new T.Quaternion();
  const lower = ["Shin_L", "Shin_R", "Hand_L", "Hand_R"].map((name) => ({
    bone: body.getObjectByName(name)!,
    base: new T.Quaternion(),
    hand: name.startsWith("Hand"),
  }));
  const turn = new T.Quaternion(),
    bend = new T.Quaternion(),
    axis = new T.Vector3(1, 0, 0);
  function flare(n: number) {
    const s = T.MathUtils.smoothstep;
    const first = s(n, 183, 186) - s(n, 190, 193);
    const launch = s(n, 191, 195) - s(n, 198, 203);
    const cruise = s(n, 219, 231) - 0.52 * s(n, 239, 247);
    for (const j of lower) {
      j.base.copy(j.bone.quaternion);
      const theta = j.hand
        ? -0.55 * cruise - 0.49 * first - 0.25 * launch
        : 0.22 * first + 0.344 * launch + 0.34 * cruise;
      if (theta === 0) continue;
      j.bone.parent!.getWorldQuaternion(turn);
      bend.setFromAxisAngle(axis, theta).multiply(turn).premultiply(turn.invert());
      j.bone.quaternion.premultiply(bend);
    }
  }
  let flared = false;
  const up = new T.Vector3(0, 1, 0);
  let posed = false;
  let action = actions.get("Idle")!.play();
  let pose = "Idle",
    view = "body",
    form = 1,
    playing = false,
    sequence = false,
    frame = 74;
  let desired = views.body!;
  let tween = 0;
  let width = 0,
    height = 0,
    last = performance.now();
  const eye = new T.Vector3(),
    aim = new T.Vector3();
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const film = $<HTMLElement>(".film");
  const video = $<HTMLVideoElement>(".film video");
  const source = $<HTMLInputElement>("#reference");
  const compare = $<HTMLButtonElement>("#compare");
  let localURL = "";
  function closeFilm() {
    film.hidden = true;
    $("main").removeAttribute("data-compare");
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(localURL);
    localURL = "";
    source.value = "";
    text("#compare span", "原片对照");
    compare.title = "打开本地参考片，视频不会上传";
  }
  compare.onclick = () => {
    $("#videoNotice").hidden = true;
    if (localURL) {
      closeFilm();
      return;
    }
    source.click();
  };
  function rejectVideo() {
    closeFilm();
    text("#videoNotice", "请选择第一段参考视频（约 10 秒）。视频只在本机读取。");
    $("#videoNotice").hidden = false;
  }
  video.onerror = () => {
    if (localURL) rejectVideo();
  };
  source.onchange = () => {
    const file = source.files?.[0];
    if (!file) return;
    localURL = URL.createObjectURL(file);
    const url = localURL;
    window.setTimeout(() => {
      if (localURL === url && film.hidden) rejectVideo();
    }, 10000);
    video.muted = true;
    video.onloadedmetadata = () => {
      if (
        Math.abs(video.duration - 248 / armorFps) > 0.14 ||
        video.videoWidth !== 576 ||
        video.videoHeight !== 1280
      ) {
        rejectVideo();
        return;
      }
      film.hidden = false;
      $("main").setAttribute("data-compare", "");
      text("#compare span", "退出对照");
      compare.title = "退出原片对照";
      replay(sequence ? Math.floor(frame) : 0);
    };
    video.src = localURL;
  };
  function lens(data: number[], alpha: number) {
    const [y, r, angle, elevation, x] = data as [number, number, number, number, number?];
    const aspect = width / height;
    const narrow = aspect < 0.9;
    const portrait = view === "head" && x === undefined;
    const fit = portrait ? (width < 360 ? 0.83 : 0.71) : pose === "Hover" ? 0.855 : 0.675;
    const scale = narrow ? Math.max(1.14, fit / aspect) : 1;
    const small = height < 550 && x === undefined;
    const d = r * scale * (small ? 1.13 : 1);
    const hover = pose === "Hover" && x === undefined;
    const flying = pose === "Glide" && x === undefined;
    const near = view !== "body" && x === undefined;
    const point =
      flying && near
        ? (
            {
              head: [1.57, 0.64],
              chest: [1.4, 0.36],
              sole: [1.16, -0.94],
              back: [1.42, 0.12],
            } as Record<string, number[]>
          )[view]
        : undefined;
    aim.set(
      0,
      (point?.[0] ?? y) + (hover && near ? 0.26 : 0) - (small ? (portrait ? 0.051 : 0.11) : 0),
      point?.[1] ?? 0,
    );
    eye
      .set(
        Math.sin(angle) * Math.cos(elevation) * d,
        Math.sin(elevation) * d,
        Math.cos(angle) * Math.cos(elevation) * d,
      )
      .add(aim);
    camera.position.lerp(eye, alpha);
    orbit.target.lerp(aim, alpha);
    const offset = x === undefined ? (narrow ? 0 : 0.035) : x * (narrow ? 0.36 : 1);
    camera.setViewOffset(width, height, -offset * width, 0, width, height);
    camera.lookAt(orbit.target);
  }
  function focus(id: string, snap = false) {
    mark("[data-focus]", "focus", id);
    view = id;
    desired = id === "head" && form === 0 ? [1.65, 0.86, 0.32, 0.018] : views[id]!;
    if (pose === "Glide" && id === "body") desired = [1.12, 5.31, 1.02, 0.37];
    if (pose === "Glide" && id === "sole") desired = [1.16, 1.74, Math.PI, 0.04];
    if (pose === "Hover" && id === "body") desired = [0.98, 5.49, startAngle, 0.09];
    delete canvas.dataset.view;
    tween = snap ? 0 : 0.6;
    if (snap) lens(desired, 1);
  }
  function motion(name: string) {
    if (name !== pose) {
      action.fadeOut(0.24);
      action = actions.get(name)!.reset();
      action.setEffectiveWeight(1).fadeIn(0.24);
      action.play();
      pose = name;
      mark("button[data-pose]", "pose", name);
    }
  }
  function markForm(value: number) {
    form = value;
    mark("[data-form]", "form", String(value));
    $('[data-focus="head"]').textContent = form ? "头盔" : "面部";
  }
  function setSpin(on: boolean) {
    orbit.autoRotate = on;
    $("#spin").setAttribute("aria-pressed", String(on));
  }
  function setPlaying(on: boolean) {
    playing = on;
    if (!film.hidden) {
      if (!on) video.pause();
      video.currentTime = (Math.floor(frame) + 0.5) / armorFps;
      if (on)
        void video.play().catch(() => {
          if (playing && !film.hidden) setPlaying(false);
        });
    }
    text("#play span", on ? "暂停" : sequence && frame < 247 ? "继续播放" : "完整回放");
    $("#playIcon").setAttribute("d", on ? "M5 4h5v16H5zm9 0h5v16h-5z" : "M6 4v16l14-8z");
  }
  function leave() {
    if (!sequence) return;
    if (localURL) closeFilm();
    sequence = false;
    $("main").removeAttribute("data-sequence");
    mixer.stopAllAction();
    action = actions.get(pose)!.reset().setEffectiveWeight(1).play();
    body.rotation.x = 0;
    body.position.z = 0;
    actor.clock.set(form === 1, true);
    setPlaying(false);
  }
  function replay(n: number, play = false) {
    frame = T.MathUtils.clamp(n, 0, 247);
    sequence = true;
    $("main").setAttribute("data-sequence", "");
    setPlaying(play);
    setSpin(false);
    tween = 0;
    mark("[data-focus]", "focus", "");
  }
  function changeForm(value: number) {
    if (sequence) focus("body");
    leave();
    if (!value && flight(pose).flying) {
      motion("Idle");
      focus("body");
    }
    markForm(value);
    if (view === "head") focus(view);
    actor.clock.set(value === 1);
    setPlaying(false);
  }
  orbit.addEventListener("start", () => {
    setSpin(false);
    setPlaying(false);
    tween = 0;
  });
  for (const button of all("[data-focus]"))
    button.onclick = () => {
      if (playing) setPlaying(false);
      setSpin(false);
      focus(button.dataset.focus!);
    };
  for (const button of all("[data-form]"))
    button.onclick = () => changeForm(Number(button.dataset.form));
  for (const button of all("button[data-pose]"))
    button.onclick = () => {
      const n = button.dataset.pose!;
      leave();
      if (flight(n).flying) {
        markForm(1);
        actor.clock.set(true, true);
      }
      motion(n);
      focus("body");
    };
  $("#spin").onclick = () => {
    setPlaying(false);
    setSpin(!orbit.autoRotate);
  };
  $("#reset").onclick = () => {
    setPlaying(false);
    setSpin(false);
    focus("body", true);
  };
  $("#lights").onclick = () => {
    const cool = $("main").toggleAttribute("data-cool");
    $("#lights").setAttribute("aria-pressed", String(cool));
    key.color.setHex(cool ? 0xe4f6ff : 0xffdfbf);
    edge.color.setHex(cool ? 0x81beff : 0xc0e6ff);
    scene.environmentRotation.y = cool ? 1.35 : 0;
  };
  $("#screen").onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await $("main").requestFullscreen();
  };
  if (!document.fullscreenEnabled) $("#screen").hidden = true;
  $("#play").onclick = () => {
    if (playing) setPlaying(false);
    else replay(sequence && frame < 247 ? frame : 0, true);
  };
  $("#previous").onclick = () => replay(Math.floor(frame) - 1);
  $("#next").onclick = () => replay(Math.floor(frame) + 1);
  track.oninput = () => replay(+track.value);
  window.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLButtonElement) return;
    if (e.code === "Space") {
      e.preventDefault();
      $("#play").click();
    }
    if (e.code === "ArrowRight") $("#next").click();
    if (e.code === "ArrowLeft") $("#previous").click();
  });
  resize();
  focus("body", true);
  actor.clock.set(true, true);
  $("#loading").hidden = true;
  let seek = true;
  track.addEventListener("input", () => {
    seek = true;
  });
  for (const id of ["previous", "next", "play"])
    $("#" + id).addEventListener("click", () => {
      seek = true;
    });
  function paint(now: number) {
    if (document.hidden) return;
    const since = (now - last) * 0.001;
    if (
      !playing &&
      !orbit.autoRotate &&
      tween <= 0 &&
      !actor.clock.changing &&
      !seek &&
      since < 1 / 32
    )
      return;
    const dt = Math.min(0.075, since);
    last = now;
    if (width !== canvas.clientWidth || height !== canvas.clientHeight) {
      resize();
      if (!sequence) focus(view, true);
      else seek = true;
    }
    actor.reset();
    if (flared) {
      for (const j of lower) j.bone.quaternion.copy(j.base);
      flared = false;
    }
    if (posed) {
      head.quaternion.copy(headBase);
      posed = false;
    }
    if (sequence) {
      if (playing)
        frame = Math.min(247, film.hidden ? frame + dt * armorFps : video.currentTime * armorFps);
      const next = compose(actions, frame);
      if (pose !== next) {
        pose = next;
        mark("button[data-pose]", "pose", pose);
      }
      mixer.update(0);
      if (form !== Number(frame >= 46)) markForm(frame >= 46 ? 1 : 0);
      if (playing || seek) {
        lens(shotAt(frame), 1);
        seek = false;
      }
      if (frame < 109) {
        headBase.copy(head.quaternion);
        head.quaternion.multiply(turn.setFromAxisAngle(up, glance(frame)));
        const lift = T.MathUtils.smoothstep(frame, 65, 72) - T.MathUtils.smoothstep(frame, 98, 109);
        head.quaternion.multiply(bend.setFromAxisAngle(axis, -0.061 * lift));
        posed = true;
      }
      if (playing && frame >= 247) setPlaying(false);
    } else {
      mixer.update(dt * (pose === "Idle" ? 0.42 : 1));
      if (actor.clock.changing) frame = actor.clock.frame;
      else frame = form === 1 ? 74 : 0;
    }
    const state = flight(pose);
    if (sequence && frame < 205) {
      state.boosted = false;
      state.speed = Math.min(state.speed, frame >= 191 ? 23 : 16);
    }
    if (sequence) {
      const pitch = flightPitch(frame);
      body.rotation.x = pitch;
      if (frame > 182) {
        flare(frame);
        flared = true;
      }
      body.position.z = -0.984 * Math.sin(pitch);
      body.position.y =
        0.29 * T.MathUtils.smoothstep(frame, 164, 175) + 0.984 * (1 - Math.cos(pitch));
    } else body.position.y = T.MathUtils.damp(body.position.y, state.flying ? 0.26 : 0, 10, dt);
    actor.step(state, dt, sequence ? frame : undefined);
    base.visible = !sequence && view !== "sole" && pose !== "Glide";
    shadow.material.opacity = 1 - 2.2 * body.position.y;
    if (tween > 0) {
      tween -= dt;
      lens(desired, tween <= 0 ? 1 : 1 - Math.exp(-9 * dt));
    }
    if (!playing && tween <= 0) orbit.update(dt);
    if (!sequence) seek = false;
    if (canvas.dataset.frame !== String(Math.floor(frame))) updateBar(frame);
    renderer.render(scene, camera);
    canvas.dataset.frame = String(Math.floor(frame));
    canvas.dataset.pose = pose;
    if (tween <= 0 && canvas.dataset.view !== view) canvas.dataset.view = view;
  }
  renderer.setAnimationLoop(paint);
}
run().catch((e) => {
  console.error(e);
  text("#loading", "未能载入模型，请刷新后重试。");
});
