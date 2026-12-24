import * as T from "three";
import { contextOptions, detectTier, renderRatio } from "@libraries/world-performance";
import { modelBytes } from "./resources";
import { clamp, params } from "./places";
import boundary from "../../data/boundary.json";
import sky from "./shaders/sky.glsl?raw";
import fragment from "./shaders/surfaces.glsl?raw";
import vertex from "./shaders/geometry.glsl?raw";
import backdrop from "./shaders/backdrop.glsl?raw";
import dome from "./shaders/dome.glsl?raw";

export const canvas = document.querySelector<HTMLCanvasElement>("#viewer")!;
export const overview = location.pathname !== "/";
export const tier = params.get("quality") === "mobile" ? "mobile" : detectTier();
const mobile = tier === "mobile";
const blank = () => new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, T.RGBAFormat);
function grain() {
  const n = 256,
    data = new Uint8Array(n * n * 4);
  let seed = 1896;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const map = new T.DataTexture(data, n, n, T.RGBAFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = mobile ? 1 : 4;
  map.needsUpdate = true;
  return map;
}

export const clockNames = ["晴午", "落日", "夜色", "清晨"];
export function makeRenderer(redraw: () => void) {
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({
    canvas,
    ...contextOptions(tier),
    logarithmicDepthBuffer: !overview,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  renderer.setClearColor(0xc9e0ee);
  const initial = blank();
  initial.needsUpdate = true;
  const u = {
    followArm: { value: new T.Vector4() },
    sun: { value: new T.Vector3() },
    grainMap: { value: grain() },
    skyline: { value: initial },
    lake: { value: null as T.Texture | null },
    reflectMode: { value: 0 },
    resolution: { value: new T.Vector2() },
    night: { value: 0 },
    amber: { value: 0 },
    rain: { value: 0 },
    quality: { value: mobile ? 0 : 1 },
    tick: { value: 0 },
    white: { value: false },
    atlasView: { value: overview },
    hazeRate: { value: 0.0019 },
    shadowExtent: { value: 96 },
  };
  const material = new T.ShaderMaterial({
    name: "闵行 · 原色材质",
    side: T.DoubleSide,
    vertexShader: vertex,
    fragmentShader: sky + fragment,
    lights: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.lights), ...u },
  });
  material.shadowSide = T.DoubleSide;
  const light = new T.DirectionalLight(0xfff3d8, 2.1);
  const ambient = new T.HemisphereLight(0xf4faff, 0xb8a181, 1.69);
  light.castShadow = true;
  const side = mobile ? 1024 : tier === "balanced" ? 1536 : overview ? 3072 : 2048;
  light.shadow.mapSize.set(side, side);
  light.shadow.radius = 1.38;
  light.shadow.intensity = 0.89;
  scene.add(light, light.target, ambient);

  // A single flat grass plane in the original scene. Keep the material code
  // and altitude so the road markings, shore and pond surfaces remain above it.
  const base = new T.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2).translate(0, -0.05, 0);
  base.setAttribute(
    "palette",
    new T.Uint8BufferAttribute(Array(4).fill([119, 150, 83, 7]).flat(), 4, true),
  );
  const field = new T.Mesh(base, material);
  field.receiveShadow = true;
  field.name = "地表";
  field.renderOrder = 2;
  scene.add(field);
  if (overview) {
    // Keep the exterior blank, and give the surveyed area an unambiguous edge.
    const shape = new T.Shape(boundary.map(([x, y]) => new T.Vector2(x, y)));
    const land = new T.ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, -0.049, 0);
    const color = new Uint8Array(land.getAttribute("position").count * 4);
    for (let i = 0; i < color.length; i += 4) color.set([144, 170, 104, 7], i);
    land.setAttribute("palette", new T.BufferAttribute(color, 4, true));
    const lawn = new T.Mesh(land, material);
    lawn.receiveShadow = true;
    lawn.renderOrder = 1;
    scene.add(lawn);
    base.setAttribute(
      "palette",
      new T.Uint8BufferAttribute(Array(4).fill([213, 221, 215, 16]).flat(), 4, true),
    );
    base.translate(0, -0.08, 0);
  }
  if (!overview) {
    const sphere = new T.Mesh(
      new T.SphereGeometry(1, 24, 16),
      new T.ShaderMaterial({
        vertexShader: dome,
        fragmentShader: sky + backdrop,
        side: T.BackSide,
        uniforms: u,
        depthTest: true,
        depthWrite: false,
      }),
    );
    sphere.frustumCulled = false;
    sphere.renderOrder = 4;
    scene.add(sphere);
  }
  let invalid = true;
  function shade() {
    invalid = true;
    redraw();
  }
  let lightJob: Promise<void> | undefined;
  let lightState = "idle";
  function atlasLight() {
    if (!lightJob) lightState = "loading";
    return (lightJob ??= modelBytes("light.bin", "auto")
      .then((bytes) => {
        const pixels = new Uint8Array(768 * 768 * 4),
          values = new Uint8Array(bytes);
        if (values.length * 2 !== pixels.length) throw Error("Incorrect light atlas size");
        for (let i = 0; i < values.length; i++) {
          pixels[i * 2] = (values[i] & 15) * 17;
          pixels[i * 2 + 1] = (values[i] >>> 4) * 17;
        }
        const tex = new T.DataTexture(pixels, 768, 768, T.RGBAFormat);
        tex.magFilter = T.LinearFilter;
        tex.minFilter = T.LinearFilter;
        tex.needsUpdate = true;
        u.skyline.value = tex;
        initial.dispose();
        lightState = "ready";
        redraw();
      })
      .catch(() => {
        lightJob = undefined;
        lightState = "failed";
      }));
  }
  function time(slot: number) {
    const dusk = slot === 1,
      night = slot === 2;
    u.night.value = +night;
    u.amber.value = dusk ? 0.96 : slot === 3 ? 0.35 : 0;
    u.sun.value
      .set(
        ...([
          [0.55, -0.59, 0.88],
          [-0.83, -0.38, 0.34],
          [0.36, -0.56, 0.9],
          [0.9, 0.1, 0.45],
        ][slot] as [number, number, number]),
      )
      .normalize();
    light.color.set(dusk ? 0xffae70 : night ? 0x819ccd : 0xfff3d8);
    light.intensity = night ? 0.45 : 2.12;
    ambient.intensity = night ? 0.57 : 1.79;
    document.body.dataset.time = String(slot);
    invalid = true;
  }
  time(0);
  const last = new T.Vector3(Infinity, 0, 0);
  function shadows(x: number, y: number, r: number) {
    const extent = overview ? clamp(r * 0.7, 48, 1910) : clamp(r * 0.95, 74, 930);
    if (
      !invalid &&
      Math.abs(extent - u.shadowExtent.value) < extent * 0.16 &&
      Math.hypot(x - last.x, y - last.z) < extent * 0.25
    )
      return;
    invalid = false;
    last.set(x, 0, y);
    u.shadowExtent.value = extent;
    // Use a fixed light origin between nearby frames to avoid swimming edges.
    const sun = u.sun.value;
    light.target.position.set(x, 0, -y);
    light.position
      .set(sun.x, sun.z, -sun.y)
      .multiplyScalar(extent + 380)
      .add(light.target.position);
    const sc = light.shadow.camera;
    Object.assign(sc, {
      left: -extent,
      right: extent,
      top: extent,
      bottom: -extent,
      near: 1,
      far: extent * 2 + 760,
    });
    sc.updateProjectionMatrix();
    light.shadow.bias = (-1.65 * extent) / (2 * extent + 760) / side;
    renderer.shadowMap.needsUpdate = true;
  }
  const mirror = new T.PerspectiveCamera();
  let reflection: T.WebGLRenderTarget | undefined;
  let px = 0,
    py = 0,
    ratio = 1,
    scale = 1;
  let lost = false;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    lost = true;
    document.getElementById("restore")!.hidden = false;
  });
  canvas.addEventListener("webglcontextrestored", () => {
    lost = false;
    document.getElementById("restore")!.hidden = true;
    invalid = true;
    px = 0;
    redraw();
  });
  function size(moving: boolean) {
    const width = canvas.clientWidth || innerWidth,
      height = canvas.clientHeight || innerHeight;
    ratio = renderRatio(tier, width, height, devicePixelRatio);
    const factor = moving ? scale : 1;
    const nx = Math.max(2, Math.round(width * ratio * factor)),
      ny = Math.max(2, Math.round(height * ratio * factor));
    if (nx !== px || ny !== py) {
      px = nx;
      py = ny;
      renderer.setSize(px, py, false);
      u.resolution.value.set(px, py);
    }
    return width / height;
  }
  let count = 0,
    avg = 17;
  function pace(dt: number) {
    if (dt <= 0 || dt > 0.18) return;
    avg = 0.88 * avg + 0.12 * dt * 1000;
    if (++count < 16) return;
    count = 0;
    if (avg > 31 && scale > 0.68) scale = Math.max(0.66, scale - 0.14);
    else if (avg < 19 && scale < 1) scale = Math.min(1, scale + 0.07);
  }
  function draw(camera: T.Camera, x: number, y: number, width: number, water = false) {
    if (lost) return;
    renderer.info.reset();
    shadows(x, y, width);
    camera.updateMatrixWorld();
    u.reflectMode.value = 0;
    u.lake.value = null;
    if (
      water &&
      !mobile &&
      scale > 0.79 &&
      camera instanceof T.PerspectiveCamera &&
      camera.position.y < 48
    ) {
      const rw = Math.min(896, Math.round(px * 0.54)),
        rh = Math.max(1, Math.round((rw * py) / px));
      if (!reflection) reflection = new T.WebGLRenderTarget(rw, rh);
      if (reflection.width !== rw || reflection.height !== rh) reflection.setSize(rw, rh);
      mirror.copy(camera);
      mirror.position.y = -0.08 - camera.position.y;
      mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, "YXZ");
      mirror.layers.set(0);
      renderer.setRenderTarget(reflection);
      u.reflectMode.value = 1;
      renderer.render(scene, mirror);
      renderer.setRenderTarget(null);
      u.lake.value = reflection.texture;
      u.reflectMode.value = 2;
    }
    renderer.render(scene, camera);
  }
  return {
    scene,
    renderer,
    u,
    material,
    shade,
    atlasLight,
    get lightState() {
      return lightState;
    },
    time,
    size,
    draw,
    pace,
    get scale() {
      return scale;
    },
  };
}
export type Display = ReturnType<typeof makeRenderer>;
