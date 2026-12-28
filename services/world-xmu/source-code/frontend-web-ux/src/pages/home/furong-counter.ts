import * as T from "three";
import { disk, type Campus } from "./campus";
import { furongSupperStations } from "./furong-supper-plan";
import { furongSupperWindowName } from "./furong-supper-visual-state";
import { createFurongTray } from "./furong-tray";
import { studyLight } from "./light-study";
import { partition } from "./stairwell";
import { walks } from "./walk-surfaces";

const width = 7.32;
const steel = "#a3ada8";
const darkSteel = "#606d67";
const glaze = "#e7e5d3";
const displayWall = new T.BoxGeometry();
displayWall.userData.finish = new T.MeshLambertMaterial({
  emissive: 0x514c3f,
  emissiveIntensity: 0.25,
});
const warmWall = new T.BoxGeometry();
warmWall.userData.finish = new T.MeshLambertMaterial({
  emissive: 0xb77142,
  emissiveIntensity: 0.5,
});
const lightStrip = new T.BoxGeometry();
lightStrip.userData.finish = new T.MeshBasicMaterial();
const crock = new T.LatheGeometry(
  [
    new T.Vector2(0, 0),
    new T.Vector2(0.63, 0),
    new T.Vector2(0.81, 0.1),
    new T.Vector2(0.96, 0.62),
    new T.Vector2(1, 0.74),
    new T.Vector2(0.88, 0.79),
    new T.Vector2(0.7, 0.93),
    new T.Vector2(0.15, 0.93),
    new T.Vector2(0.12, 1),
    new T.Vector2(0, 1),
  ],
  16,
);

function bowls(c: Campus, u: number, y: number, v: number, count: number, tint = glaze) {
  for (let i = 0; i < count; i++)
    c.add(crock, u, y + 0.042 * i, v, 0.135 + i * 0.003, 0.084, 0.135 + i * 0.003, tint);
}

function coveredPan(c: Campus, u: number, y: number, v: number, w: number) {
  c.box(u, y + 0.048, v, w, 0.096, 0.45, darkSteel);
  c.box(u, y + 0.106, v, w + 0.03, 0.035, 0.472, steel);
  c.box(u, y + 0.142, v, 0.12, 0.044, 0.036, darkSteel);
}

