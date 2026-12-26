import * as T from "three";
import { gatePoint, gates } from "./gates";
import { terrainHeight } from "./relief";

type GroundPoint = readonly [x: number, z: number, height: number];

type Riddle = {
  id: string;
  clue: string;
  hint: string;
  place: string;
  site: string;
  eye: GroundPoint;
  landmark: GroundPoint;
  perch: GroundPoint;
  light: number;
};

// The first three eyes follow the ground-level lenses in viewpoints.ts.
// The two eastern approaches follow the surveyed thresholds in gates.ts.
function entrance(id: "haiyun" | "apartments", side: number) {
  const gate = gates.find((item) => item.id === id)!;
  const { x, z } = gatePoint(gate, 0, gate.width * 0.65);
  const perch = gatePoint(gate, side, gate.width * 0.65 - 7.7);
  return {
    eye: [x, z, 2.12] as const,
    landmark: [gate.x, gate.z, 2.16] as const,
    perch: [perch.x, perch.z, 0.035] as const,
  };
}

export const riddles: readonly Riddle[] = [
  {
    id: "sanjia",
    clue: "三条路在树荫里交会，有个地方以三户人家为名。",
    hint: "三家村广场。循橘红花瓣看向广场边。",
    place: "三家村广场",
    site: "stop-12",
    eye: [-506, -93, 2.46],
    landmark: [-490, -110, 2.5],
    perch: [-497.1, -96.8, 0.035],
    light: 0,
  },
  {
    id: "law",
    clue: "海滨路边有一道长梯，拾级而上便能听见关于公正的辩论。",
    hint: "法学院。狐影在长梯前的路边。",
    place: "法学院",
    site: "b388776",
    eye: [245, 227, 2.7],
    landmark: [245, 254, 2.1],
    perch: [242.25, 233.65, 0.035],
    light: 3,
  },
  {
    id: "arts",
    clue: "两院之间，先去能听见琴声的地方。",
    hint: "艺术学院。看西院前坪，沿花瓣走向弧形台阶。",
    place: "艺术学院",
    site: "b389900",
    eye: [432.8, 411.15, 1.84],
    landmark: [462.2, 397.24, 6.57],
    perch: [440.1, 407.45, 0.035],
    light: 0,
  },
  {
    id: "haiyun",
    clue: "海声藏进园名。过东侧的门廊和斑马线，就到了教学区。",
    hint: "海韵园。门廊外的斑马线旁有一串花瓣。",
    place: "海韵园",
    site: "stop-18",
    ...entrance("haiyun", -3.35),
    light: 1,
  },
  {
    id: "apartments",
    clue: "跨过北路弯道，书包把自己带回宿舍。",
    hint: "海韵学生公寓。看主入口外靠门房的一侧。",
    place: "海韵学生公寓",
    site: "stop-17",
    ...entrance("apartments", 3.7),
    light: 3,
  },
];

function at([x, z, height]: GroundPoint) {
  return new T.Vector3(x, terrainHeight(x, z) + height, z);
}

export function foxView(riddle: Riddle) {
  const eye = at(riddle.eye);
  const landmark = at(riddle.landmark);
  const perch = at(riddle.perch);
  const aim = new T.PerspectiveCamera();
  aim.position.copy(eye);
  aim.lookAt(landmark);
  const start = new T.Euler().setFromQuaternion(aim.quaternion, "YXZ");
  aim.lookAt(perch.clone().add(new T.Vector3(0, 0.59, 0)));
  const target = new T.Euler().setFromQuaternion(aim.quaternion, "YXZ");
  // Keep the first view recognisable as the campus approach while keeping
  // enough of the pavement in frame to read the first petals.
  start.x = T.MathUtils.lerp(start.x, target.x, 0.41);
  target.y = start.y + Math.atan2(Math.sin(target.y - start.y), Math.cos(target.y - start.y));
  return { eye, landmark, perch, start, target };
}

// Protect a useful horizontal field when the display rotates. The viewport
// still belongs to the game renderer.
export function foxFov(aspect: number) {
  return T.MathUtils.clamp(T.MathUtils.radToDeg(2 * Math.atan(0.49 / aspect)), 49, 88);
}
