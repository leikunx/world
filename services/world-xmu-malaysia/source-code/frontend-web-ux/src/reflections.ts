import * as T from "three";
import { concertDoor, concertFront } from "./districts";
import { planar } from "./planar";
import {
  origin,
  offset,
  canteens,
  inverse,
  distance,
  type Canteen,
  type Point,
  type Pose,
} from "./survey";
import type { Kit } from "./kit";
import type { Light } from "./light";

export { walkFacades } from "./walk-facades";
export { lakeReflection } from "./lake-reflection";

// A local tangent plane for the entrance bays of each façade. The curved
// D6 arcade fades back to the distant sky reflection outside the centre.
function portal(base: Pose, z: number, halfWidth: number) {
  const center = offset(base, 0, z + 0.056);
  const position = new T.Vector3(center.x, 2.75, center.z);
  const normal = new T.Vector3(Math.sin(center.yaw), 0, Math.cos(center.yaw));
  const bounds = new T.Sphere(position, halfWidth);
  return { position, normal, bounds };
}
const doors = [
  portal(origin, -3.055, 11),
  portal(concertDoor, 0.255, 3.45),
  ...canteens.map((h) => portal(h.base, h.front, h.code === "D6" ? 8.8 : 19)),
];

type Eye = Point & { y: number };
function reveal(site: Canteen, eye: Eye) {
  if (eye.y >= 10) return 0;
  let depth: number;
  if (site.code === "D6") depth = 42 - distance(site.base, eye);
  else {
    const { x, z } = inverse(site.base, eye);
    depth = Math.min(
      12 * (z - site.front + 1),
      27 - Math.hypot(Math.max(0, Math.abs(x) - 20), z - site.front),
    );
  }
  return T.MathUtils.smoothstep(depth, 0, 12) * (1 - T.MathUtils.smoothstep(eye.y, 5, 10));
}

export function entrances(
  light: Light,
  small: boolean,
  parts: Kit,
  buildings: T.Group,
  exterior: T.Group,
  redraw: () => void,
) {
  // The round hall has a window on every side. Only the front of
  // Ling Yun opens onto the steps. Keep each shell until its own
  // room is ready. A failed request can be retried on re-entry.
  const dining = canteens.map((site) => {
    const shell = buildings.getObjectByName(site.code + " shell");
    if (!(shell instanceof T.Mesh)) throw Error("Missing shell for " + site.code);
    let room: ReturnType<typeof import("./canteen").canteen> | undefined;
    let pending: Promise<void> | undefined;
    let failed = false;
    return {
      approach(eye: Eye) {
        if (room) return;
        if (!reveal(site, eye)) {
          failed = false;
          return;
        }
        if (failed) return;
        return (pending ??= import("./canteen")
          .then(({ canteen }) => {
            room = canteen(site, parts, light, shell);
            exterior.add(room.group);
          })
          .catch((error) => {
            failed = true;
            console.warn("Could not show " + site.code + " interior", error);
          })
          .finally(() => {
            pending = undefined;
            redraw();
          }));
      },
      show(eye?: Eye) {
        room?.show(eye ? reveal(site, eye) : 0);
      },
    };
  });
  // Lettering is only needed in the close pedestrian view. Build it
  // once, using the installed font, without downloading a glyph atlas.
  let title: ReturnType<typeof concertLettering> | undefined;
  function approach(eye: Eye) {
    for (const hall of dining) {
      const load = hall.approach(eye);
      if (load) return load;
    }
  }
  function show(eye?: Eye) {
    const nearby = !!eye && eye.y < 26 && distance(concertDoor, eye) < 55;
    if (nearby && !title) {
      title = concertLettering(light);
      exterior.add(title);
    }
    if (title) title.visible = nearby;
    for (const hall of dining) hall.show(eye);
  }
  const projection = planar("Glass reflection", small ? 396 : 736, small);
  const { uPane, uPanePlane, uPaneMatrix, uPaneAmount, uLayer } = light.uniforms;
  const fallback = uPane.value;
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4();
  const delta = new T.Vector3();
  function reset() {
    show();
    uPaneAmount.value = 0;
    uPane.value = fallback;
  }
  function reflect(
    renderer: T.WebGLRenderer,
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    now: number,
  ) {
    if (uLayer.value !== 0 && uLayer.value !== 7 && uLayer.value !== 5) return;
    const reach = small ? 20 : 38;
    for (const { position, normal, bounds } of doors) {
      const d = delta.subVectors(camera.position, position).length();
      if (d >= reach || delta.dot(normal) < 0.1) continue;
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      if (!frustum.setFromProjectionMatrix(matrix).intersectsSphere(bounds)) continue;
      projection.capture(renderer, scene, camera, now, light, position, normal);
      uPane.value = projection.texture;
      uPanePlane.value.set(normal.x, normal.y, normal.z, -normal.dot(position));
      uPaneAmount.value = 1 - T.MathUtils.smoothstep(d, reach * 0.6, reach);
      uPaneMatrix.value.copy(projection.transform);
      return;
    }
  }
  return { reset, reflect, approach, show };
}

// Raised, gold traditional characters visible above the short west entrance (VT175).
// The letter mask is generated locally, with a narrow bevel and cast shadow.
function concertLettering(light: Light) {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 1152;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'bold 142px "Songti TC","Songti SC","Noto Serif CJK TC","PMingLiU",serif';
  const name = "陳華春音樂廳";
  for (const [i, c] of Array.from(name).entries()) {
    const y = 192 * (i + 0.525);
    ctx.shadowColor = "rgba(36,25,10,.8)";
    ctx.shadowOffsetY = 6;
    ctx.shadowOffsetX = 5;
    ctx.shadowBlur = 5;
    ctx.fillStyle = "#45321b";
    ctx.fillText(c, 96, y + 3);
    ctx.shadowColor = "transparent";
    ctx.fillStyle = "#fff3c5";
    ctx.fillText(c, 95, y - 2);
    const metal = ctx.createLinearGradient(58, y - 60, 122, y + 63);
    for (const [u, col] of [
      [0, "#fbdf8e"],
      [0.32, "#a77324"],
      [0.53, "#ffe486"],
      [0.7, "#9c6926"],
      [1, "#ebc475"],
    ] as const)
      metal.addColorStop(u, col);
    ctx.fillStyle = metal;
    ctx.fillText(c, 96, y);
  }
  const mask = new T.CanvasTexture(canvas);
  mask.anisotropy = 4;
  const mat = new T.ShaderMaterial({
    uniforms: { ink: { value: mask }, night: light.uniforms.uNight },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 tc;
    void main(){tc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 tc;uniform sampler2D ink;uniform float night;
    void main(){vec4 c=texture2D(ink,tc);gl_FragColor=vec4(c.rgb*(1.-.26*night),c.a);}`,
  });
  const sign = new T.Mesh(new T.PlaneGeometry(1.02, 6.12), mat);
  const p = offset(concertDoor, 0, 0.36);
  sign.name = "013 · " + name;
  sign.position.set(p.x, concertFront.titleHeight, p.z);
  sign.rotation.y = concertDoor.yaw;
  return sign;
}
