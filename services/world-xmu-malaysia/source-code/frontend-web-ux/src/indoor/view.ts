import * as T from "three";
import type { Layout, Piece } from "./layout";
import type { Location } from "./motion";
import { volume, noise } from "./volume";
import { contacts } from "./contacts";
import { finishes, vertex, fragment } from "./finishes";

function grade(f: string): [number, number] {
  if (/^#[0-9a-f]{6}$/i.test(f)) return [parseInt(f.slice(1), 16), 0];
  const spec = finishes[f];
  if (!spec) throw new Error("Unknown finish " + f);
  return spec;
}

function nameplate(p: Piece, limit: number) {
  const canvas = document.createElement("canvas");
  const ratio = p.w / p.h;
  canvas.width = Math.min(limit, Math.max(128, Math.round(p.w * 610)));
  canvas.height = Math.min(limit, Math.max(36, Math.round(canvas.width / ratio)));
  // Rasterise static lettering once with a CPU-backed canvas. This keeps
  // glyph coverage stable between first use and a restored WebGL context.
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { width: w, height: h } = canvas;
  ctx.fillStyle = "#" + grade(p.finish)[0].toString(16).padStart(6, "0");
  const blue = p.finish === "blueLetters";
  const etched = p.finish === "frost" || blue;
  if (!etched) ctx.fillRect(0, 0, w, h);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = ["ivory", "chalk", "sage", "maple", "silver"].includes(p.finish)
    ? "#234749"
    : "#fafaf1";
  const lane = p.finish === "laneNumber";
  if (lane) ctx.fillStyle = "#1a4faa";
  if (blue) {
    ctx.shadowBlur = h * 0.068;
    ctx.shadowColor = "#c7ebff";
    ctx.fillStyle = "#10288d";
  }
  const rows = p.text!.split("\n");
  for (const [i, line] of rows.entries()) {
    ctx.font =
      "600 " + Math.round((h * (lane ? 0.945 : 0.57)) / rows.length) + "px system-ui, sans-serif";
    ctx.fillText(line, w * 0.5, ((i + 0.52) * h) / rows.length, w * 0.91);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const style = etched
    ? { map, transparent: true, depthWrite: false, opacity: blue ? 1 : 0.83, side: T.DoubleSide }
    : { map };
  const mesh = new T.Mesh(new T.PlaneGeometry(p.w, p.h), new T.MeshBasicMaterial(style));
  if (etched) mesh.renderOrder = 2;
  mesh.position.set(p.x, p.y, p.z);
  mesh.rotation.set(p.pitch, p.yaw, p.roll, "YXZ");
  return mesh;
}
function shape(form: Piece["form"]) {
  if (form === "drum") return new T.CylinderGeometry(0.5, 0.5, 1, 36);
  if (form === "ball") return new T.SphereGeometry(0.5, 16, 10);
  return new T.BoxGeometry(1, 1, 1);
}

function group(pieces: Piece[], material: T.ShaderMaterial) {
  const geometry = shape(pieces[0]!.form);
  const mesh = new T.InstancedMesh(geometry, material, pieces.length);
  const albedo = new Float32Array(pieces.length * 4),
    dimensions = new Float32Array(pieces.length * 3);
  const item = new T.Object3D(),
    color = new T.Color();
  for (const [i, p] of pieces.entries()) {
    item.position.set(p.x, p.y, p.z);
    item.rotation.set(p.pitch, p.yaw, p.roll, "YXZ");
    item.scale.set(p.w, p.h, p.d);
    item.updateMatrix();
    mesh.setMatrixAt(i, item.matrix);
    const [rgb, kind] = grade(p.finish);
    color.setHex(rgb).toArray(albedo, i * 4);
    albedo[4 * i + 3] = kind;
    item.scale.toArray(dimensions, i * 3);
  }
  geometry.setAttribute("size", new T.InstancedBufferAttribute(dimensions, 3));
  geometry.setAttribute("surface", new T.InstancedBufferAttribute(albedo, 4));
  return mesh;
}
function light(p?: Piece) {
  return { value: p ? new T.Vector3(p.x, p.y, p.z) : new T.Vector3(0, 1000, 0) };
}
export function roomView(canvas: HTMLCanvasElement, scene: Layout) {
  const small = matchMedia("(pointer:coarse)").matches || innerWidth < 740;
  const renderer = new T.WebGLRenderer({ canvas, alpha: false, antialias: true });
  const room = new T.Scene();
  room.background = new T.Color(0xe1ebed);
  const camera = new T.PerspectiveCamera(75, 1, 0.085, 2500);
  camera.rotation.order = "YXZ";
  // A single mirror faces +Z or +X. A second, reduced floor reflection is only
  // needed in the desktop dance studio. No recursive mirrors or idle draws.
  const vertical = scene.pieces.find((p) => p.finish === "mirrorWall");
  const sideWall = vertical?.yaw === Math.PI / 2;
  const wallX = sideWall ? vertical.x + vertical.d / 2 : undefined;
  const wallZ = vertical && !sideWall ? vertical.z + vertical.d / 2 : undefined;
  const back = scene.pieces.find((p) => p.finish === "mirrorRear");
  const backZ = back ? back.z - back.d / 2 : undefined;
  const rearMirror =
    vertical && back
      ? new T.WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false })
      : null;
  const polished = new Set(
    scene.pieces
      .filter((p) =>
        [
          "jadeResin",
          "azureResin",
          "polishedTile",
          "lacqueredWood",
          "deck",
          "laneWater",
          "smokingMarble",
        ].includes(p.finish),
      )
      .map((p) => p.y + p.h * 0.5),
  );
  // Water under an elevated deck can be below this room’s local origin.
  // Never reflect the lake in the plane of the deck itself.
  const water = scene.waterShader && scene.pieces.find((p) => p.finish === "laneWater");
  const surface = water ? water.y + water.h * 0.5 : 0;
  const mirror =
    (polished.size && !small) || vertical || scene.waterShader
      ? new T.WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false })
      : null;
  const danceFloor =
    !small && vertical && scene.pieces.some((p) => p.finish === "lacqueredWood")
      ? new T.WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false })
      : null;
  const reflected = new T.PerspectiveCamera();
  reflected.layers.set(1);
  const uniforms = {
    uNoise: { value: noise(renderer.capabilities.getMaxAnisotropy()) },
    ...volume(scene, small),
    uCeiling: { value: scene.height },
    uMirror: { value: null as T.Texture | null },
    uRear: { value: null as T.Texture | null },
    uRearZ: { value: backZ ?? 0 },
    uRearPass: { value: false },
    uTimber: { value: null as T.Texture | null },
    uTimberPass: { value: false },
    uFloor: { value: 0 },
    uMirrorPass: { value: false },
    uImage: { value: new T.Vector2(1, 1) },
    uWindow: light(scene.pieces.find((p) => p.finish === "day")),
    uSconce: light(scene.pieces.find((p) => p.finish === "warm" && p.y < 2.2)),
  };
  let fragmentShader = fragment;
  if (scene.waterShader)
    fragmentShader = fragmentShader.replace("/* basin */", scene.waterShader());
  if (scene.galleryShader)
    fragmentShader = fragmentShader.replace("/* large gallery prints */", scene.galleryShader());
  if (scene.stoneShader)
    fragmentShader = fragmentShader.replace("/* natural surfaces */", scene.stoneShader());
  const program = {
    uniforms,
    vertexShader: vertex,
    fragmentShader,
    defines: {
      ...(mirror ? { POLISHED_FLOOR: 1 } : {}),
      ...(vertical ? { MIRROR_WALL: 1 } : {}),
      ...(sideWall ? { SIDE_MIRROR: 1 } : {}),
      ...(rearMirror ? { TWIN_MIRRORS: 1 } : {}),
      ...(danceFloor ? { DANCE_FLOOR: 1 } : {}),
      ...(scene.waterShader ? { LANES: 1 } : {}),
      ...(scene.stoneShader ? { STONE_FLOOR: 1 } : {}),
    },
  };
  const solid = new T.ShaderMaterial(program);
  const pane = new T.ShaderMaterial({ ...program, transparent: true, depthWrite: false });
  const groups = new Map<string, Piece[]>();
  const release: (() => void)[] = [];
  if (scene.skyShader) {
    const sky = new T.Mesh(
      new T.SphereGeometry(205, 24, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 sight;
          void main(){
            sight=position-cameraPosition;
            gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
          }`,
        fragmentShader: scene.skyShader(),
      }),
    );
    sky.layers.enable(1);
    sky.renderOrder = 3;
    room.add(sky);
    release.push(() => {
      sky.geometry.dispose();
      sky.material.dispose();
    });
  }
  const shade = contacts(scene);
  room.add(shade);
  release.push(() => {
    shade.dispose();
    shade.geometry.dispose();
    shade.material.dispose();
  });
  for (const p of scene.pieces) {
    if (p.form === "panel") {
      const label = nameplate(p, small ? 512 : 1024);
      room.add(label);
      release.push(() => {
        label.material.map?.dispose();
        label.material.dispose();
        label.geometry.dispose();
      });
    } else {
      const key = p.finish === "glass" || p.finish === "frost" ? p.finish : p.form;
      let set = groups.get(key);
      if (!set) groups.set(key, (set = []));
      set.push(p);
    }
  }
  for (const [key, parts] of groups) {
    const mesh = group(parts, key === "glass" || key === "frost" ? pane : solid);
    mesh.layers.enable(1);
    if (key === "frost") mesh.renderOrder = 1;
    room.add(mesh);
    release.push(() => {
      mesh.dispose();
      mesh.geometry.dispose();
    });
  }
  let width = 0,
    height = 0,
    ratio = 0;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const density = Math.min(
      devicePixelRatio,
      small ? 1.6 : 2,
      Math.sqrt((small ? 1450000 : 3400000) / (w * h)),
    );
    if (!w || !h || (width === w && height === h && ratio === density)) return;
    width = w;
    height = h;
    ratio = density;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const size = renderer.getDrawingBufferSize(uniforms.uImage.value);
    const scale = Math.min(
      vertical || scene.waterShader ? 0.72 : 0.4,
      Math.sqrt(
        (small ? 86016 : vertical || scene.waterShader ? 393216 : 196608) / (size.x * size.y),
      ),
    );
    mirror?.setSize(
      Math.max(1, Math.round(size.x * scale)),
      Math.max(1, Math.round(size.y * scale)),
    );
    if (rearMirror && mirror) rearMirror.setSize(mirror.width, mirror.height);
    danceFloor?.setSize(
      Math.max(1, Math.round(size.x * scale * 0.5)),
      Math.max(1, Math.round(size.y * scale * 0.5)),
    );
    camera.aspect = w / h;
    // A landscape view has a 112 degree horizontal field, capped vertically
    // to avoid bending the edges on tall phones.
    camera.fov = Math.min(
      83,
      (360 / Math.PI) * Math.atan(Math.tan((56 * Math.PI) / 180) / camera.aspect),
    );
    camera.updateProjectionMatrix();
  }
  function draw(eye: Location, height = scene.eyeHeight) {
    camera.position.set(eye.x, eye.floor + height, eye.z);
    camera.rotation.set(eye.pitch, eye.yaw, 0, "YXZ");
    if (mirror) {
      let plane = surface;
      for (const h of polished) if (h <= eye.floor + 0.002) plane = Math.max(h, plane);
      uniforms.uFloor.value = wallX ?? wallZ ?? plane;
      if (wallX !== undefined) {
        // Reflection in the room's left wall negates X and the yaw.
        // The shader clips behind that same plane before compositing.
        reflected.position.set(2 * wallX - eye.x, camera.position.y, eye.z);
        reflected.rotation.set(eye.pitch, -eye.yaw, 0, "YXZ");
      } else if (wallZ !== undefined) {
        reflected.position.set(eye.x, camera.position.y, 2 * wallZ - eye.z);
        reflected.rotation.set(eye.pitch, Math.PI - eye.yaw, 0, "YXZ");
      } else {
        reflected.position.set(eye.x, 2 * plane - camera.position.y, eye.z);
        reflected.rotation.set(-eye.pitch, eye.yaw, 0, "YXZ");
      }
      reflected.projectionMatrix.copy(camera.projectionMatrix);
      reflected.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      uniforms.uMirrorPass.value = true;
      uniforms.uMirror.value = null;
      uniforms.uRear.value = null;
      uniforms.uTimber.value = null;
      renderer.setRenderTarget(mirror);
      try {
        renderer.render(room, reflected);
        if (rearMirror && backZ !== undefined) {
          // Both facing panels reflect geometry, never another mirror image.
          reflected.position.z = 2 * backZ - eye.z;
          uniforms.uRearPass.value = true;
          renderer.setRenderTarget(rearMirror);
          renderer.render(room, reflected);
        }
        if (danceFloor) {
          reflected.position.set(eye.x, -camera.position.y, eye.z);
          reflected.rotation.set(-eye.pitch, eye.yaw, 0, "YXZ");
          uniforms.uTimberPass.value = true;
          renderer.setRenderTarget(danceFloor);
          renderer.render(room, reflected);
        }
      } finally {
        renderer.setRenderTarget(null);
        uniforms.uMirrorPass.value = false;
        uniforms.uMirror.value = mirror.texture;
        uniforms.uRearPass.value = false;
        uniforms.uRear.value = rearMirror?.texture ?? null;
        uniforms.uTimberPass.value = false;
        uniforms.uTimber.value = danceFloor?.texture ?? null;
      }
    }
    renderer.render(room, camera);
  }
  function dispose() {
    for (const fn of release) fn();
    solid.dispose();
    pane.dispose();
    uniforms.uNoise.value.dispose();
    uniforms.uOcclusion.value.dispose();
    mirror?.dispose();
    rearMirror?.dispose();
    danceFloor?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return { resize, draw, dispose };
}
