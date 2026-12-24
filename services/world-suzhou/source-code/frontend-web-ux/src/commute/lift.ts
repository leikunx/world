import * as T from "three";
import { Batch } from "../mesh";
import { Display, Wood } from "../finishes";
import { lobby, liftDoor, type Office } from "./offices";
import { signage } from "./signage";
import type { Level } from "./levels";
import type { Pose } from "../geography";
import { delta } from "./routes";
import { dispose } from "../region/blocks";

const axis = Math.PI / 2;
const at = 6.23;
const z = liftDoor[1];
const steel = 0xb5bdbd,
  shadow = 0x213c44,
  wood = 0xbd8953;

export function lift(scene: T.Scene, o: Office, material: T.Material) {
  const [x, v] = lobby(o);
  const cabin = new T.Group();
  cabin.name = o.name + " · 客梯";
  cabin.position.set(x, 0, v);
  cabin.rotation.y = -o.angle;
  const frame = new Batch();
  // Enclosed car, 1.3 m clear opening, recessed two-leaf sliding doors.
  frame.box(at, 0.092, z, 2.14, 0.078, 2.5, 0x59636b);
  frame.box(at, 2.96, z, 2.14, 0.13, 2.5, shadow);
  frame.box(at + 1.01, 1.52, z, 0.12, 2.88, 2.5, steel);
  for (const s of [-1, 1]) {
    frame.box(at, 1.52, z + s * 1.19, 2.14, 2.88, 0.12, shadow);
    frame.surface = Wood;
    for (let i = 0; i < 5; i++)
      frame.box(5.48 + i * 0.363, 1.51, z + s * 1.115, 0.352, 2.61, 0.042, wood);
    frame.surface = 0;
    frame.box(at, 1.02, z + s * 1.034, 1.72, 0.065, 0.079, steel);
    frame.box(5.22, 1.42, z + s * 0.945, 0.12, 2.6, 0.61, steel);
    frame.box(5.175, 1.48, z + s * 0.697, 0.115, 2.79, 0.065, shadow);
    frame.box(5.149, 1.53, z + s * 1.04, 0.068, 0.61, 0.205, shadow);
    frame.surface = Display;
    for (const y of [1.43, 1.64]) frame.box(5.106, y, z + s * 1.04, 0.021, 0.113, 0.114, 0x9beedf);
    frame.surface = 0;
  }
  frame.box(at + 0.858, 1.024, z, 0.066, 0.065, 1.94, steel);
  frame.box(5.22, 2.713, z, 0.125, 0.465, 2.5, shadow);
  frame.box(5.207, 0.145, z, 0.305, 0.032, 1.325, steel);
  frame.surface = Display;
  frame.box(at, 2.88, z, 1.56, 0.04, 1.55, 0xfff3d2);
  cabin.add(frame.finish("电梯轿厢", material));
  cabin.add(
    signage([
      {
        at: [5.152, 2.703, z],
        angle: axis,
        w: 1.63,
        h: 0.342,
        title: "电梯  ↑ ↓",
        color: "#154655",
      },
    ]),
  );
  const leaves = [-1, 1].map((sign) => {
    const leaf = new Batch();
    leaf.box(5.308, 1.337, z + sign * 0.325, 0.052, 2.404, 0.656, 0x939fa4);
    leaf.box(5.278, 1.338, z + sign * 0.023, 0.016, 2.395, 0.03, 0x4a595e);
    for (const h of [0.43, 2.24])
      leaf.box(5.277, h, z + sign * 0.327, 0.017, 0.017, 0.625, 0xeac589);
    const mesh = leaf.finish("电梯门", material);
    cabin.add(mesh);
    return (k: number) => {
      mesh.position.z = sign * k * 0.652;
    };
  });
  scene.add(cabin);
  let indicator: T.Mesh | undefined;
  function display(text: string) {
    if (indicator) dispose(indicator);
    indicator = signage([
      {
        at: [5.42, 2.699, z],
        angle: -axis,
        w: 1.13,
        h: 0.303,
        title: text,
        color: "#163141",
        ink: "#81ffeb",
      },
    ]);
    cabin.add(indicator);
  }
  function door(open: number) {
    for (const set of leaves) set(open);
  }
  function ride(player: Pose, from: Level, to: Level, swap: () => void) {
    const face = o.angle + axis,
      exit = face - Math.PI;
    const turn = delta(player.yaw - face),
      entrance = player.pitch;
    const travel = 0.87 + Math.abs(to.height - from.height) / 10.5;
    let t = 0,
      swapped = false;
    const ease = (a: number, d: number) => T.MathUtils.smootherstep(t, a, a + d);
    display(to.label + "  ·  " + to.name);
    return (dt: number) => {
      t += dt;
      const liftStart = 2.83,
        landing = liftStart + travel;
      const enter = ease(0.55, 0.96),
        out = ease(landing + 0.56, 0.97);
      const [px, pz] = lobby(o, T.MathUtils.lerp(liftDoor[0], at, enter - out), z);
      player.x = px;
      player.z = pz;
      player.yaw = face + turn * (1 - ease(0, 0.48)) - Math.PI * ease(1.31, 0.92);
      player.pitch =
        entrance * (1 - ease(0, 0.47)) + 0.858 * ease(1.38, 1.06) * (1 - ease(landing, 0.89));
      door(ease(0.11, 0.54) - ease(2.2, 0.55) + ease(landing, 0.55) - ease(landing + 1.44, 0.48));
      const k = ease(liftStart, travel);
      cabin.position.y = T.MathUtils.lerp(from.height, to.height, k);
      if (!swapped && k >= 0.5) {
        swapped = true;
        swap();
      }
      if (t < landing + 1.95) return false;
      player.yaw = exit;
      player.pitch = -0.034;
      return true;
    };
  }
  return {
    ride,
    arrive(height: number) {
      cabin.position.y = height;
    },
    get height() {
      return cabin.position.y;
    },
    dispose() {
      dispose(cabin);
    },
  };
}