export function furongCounter(
  c: Campus,
  u: number,
  y: number,
  v: number,
  name: string,
  color: string,
  level: 1 | 2 | 3,
  index: number,
) {
  const half = width / 2;
  const serving = level === furongSupperStations.floor && u === furongSupperStations.counter.u;
  // Keep the old counter footprint, including the recessed preparation side.
  partition(c, [u - half, u + half, v - 1.7, v + 0.5], y, y + 1.02, color);
  c.box(u, y + 0.11, v + 0.507, width, 0.16, 0.033, "#6b5950");
  c.box(u, y + 0.87, v + 0.514, width, 0.027, 0.037, "#ae9982");
  for (let i = -5; i <= 5; i++)
    c.box(u + i * 0.556, y + 0.49, v + 0.519, 0.016, 0.74, 0.02, "#a8917e");
  c.box(u, y + 1.05, v, width + 0.11, 0.094, 1.18, "#e4d9c5");
  c.box(u, y + 2.63, v - 0.55, width, 0.16, 2.17, "#d7c7a5");
  c.box(u, y + 2.42, v + 0.41, width, 0.53, 0.24, color);
  c.sign(
    name,
    u,
    y + 2.44,
    v + 0.551,
    width - 0.23,
    0.42,
    color,
    "#fff2d5",
    0,
    `furong-counter-${level}-${index}`,
  );
  for (const side of [-1, 1]) {
    c.box(u + side * (half - 0.051), y + 1.68, v + 0.16, 0.102, 1.24, 0.15, "#887763");
    c.box(u + side * (half - 0.029), y + 1.79, v - 0.84, 0.058, 1.38, 1.32, "#b4a38d");
  }

  const back = v - 1.62;
  c.add(
    serving ? warmWall : displayWall,
    u,
    y + 1.78,
    back,
    width - 0.12,
    1.42,
    0.13,
    serving ? "#e6d1ad" : level === 2 ? "#c9d0c5" : "#d9cec0",
  );
  for (const h of [1.24, 1.55, 1.86, 2.17])
    c.box(u, y + h, back + 0.068, width - 0.14, 0.012, 0.014, "#988b79");
  for (let j = -6; j <= 6; j++)
    c.box(u + j * 0.5, y + 1.8, back + 0.068, 0.015, 1.22, 0.014, "#a09281");
  c.box(u, y + 1.16, v - 1.24, width - 0.26, 0.073, 0.61, steel);
  c.box(u, y + 2.085, v - 1.38, width - 0.42, 0.053, 0.42, darkSteel);
  for (const side of [-1, 1])
    c.box(u + side * 2.74, y + 1.96, v - 1.49, 0.043, 0.22, 0.13, darkSteel);
  for (const x of [u - 2.23, u + 2.26]) bowls(c, x, y + 2.112, v - 1.29, 3);
  c.box(u, y + 2.29, v - 0.54, width - 0.4, 0.058, 0.27, "#aaa091");
  c.add(
    lightStrip,
    u,
    y + 2.255,
    v - 0.54,
    width - 0.71,
    0.027,
    0.19,
    serving ? "#ffda97" : "#d1c6aa",
  );

  if (serving) {
    supperWindow(c, y, color);
    return;
  }
  for (const x of [u - 1.67, u + 0.08, u + 1.9]) {
    if ((level === 2 && index !== 2) || (level === 3 && index % 2 === 0)) {
      c.add(crock, x, y + 1.193, v - 1.12, 0.225, 0.27, 0.213, index === 1 ? "#5a4031" : steel);
      c.box(x, y + 1.32, v - 1.12, 0.61, 0.047, 0.035, darkSteel);
    } else coveredPan(c, x, y + 1.197, v - 1.15, 0.71);
  }
  coveredPan(c, u - 2.27, y + 1.096, v - 0.13, 0.6);
  bowls(c, u + 2.36, y + 1.1, v - 0.16, 4);
  c.box(u + 0.25, y + 1.123, v + 0.079, 1.32, 0.052, 0.53, "#9fa89e");
}

function supperWindow(c: Campus, y: number, color: string) {
  const { counter, order, collect } = furongSupperStations;
  const { u, v } = counter;
  const pot = collect.u - 0.71;
  c.add(disk, pot, y + 1.252, v - 0.18, 0.31, 0.31, 0.295, "#9b9f94");
  c.add(disk, pot, y + 1.413, v - 0.18, 0.28, 0.018, 0.263, "#ae773d");
  c.box(pot, y + 1.316, v - 0.18, 0.82, 0.055, 0.077, darkSteel);
  c.box(pot - 0.091, y + 1.437, v - 0.31, 0.057, 0.043, 0.46, steel, 0.22, 0, 0.16);
  for (const x of [order.u - 0.68, order.u, order.u + 0.68])
    coveredPan(c, x, y + 1.194, v - 1.07, 0.57);
  bowls(c, collect.u + 1.15, y + 1.102, v - 0.15, 4);
  c.box(collect.u, y + 1.102, v + 0.303, 0.78, 0.012, 0.516, "#748d75");
  c.sign(
    "模拟夜宵",
    u,
    y + 2.053,
    v + 0.532,
    1.56,
    0.274,
    color,
    "#fff4ca",
    0,
    "furong-supper-label",
  );
  for (const [point, label, ink] of [
    [order, "点单", "#8a4a30"],
    [collect, "取餐", "#346056"],
  ] as const) {
    c.box(point.u, y + 1.951, v + 0.41, 1.04, 0.283, 0.051, ink);
    c.sign(
      label,
      point.u,
      y + 1.951,
      v + 0.44,
      0.98,
      0.247,
      ink,
      "#fff2d6",
      0,
      `furong-supper-${label}`,
    );
    c.box(point.u, y + 0.01, point.v, 0.94, 0.016, 0.047, ink);
  }
  // Reuse the pedestrian attendant batch. Its look-up and elbow movement
  // remain visible beyond the counter, without another animated avatar rig.
  walks(c).attendants.push({
    ...c.project(collect.u - 0.16, v - 0.62),
    angle: c.axis,
    y: c.base! + y,
    cashier: false,
  });

  const group = new T.Group();
  const at = c.project(u, v);
  group.name = furongSupperWindowName;
  group.position.set(at.x, c.base! + y, at.z);
  group.rotation.y = c.axis;
  c.scene.add(group);
  addSpill(group);
  const steamTime = addSteam(group, pot - u);
  const { mesh: tray } = createFurongTray();
  tray.name = "Furong · supper handoff tray";
  tray.visible = false;
  group.add(tray);
  let servingSince: number | undefined;
  group.userData.updateSupper = (time: number, ordered: boolean) => {
    steamTime.value = time % 600;
    tray.visible = ordered;
    if (!ordered) {
      servingSince = undefined;
      return;
    }
    servingSince ??= time;
    const slide = T.MathUtils.smoothstep(time - servingSince, 0.08, 0.54);
    tray.position.set(collect.u - u - 0.13 * (1 - slide), 1.111, -0.27 + slide * 0.573);
  };
}

function addSpill(group: T.Group) {
  const geometry = new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
  const colors = new Float32Array(geometry.getAttribute("position").count * 4);
  const amber = new T.Color("#ffb665");
  for (let i = 0; i < colors.length; i += 4) {
    colors[i] = amber.r;
    colors[i + 1] = amber.g;
    colors[i + 2] = amber.b;
  }
  colors[3] = 0.31;
  geometry.setAttribute("color", new T.BufferAttribute(colors, 4));
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  material.onBeforeRender = () => {
    material.opacity =
      0.28 + 0.64 * studyLight.nightWeight.value + 0.39 * studyLight.amberWeight.value;
  };
  const spot = new T.Mesh(geometry, material);
  spot.name = "Furong · warm counter spill";
  spot.position.set(0, 0.019, 2.23);
  spot.scale.set(4.21, 1, 2.37);
  spot.userData.ground = true;
  group.add(spot);
}

function addSteam(group: T.Group, u: number) {
  const count = 15;
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(3 * count), 3));
  geometry.setAttribute(
    "seed",
    new T.Float32BufferAttribute(
      Array.from({ length: count }, (_, i) => i / count),
      1,
    ),
  );
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 0.36, 0), 0.83);
  const time = { value: 0 };
  const viewport = new T.Vector4();
  const height = { value: 480 };
  const material = new T.ShaderMaterial({
    uniforms: { time, height },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float seed;
      uniform float time, height;
      varying float density;
      varying float swirl;
      void main() {
        float age = fract(seed + time * .43);
        float wave = seed * 37.2 + 7. * age;
        vec3 local = vec3(sin(wave) * (.05 + .14 * age), age * .74,
                          cos(wave * .81) * (.07 + .09 * age));
        vec4 p = modelViewMatrix * vec4(local, 1.);
        gl_Position = projectionMatrix * p;
        gl_PointSize = clamp((.13 + age * .19) * height * projectionMatrix[1][1] / max(.12, -p.z), 1., 86.);
        density = sin(3.14159 * age) * (1. - age);
        swirl = wave;
      }
    `,
    fragmentShader: `
      varying float density, swirl;
      void main() {
        vec2 p = 2. * gl_PointCoord - 1.;
        float r = length(p * vec2(1.1, .91));
        float tuft = (1. - smoothstep(.04, 1., r)) * (.74 + .26 * sin(7. * p.x + 5. * p.y + swirl));
        gl_FragColor = vec4(.81, .77, .68, density * tuft * .26);
        #include <colorspace_fragment>
      }
    `,
  });
  material.onBeforeRender = (renderer) => {
    height.value = renderer.getCurrentViewport(viewport).w;
  };
  const steam = new T.Points(geometry, material);
  steam.name = "Furong · pot vapour";
  steam.position.set(u, 1.43, -0.18);
  group.add(steam);
  return time;
}
