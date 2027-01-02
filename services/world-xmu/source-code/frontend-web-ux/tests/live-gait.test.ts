import { expect, test } from "bun:test";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Peer } from "@libraries/xmu-multiplayer/protocol";
import { Campus } from "../src/pages/home/campus";
import { Game, groundLevel } from "../src/pages/home/game";
import { haiyunNeighbors } from "../src/pages/home/haiyun-neighbors";
import { libraryLocal, libraryPoint } from "../src/pages/home/library-frame";
import { library, libraryProfile } from "../src/pages/home/library-steps";
import { costume } from "../src/pages/home/live-costume";

const peer: Peer = {
  id: "0123456789",
  name: "同伴",
  avatar: "lanyu",
  skin: 0,
  mode: "foot",
  x: 1324.4,
  y: 16.88,
  z: -583.1,
  yaw: 0.856,
  speed: 4.35,
  electric: false,
};

const loader = new GLTFLoader().register(() => ({
  name: "rig-only",
  loadTexture: async () => new T.Texture(),
}));
function loadAvatar(name: string) {
  return Bun.file(new URL(`../public/assets/${name}.glb`, import.meta.url))
    .arrayBuffer()
    .then((bytes) => loader.parseAsync(bytes, ""));
}
const asset = loadAvatar("lanyu");

// CampusVisitors interpolates the carrier independently of the packet.
// Include both the 25 mm label lift and the model's reversed forward axis.
async function visitor(
  site?: Game,
  character: "lanyu" | "changfeng" | "qitang" | "yelan" = "lanyu",
) {
  const root = new T.Group();
  const group = new T.Group();
  const avatar = character === "changfeng" ? character : "lanyu";
  const model = character === "lanyu" ? await asset : await loadAvatar(character);
  const rig = costume(model, { ...peer, avatar, character }, group, site);
  const bone = (name: string) => rig.model.getObjectByName(name)!;
  const feet = ["L", "R"].map((side) => {
    const boot = bone("Boot_" + side);
    const point = boot.getWorldPosition(new T.Vector3());
    const centre = boot.worldToLocal(
      point.add(
        new T.Vector3(side === "L" ? 0.004 : -0.004, -point.y, point.y > 0.12 ? 0.043 : 0.041),
      ),
    );
    return () => boot.localToWorld(centre.clone());
  });
  rig.model.rotation.y = Math.PI;
  group.add(rig.model);
  root.add(group);
  root.position.set(peer.x, peer.y + 0.025, peer.z);
  root.rotation.y = -peer.yaw;
  function move(distance: number) {
    root.position.x += Math.sin(peer.yaw) * distance;
    root.position.z -= Math.cos(peer.yaw) * distance;
  }
  return { ...rig, root, bone, move, soles: () => feet.map((read) => read()) };
}

// A heel corner can still touch the upper tread after the shoe's
// centre has crossed over the next one. Measure the skinned boots.
function bootGaps(
  rig: Awaited<ReturnType<typeof visitor>>,
  site?: Game,
  surfaceAt?: (point: T.Vector3) => number | undefined,
) {
  return skinGaps(rig, "Boot", site, surfaceAt);
}

function skinGaps(
  rig: Awaited<ReturnType<typeof visitor>>,
  bone: "Boot" | "Shin",
  site?: Game,
  surfaceAt?: (point: T.Vector3) => number | undefined,
) {
  const point = new T.Vector3();
  rig.root.updateMatrixWorld(true);
  const lowest = [Infinity, Infinity];
  rig.model.traverseVisible((node) => {
    if (!(node instanceof T.SkinnedMesh)) return;
    const ankles = ["L", "R"].map((side) =>
      node.skeleton.bones.indexOf(rig.bone(bone + "_" + side) as T.Bone),
    );
    const index = node.geometry.getAttribute("skinIndex");
    const weights = node.geometry.getAttribute("skinWeight");
    for (let i = 0; i < index.count; i++) {
      for (let k = 0; k < 4; k++) {
        if (weights.getComponent(i, k) < 0.8) continue;
        const side = ankles.indexOf(index.getComponent(i, k));
        if (side < 0) continue;
        node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld);
        const surface = site
          ? (site.walks?.sample(point.x, point.z)?.y ??
            site.pavementHeight(point.x, point.z) ??
            groundLevel(point.x, point.z))
          : peer.y;
        lowest[side] = Math.min(lowest[side]!, point.y - (surfaceAt?.(point) ?? surface));
      }
    }
  });
  return lowest;
}

test("a walking visitor carries the free shoe steadily between packets", async () => {
  for (const hz of [12, 60]) {
    // A walking peer can briefly enter the jog blend as the carrier catches up.
    for (const speed of [1.52, 1.8, 2, 2.2]) {
      const rig = await visitor(undefined, "changfeng");
      const dt = 1 / hz;
      const walker = { ...peer, character: "changfeng", speed };
      try {
        rig.animate({ ...walker, speed: 0 }, dt);
        const planted = [0, 0];
        let last = rig.soles();
        for (let i = 0; i < 4 * hz; i++) {
          rig.move(speed * dt);
          rig.animate(walker, dt);
          const soles = rig.soles();
          for (const [j, foot] of soles.entries()) {
            const travel = foot.distanceTo(last[j]!);
            expect(travel, `shoe ${j} at ${hz} Hz and ${speed} m/s`).toBeLessThan(0.105 * 60 * dt);
            if (foot.y - peer.y < 0.035 && travel < 0.01) planted[j]!++;
          }
          last = soles;
        }
        expect(Math.min(...planted)).toBeGreaterThan(1);
      } finally {
        rig.dispose();
      }
    }
  }
});

test("a late turn of a sprinting visitor pivots on a fixed shoe", async () => {
  const rig = await visitor();
  const dt = 1 / 60;
  const sprint = { ...peer, speed: 10 };
  try {
    rig.animate(sprint, dt);
    for (let i = 0; i < 73; i++) {
      rig.move(sprint.speed * dt);
      rig.animate(sprint, dt);
    }
    // Two network positions can reverse motion almost instantly while
    // the heading takes the full 200 ms packet interval to turn.
    let last = rig.soles();
    let previousGap = bootGaps(rig);
    let contacts = 0;
    for (let i = 1; i <= 12; i++) {
      rig.move(-9.6 * dt);
      rig.root.rotation.y = -peer.yaw + (Math.PI * i) / 12;
      rig.animate(sprint, dt);
      const soles = rig.soles();
      const clearance = bootGaps(rig);
      for (const [side, p] of soles.entries()) {
        const q = last[side]!;
        if (Math.max(clearance[side]!, previousGap[side]!) >= 0.025) continue;
        contacts++;
        expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(0.035);
      }
      last = soles;
      previousGap = clearance;
    }
    expect(contacts).toBeGreaterThan(0);
  } finally {
    rig.dispose();
  }
});

for (const hz of [30, 60]) {
  const dt = 1 / hz;

  test(`nearby visitor finishes planting after the last moving packet at ${hz} Hz`, async () => {
    const rig = await visitor();
    try {
      rig.animate(peer, dt);
      for (let i = 0; i < hz; i++) {
        rig.move(peer.speed * dt);
        rig.animate(peer, dt);
      }
      const settling = rig.animate(peer, dt);
      for (let i = 0; i < hz; i++) rig.animate(peer, dt);
      const planted = rig.soles();
      let drift = 0;
      for (let i = 0; i < hz; i++) {
        const redraw = rig.animate(peer, dt);
        expect(redraw).toBeFalsy();
        for (const [index, foot] of rig.soles().entries())
          drift = Math.max(drift, foot.distanceTo(planted[index]!));
      }
      expect(drift).toBeLessThan(0.002);
      for (const foot of planted) expect(Math.abs(foot.y - peer.y)).toBeLessThan(0.022);
      expect(settling).toBe(true);
    } finally {
      rig.dispose();
    }
  });

  test(`visible travel still alternates planted feet after a zero speed packet at ${hz} Hz`, async () => {
    const rig = await visitor();
    const stopped = { ...peer, speed: 0 };
    try {
      rig.animate(stopped, dt);
      for (const speed of [1.45, 4.35, 10]) {
        const lift = [0, 0];
        const contacts = [0, 0];
        let last = rig.soles();
        for (let i = 0; i < 2 * hz; i++) {
          rig.move(speed * dt);
          rig.animate(stopped, dt);
          const soles = rig.soles();
          for (const [j, foot] of soles.entries()) {
            if (i < hz / 3) continue;
            const height = foot.y - peer.y;
            lift[j] = Math.max(lift[j]!, height);
            if (height < 0.045 && foot.distanceTo(last[j]!) < 0.015) contacts[j]!++;
          }
          last = soles;
        }
        expect(Math.min(...lift), "lift at " + speed).toBeGreaterThan(0.06);
        expect(Math.min(...contacts), "contact at " + speed).toBeGreaterThan(1);
      }
    } finally {
      rig.dispose();
    }
  });
}

test("short catch-up intervals at idle render rate keep sprinting, cuts and returns replant", async () => {
  const rig = await visitor();
  const dt = 1 / 12;
  const sprint = { ...peer, speed: 10 };
  const stationary = () => {
    const [left, right] = rig.soles();
    for (const foot of [left!, right!])
      expect(Math.abs(foot.y - (rig.root.position.y - 0.025))).toBeLessThan(0.022);
    expect(left!.distanceTo(right!)).toBeLessThan(0.4);
  };
  try {
    rig.animate(sprint, dt);
    // Held at the 5 Hz sender. The observer catches up the final 1.24 m
    // in one 83 ms frame, as on the Haiyun straight.
    for (let i = 0; i < 6; i++) {
      rig.move(10 * dt);
      rig.animate(sprint, dt);
    }
    rig.move(1.24);
    expect(rig.animate(sprint, dt)).toBe(true);
    rig.move(65);
    rig.root.position.y += 4;
    rig.animate(sprint, dt);
    stationary();
    rig.move(0.4);
    rig.animate(sprint, dt);
    rig.animate(sprint, dt, undefined, false);
    rig.move(-0.7);
    rig.animate(sprint, dt);
    stationary();
    rig.move(0.4);
    rig.animate(sprint, dt);
    rig.move(-0.8);
    rig.animate(sprint, 0.18);
    stationary();
  } finally {
    rig.dispose();
  }
});

test("a streamed W16 step supports a visitor between two height packets, never an upper deck", async () => {
  const game = new Game();
  const rig = await visitor(game);
  try {
    // On descent the observer still sees the upper tread under the left heel.
    // The carrier has already dropped 10 cm towards the next packet.
    rig.root.position.set(701.95, 20.0174, 407.8646);
    rig.root.rotation.y = -2.063;
    rig.animate(peer, 1 / 60);
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    for (let i = 0; i < 60; i++) rig.animate(peer, 1 / 60);
    const gaps = rig.soles().map((foot) => foot.y - game.walks!.sample(foot.x, foot.z)!.y);
    expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
    expect(Math.min(...gaps)).toBeLessThan(0.022);
    rig.root.position.y += 5;
    rig.animate(peer, 1 / 60);
    for (const sole of rig.soles())
      expect(Math.abs(sole.y - (rig.root.position.y - 0.025))).toBeLessThan(0.022);
  } finally {
    rig.dispose();
  }
});

// The displayed body can pause even though the last speed packet still
// says walk. Compare each boot with itself over successive display frames.
function trackBoots(rig: Awaited<ReturnType<typeof visitor>>) {
  let previous = rig.soles();
  return (z: number, y: number, dt = 1 / 60, check = false) => {
    rig.root.position.set(701.95, y, z);
    rig.animate({ ...peer, speed: 0.73 }, dt);
    const feet = rig.soles();
    if (check) {
      for (const [j, foot] of feet.entries())
        expect(Math.abs(foot.y - previous[j]!.y), `boot ${j} at ${z}`).toBeLessThan(0.105);
    }
    previous = feet;
  };
}

test("the trailing boot of an uphill visitor clears the last riser without popping up", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  for (const approach of [7, 10, 20, 25, 29, 31, 33]) {
    const rig = await visitor(game);
    try {
      rig.root.rotation.y = 0;
      const frame = trackBoots(rig);
      for (let i = approach; i >= 0; i--)
        frame(407.9 + i * 0.01, 19.955 - 0.17 * T.MathUtils.clamp((i - 10) / 20, 0, 1));
      // A late update is followed by small uphill moves at 60 Hz.
      frame(407.8, 20.037, 1 / 6);
      // Anticipating toe-off must still leave a supporting foot
      // while the front boot finishes crossing the top edge.
      function climb(z: number, y: number) {
        frame(z, y, 1 / 60, true);
        const gap = Math.min(...bootGaps(rig, game));
        expect(gap).toBeGreaterThan(-0.006);
        expect(gap, `approach ${approach} at ${z}`).toBeLessThan(0.025);
      }
      for (let i = 1; i <= 5; i++) climb(407.8 - i * 0.015, 20.037 + i * 0.013);
      for (let i = 1; i <= 12; i++) climb(407.725 - i * 0.01, 20.102 + i * 0.001);
    } finally {
      rig.dispose();
    }
  }
});

test("a running visitor clears the landing when a long stride carries past the stairs", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, speed = 2.17, dt = 1 / 60) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    for (let i = 0; i < 20; i++) draw(408.67, 19.705, 0);
    for (let i = 1; i <= 12; i++) draw(408.67 - 0.00127 * i, 19.705 + 0.00016 * i, 1.94);
    for (let i = 0; i < 8; i++) draw(408.6286 - 0.0423 * i, 19.7193 + 0.02 * i);
    // Interpolation pauses on a tread before the last two position updates.
    for (let i = 0; i < 3; i++) draw(408.13, 19.955, 2.17, 1 / 12);
    draw(408.046, 19.9878, 2.17, 0.1011);
    draw(408.028, 19.9948);
    draw(407.9935, 20.0082, 2.17, 1 / 30);
    for (let i = 1; i <= 4; i++) draw(407.9935 - 0.01725 * i, 20.0082 + 0.00675 * i);
    // The stop packet arrives before the carrier reaches the top.
    for (let i = 0; i < 10; i++) {
      const before = rig.soles();
      draw(407.8935 - 0.0462 * i, 20.0396 + 0.00653 * i, 0);
      expect(Math.min(...bootGaps(rig, game))).toBeGreaterThan(-0.006);
      for (const [j, sole] of rig.soles().entries()) {
        expect(Math.abs(sole.y - before[j]!.y), "boot " + j + " at frame " + i).toBeLessThan(0.105);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor running up several steps clears the risers without a sudden knee lift", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    const knees = () =>
      ["Shin_L", "Shin_R"].map((name) => rig.bone(name).getWorldPosition(new T.Vector3()).y);
    function draw(z: number, y: number) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed: 2.17 }, 1 / 60);
    }
    // The observer eases into a new packet, then sees the carrier
    // climb 23 cm before the next update from the runner.
    for (let i = 0; i < 20; i++) draw(408.67, 19.705);
    for (let i = 1; i <= 12; i++) draw(408.67 - 0.0023 * i, 19.705 + 0.0004 * i);
    for (let i = 1; i <= 11; i++) {
      const feet = rig.soles();
      const before = knees();
      draw(408.642 - 0.0478 * i, 19.71 + 0.0205 * i);
      expect(Math.min(...bootGaps(rig, game))).toBeGreaterThan(-0.006);
      for (const [j, knee] of knees().entries()) {
        expect(Math.abs(knee - before[j]!), `knee ${j} at frame ${i}`).toBeLessThan(0.105);
        expect(Math.abs(rig.soles()[j]!.y - feet[j]!.y), `shoe ${j} at frame ${i}`).toBeLessThan(
          0.105,
        );
      }
    }
  } finally {
    rig.dispose();
  }
});

for (const running of [false, true]) {
  test(`an interpolated ${running ? "run" : "stop"} uphill keeps the knee on a continuous path`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, "changfeng");
    try {
      rig.root.rotation.y = 0;
      const knees = () =>
        ["Shin_L", "Shin_R"].map((name) => rig.bone(name).getWorldPosition(new T.Vector3()).y);
      function draw(z: number, y: number, dt = 1 / 60, speed = running ? 2.17 : 0.73) {
        const before = knees();
        const soles = rig.soles();
        rig.root.position.set(701.95, y, z);
        rig.animate({ ...peer, speed }, dt);
        if (dt !== 1 / 60) return;
        const gap = Math.min(...bootGaps(rig, game));
        expect(gap).toBeGreaterThan(-0.006);
        if (!running) expect(gap).toBeLessThan(0.025);
        for (const [i, knee] of knees().entries()) {
          expect(Math.abs(knee - before[i]!), `knee ${i} at ${z}`).toBeLessThan(0.105);
          const sole = rig.soles()[i]!;
          expect(Math.abs(sole.y - soles[i]!.y)).toBeLessThan(0.105);
          if (!running) expect(sole.distanceTo(soles[i]!)).toBeLessThan(0.105);
        }
      }
      if (running) {
        // A late update near the top of the flight, then normal rendering resumes.
        draw(408.67, 19.705, 0.18);
        for (let i = 1; i <= 10; i++) draw(408.67 - i * 0.0019, 19.705 + i * 0.00016);
        draw(408.519, 19.758, 1 / 12);
        draw(408.261, 19.858, 1 / 12);
        draw(408.256, 19.86, 1 / 12);
        draw(408.202, 19.881);
        draw(408.149, 19.901);
        draw(408.049, 19.94, 0.0316);
        for (let i = 1; i <= 7; i++) draw(408.049 - i * 0.053, 19.94 + i * 0.0206);
      } else {
        // The displayed carrier still advances a little after the stop packet.
        draw(408.467, 19.742, 0.18);
        for (let i = 1; i <= 5; i++) draw(408.467 - i * 0.04, 19.742 + i * 0.008, 0.0294);
        for (let i = 1; i <= 11; i++) draw(408.265 - i * 0.0088, 19.782 + i * 0.00025);
        for (let i = 1; i <= 12; i++) draw(408.168 - i * 0.0015, 19.785 + i * 0.014, 1 / 60, 0);
      }
    } finally {
      rig.dispose();
    }
  });
}

for (const [ahead, steps, pause] of [
  [true, 18, 4],
  [true, 16, 9],
  [false, 16, 4],
] as const) {
  test(`a visitor stops twice uphill with the free shoe ${ahead ? "ahead" : "behind"} after ${pause} ticks`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, "changfeng");
    try {
      rig.root.rotation.y = 0;
      const knees = () =>
        ["Shin_L", "Shin_R"].map((name) => rig.bone(name).getWorldPosition(new T.Vector3()).y);
      function draw(z: number, y: number, speed: number, dt = 1 / 30) {
        rig.root.position.set(701.95, y, z);
        rig.animate({ ...peer, speed }, dt);
      }
      // The approach determines which foot is swinging at the second stop.
      const start = ahead ? 410.44 : 409.71;
      const first = ahead ? 408.56 : 408.55;
      const last = ahead ? 408.11 : 408.12;
      const approach = ahead ? 44 : 26;
      draw(start, 19.625, 0, 0.18);
      for (let i = 1; i <= approach; i++)
        draw(start + ((first - start) * i) / approach, 19.625 + (0.09 * i) / approach, 1.28);
      for (let i = 0; i < pause; i++) draw(first, 19.715, 0);
      for (let i = 1; i <= steps; i++)
        draw(
          first - ((ahead ? 0.45 : 0.41) * i) / steps,
          19.715 + ((ahead ? 0.24 : 0.23) * i) / steps,
          0.73,
        );
      // A zero-speed update can precede the last few centimetres of travel.
      if (!ahead)
        for (let i = 1; i <= 12; i++)
          draw(408.14 - (0.02 * i) / 12, 19.945 + (0.01 * i) / 12, 0, 1 / 60);
      for (let i = 0; i < 40; i++) {
        const before = knees();
        const soles = rig.soles();
        const dt = ahead ? 1 / 30 : ([0.032, 0.0174, 0.0507, 0.0497][i] ?? 1 / 60);
        draw(last, 19.955, 0, dt);
        const gap = Math.min(...bootGaps(rig, game));
        expect(gap).toBeGreaterThan(-0.006);
        expect(gap, `support at rest frame ${i}`).toBeLessThan(0.025);
        for (const [j, knee] of knees().entries()) {
          expect(Math.abs(knee - before[j]!)).toBeLessThan(0.105);
          expect(Math.abs(rig.soles()[j]!.y - soles[j]!.y)).toBeLessThan(0.105);
        }
      }
    } finally {
      rig.dispose();
    }
  });
}

for (const approach of [5, 16]) {
  test(`a visitor reversing downhill after ${approach} ticks keeps the upper boot still between packets`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, "changfeng");
    try {
      function draw(z: number, y: number, yaw: number, dt = 1 / 12, speed = 2.17) {
        rig.root.rotation.y = -yaw;
        rig.root.position.set(701.95, y, z);
        rig.animate({ ...peer, speed }, dt);
      }
      draw(408.67, 19.705, 0, 0.18, 0);
      for (let i = 1; i <= approach; i++)
        draw(408.67 - (1.03 * i) / approach, 19.705 + (0.41 * i) / approach, 0, 1 / 30);
      for (let i = 0; i < 15; i++) draw(407.64, 20.115, 0, 1 / 12, 0);
      // Rounded observer positions at the turn, with a repeated root on descent.
      draw(407.64458, 20.115, -0.06172);
      draw(407.66136, 20.115, -0.28785);
      draw(407.67804, 20.115, -0.51263);
      draw(407.84553, 20.0594, -1.41876);
      draw(408.04786, 19.99223, -2.51334);
      draw(408.16, 19.955, -3.12);
      const knee = () => rig.bone("Shin_R").getWorldPosition(new T.Vector3());
      for (const [z, y, yaw] of [
        [408.16, 19.955, -3.12],
        [408.16135, 19.95448, -3.12004],
      ] as const) {
        const heel = rig.soles()[1]!;
        const before = knee();
        draw(z, y, yaw);
        expect(Math.min(...bootGaps(rig, game))).toBeGreaterThan(-0.006);
        expect(rig.soles()[1]!.distanceTo(heel)).toBeLessThan(0.105);
        expect(knee().distanceTo(before)).toBeLessThan(0.105);
      }
    } finally {
      rig.dispose();
    }
  });
}

// The carrier is sampled independently of the speed packets. These W16
// positions include the long updates before the two short frames at the lip.
for (const { name, character, start, frames } of [
  {
    name: "a short landing before the upper riser",
    character: "changfeng",
    start: 408.5,
    frames: [
      [408.49685, 19.71701, 32.9],
      [408.4951, 19.71812, 16.7],
      [408.48645, 19.72362, 82.5],
      [408.48458, 19.72481, 17.9],
      [408.48297, 19.72584, 15.4],
      [408.47798, 19.72729, 50.3],
      [408.42866, 19.74167, 50.5],
      [408.39525, 19.75141, 34.2],
      [408.37855, 19.75627, 17.1],
      [408.29823, 19.76734, 172.9],
      [408.21842, 19.77833, 77.3],
      [408.18394, 19.78308, 33.4],
      [408.18227, 19.7865, 16.6],
      [408.1753, 19.80078, 16.7],
      [408.16837, 19.81497, 16.6],
      [408.16136, 19.82933, 16.8],
      [408.14742, 19.85788, 33.4],
      [408.12655, 19.90063, 50],
      [408.10563, 19.94346, 50.1],
      [408.10563, 19.94346, 33.3],
    ],
  },
  {
    name: "a long stride across the upper riser",
    character: "changfeng",
    start: 408.47,
    frames: [
      [408.46543, 19.71791, 50.1],
      [408.46369, 19.71901, 16.6],
      [408.45321, 19.72569, 100.1],
      [408.39996, 19.74123, 138.3],
      [408.35911, 19.7694, 127.8],
      [408.23768, 19.85315, 65.7],
      [408.20589, 19.87508, 17.2],
      [408.17262, 19.89802, 18],
      [408.14194, 19.91918, 16.6],
      [408.11107, 19.94047, 16.7],
      [408.11107, 19.94047, 50.1],
      [408.10604, 19.94393, 50.1],
    ],
  },
  {
    name: "a light boot catching up on the upper riser",
    character: "lanyu",
    start: null,
    frames: [
      [408.43804, 19.75492, 180],
      [408.40197, 19.76339, 24.9],
      [408.37778, 19.76907, 16.7],
      [408.35418, 19.77462, 16.3],
      [408.33057, 19.78017, 16.3],
      [408.33042, 19.78018, 16.1],
      [408.32604, 19.7806, 17.5],
      [408.32193, 19.78099, 16.4],
      [408.31768, 19.7814, 17],
      [408.3134, 19.78181, 17.1],
      [408.30937, 19.78219, 16.1],
      [408.30512, 19.7826, 17],
      [408.30109, 19.78298, 16.1],
      [408.29694, 19.78338, 16.6],
      [408.29254, 19.7838, 17.6],
      [408.2842, 19.7846, 33.3],
      [408.25689, 19.80987, 50.1],
      [408.20819, 19.85492, 54.2],
      [408.18195, 19.87919, 29.2],
      [408.16694, 19.89307, 16.7],
      [408.15194, 19.90696, 16.7],
      [408.13873, 19.91917, 14.7],
      [408.12201, 19.93463, 18.6],
      [408.10836, 19.94727, 15.2],
      [408.10358, 19.94774, 18.2],
      [408.09709, 19.94838, 16.7],
      [408.09141, 19.94894, 14.6],
      [408.0841, 19.94966, 18.8],
      [408.07765, 19.9503, 16.6],
      [408.05173, 19.95286, 66.7],
      [408.03316, 19.96482, 66.8],
    ],
  },
] as const) {
  test(`a visitor keeps support and knee room on ${name}`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, character);
    try {
      rig.root.rotation.y = 0;
      function draw(z: number, y: number, ms: number, speed = 0.73) {
        rig.root.position.set(start ? 701.96 : 701.95, y, z);
        rig.animate({ ...peer, speed }, ms / 1000);
      }
      if (start) {
        // Let the last few millimetres of the approach settle before restarting.
        draw(start + 0.003, 19.715, 180, 0);
        for (let i = 0; i < 16; i++) draw(start, 19.715, 83.4, 0);
      }
      const knees = () =>
        ["Shin_L", "Shin_R"].map((b) => rig.bone(b).getWorldPosition(new T.Vector3()).y);
      for (const [z, y, ms] of frames) {
        const before = rig.soles();
        const prior = knees();
        draw(z, y, ms);
        // The 180 ms update resets interpolation and supplies the starting pose.
        if (ms === 180) continue;
        const low = Math.min(...bootGaps(rig, game));
        expect(low, `clearance at ${z}`).toBeGreaterThan(-0.006);
        expect(low, `support at ${z}`).toBeLessThan(0.025);
        const limit = 0.105 * Math.max(1, ms * 0.06);
        const current = knees();
        for (const [j, sole] of rig.soles().entries()) {
          expect(sole.distanceTo(before[j]!), `boot ${j} at ${z}`).toBeLessThan(limit);
          expect(Math.abs(current[j]! - prior[j]!), `knee ${j} at ${z}`).toBeLessThan(limit);
        }
      }
    } finally {
      rig.dispose();
    }
  });
}

test("a late uphill swing clears the lip when a long frame locks the landing", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    // Replay the observer's short advance between two longer carrier updates.
    function draw(z: number, y: number, ms: number) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed: 2.17 }, ms / 1000);
      expect(Math.min(...bootGaps(rig, game)), `carrier at ${z}`).toBeGreaterThan(-0.006);
    }
    draw(408.72, 19.705, 180);
    draw(408.7198, 19.705, 81.9);
    draw(408.7134, 19.7058, 84.9);
    draw(408.707, 19.7066, 83.5);
    draw(408.5615, 19.7715, 83.3);
    draw(408.3309, 19.8743, 83.4);
    draw(408.2861, 19.8926, 82.6);
    draw(408.0413, 19.9923, 84.2);
    draw(407.7987, 20.0911, 83.4);
  } finally {
    rig.dispose();
  }
});

for (const [character, offset] of [
  ["qitang", 0.001],
  ["yelan", 0.003],
] as const) {
  test(`a rolling ${character} toe clears the upper W16 strip during a catch-up step`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, character);
    try {
      rig.root.rotation.y = 0;
      // Keep the observer's heights and timing, shifting the carrier along the
      // stairs by a few millimetres. The upper strip projects past the tread.
      function draw(z: number, y: number, ms: number) {
        rig.root.position.set(701.95, y, z + offset);
        rig.animate({ ...peer, character, speed: 2.17 }, ms / 1000);
        const gaps = bootGaps(rig, game, (p) =>
          p.z >= 407.82334 && p.z <= 407.87734 ? 20.0945 : undefined,
        );
        for (const gap of gaps) expect(gap, `carrier at ${z}`).toBeGreaterThan(-0.006);
      }
      draw(408.67, 19.705, 180);
      draw(408.66609, 19.705, 82.4);
      draw(408.662067, 19.705, 84.5);
      draw(408.538172, 19.763214, 83.3);
      draw(408.318993, 19.866199, 83.5);
      draw(408.286373, 19.880462, 81.4);
      draw(408.04414, 19.986382, 85.4);
      draw(407.807864, 20.089698, 83.3);
    } finally {
      rig.dispose();
    }
  });
}

test("a visitor in long boots settles at low frame rate and resumes uphill without a kick", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  for (const approach of [46, 47, 39, 10]) {
    const rig = await visitor(game, "changfeng");
    try {
      rig.root.rotation.y = 0;
      const frame = trackBoots(rig);
      for (let i = approach; i >= 0; i--) frame(408.17 + i * 0.01, 19.785);
      // The sender still reports walking. The displayed position is
      // stationary as the observer slows to 12 Hz, then moves again.
      for (let i = 0; i < 28; i++) frame(408.17, 19.785);
      for (let i = 0; i < 5; i++) {
        const before = rig.soles();
        frame(408.17, 19.785, 1 / 12);
        for (const [j, foot] of rig.soles().entries()) {
          expect(Math.abs(foot.y - before[j]!.y)).toBeLessThan(0.155);
        }
        const gap = Math.min(...bootGaps(rig, game));
        expect(gap).toBeGreaterThan(-0.006);
        expect(gap).toBeLessThan(0.04);
      }
      for (let i = 1; i <= 15; i++) frame(408.17 - i * 0.004, 19.785, 1 / 60, true);
    } finally {
      rig.dispose();
    }
  }
});

test("a long boot crossing the bottom step at an angle stays above the tread", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function frame(z: number, y: number, yaw: number) {
      rig.root.position.set(701.95, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate(peer, 1 / 12);
    }
    // Turn on the landing, then drop towards the sloping pavement.
    // The toe overhangs the bottom tread while the heel is still on it.
    for (let i = 0; i <= 10; i++) frame(408.67 - i * 0.132, 19.705 + i * 0.041, 0);
    for (let i = 0; i < 20; i++) frame(407.35, 20.115, 0);
    frame(407.3653, 20.115, 0.1306);
    frame(407.3924, 20.115, 0.3613);
    frame(407.4353, 20.1054, 0.5277);
    frame(407.732, 20.0393, 1.6764);
    frame(408.024, 19.9742, 2.8071);
    frame(408.12, 19.8983, 2.9046);
    for (const gap of bootGaps(rig, game)) expect(gap).toBeGreaterThan(0);
  } finally {
    rig.dispose();
  }
});

test("a visitor stops above a double step without pulling the front boot back down", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    const knees = () =>
      ["Shin_L", "Shin_R"].map((name) => rig.bone(name).getWorldPosition(new T.Vector3()).y);
    function draw(z: number, y: number, speed: number, dt = 1 / 30) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    draw(409.71, 19.625, 0, 0.18);
    for (let i = 1; i <= 28; i++) draw(409.71 - (1.15 * i) / 28, 19.625 + (0.09 * i) / 28, 1.28);
    for (let i = 0; i < 4; i++) draw(408.56, 19.715, 0);
    for (let i = 1; i <= 20; i++) draw(408.56 - (0.6 * i) / 20, 19.715 + (0.24 * i) / 20, 0.73);
    // The front foot reached the high tread before the stop packet.
    // Check both legs through the transfer and the rest of the return.
    for (let i = 0; i < 42; i++) {
      const before = knees();
      const soles = rig.soles();
      draw(407.96, 19.955, 0, 1 / 60);
      const gap = Math.min(...bootGaps(rig, game));
      expect(gap).toBeGreaterThan(-0.006);
      expect(gap).toBeLessThan(0.025);
      for (const [j, knee] of knees().entries()) {
        expect(Math.abs(knee - before[j]!)).toBeLessThan(0.105);
        expect(rig.soles()[j]!.distanceTo(soles[j]!)).toBeLessThan(0.105);
      }
    }
  } finally {
    rig.dispose();
  }
});

// These two transfers start from the observer's interpolated carrier.
// Its last few positions still move after a zero-speed packet.
for (const downhill of [false, true]) {
  test(
    downhill
      ? "a trailing boot swings past the hip without jumping ahead on descent"
      : "a visitor takes weight on the first tread before stopping on the next",
    async () => {
      const game = new Game();
      haiyunNeighbors(new Campus(new T.Scene(), game, false));
      const rig = await visitor(game, "changfeng");
      try {
        let checking = false;
        const knees = () =>
          ["Shin_L", "Shin_R"].map((name) => rig.bone(name).getWorldPosition(new T.Vector3()).y);
        function draw(z: number, y: number, ms: number, speed = 0.73, yaw = 0) {
          const before = rig.soles();
          const prev = knees();
          rig.root.position.set(downhill ? 701.96 : 701.95, y, z);
          rig.root.rotation.y = -yaw;
          rig.animate({ ...peer, speed }, ms / 1000);
          if (!checking) return;
          const low = Math.min(...bootGaps(rig, game));
          expect(low, `support at ${z}`).toBeLessThan(0.025);
          expect(low).toBeGreaterThan(-0.006);
          expect(Math.min(...skinGaps(rig, "Shin", game)), `shin at ${z}`).toBeGreaterThan(0);
          const limit = 0.105 * Math.max(1, ms * 0.06);
          const after = knees();
          for (const [j, sole] of rig.soles().entries()) {
            expect(Math.abs(after[j]! - prev[j]!), `knee ${j} at ${z}`).toBeLessThan(limit);
            expect(sole.distanceTo(before[j]!), `boot ${j} at ${z}`).toBeLessThan(limit);
          }
        }
        if (downhill) {
          // Approach, settle on the landing and turn before the descent.
          draw(408.14, 20.115, 180, 0);
          for (let i = 1; i <= 10; i++) draw(408.14 - 0.08 * i, 20.115, 1000 / 12, 1);
          for (let i = 0; i < 12; i++) draw(407.34, 20.115, 1000 / 12, 0);
          draw(407.36145, 20.115, 135.5, 1.45, 0.33717);
          draw(407.40372, 20.115, 64.7, 0.73, 0.63444);
          draw(407.52008, 20.115, 50.1, 0.73, 1.45275);
          draw(407.59742, 20.115, 33.3, 0.73, 1.99666);
          draw(407.63621, 20.115, 16.7, 0.73, 2.26943);
          draw(407.67499, 20.115, 16.7, 0.73, 2.54219);
          draw(407.71308, 20.115, 16.4, 0.73, 2.81006);
          draw(407.76, 20.115, 33.7, 0.73, 3.14);
          checking = true;
          draw(407.77251, 20.1007, 33.1, 0.73, 3.14);
          draw(407.81857, 20.04806, 65.9, 0.73, 3.14);
          draw(407.85701, 20.00413, 55, 0.73, 3.14);
          draw(407.87652, 19.98184, 27.9, 0.73, 3.14);
          draw(407.89777, 19.97757, 67.7, 0.73, 3.14);
          draw(407.94101, 19.96887, 65.5, 0.73, 3.14);
          draw(407.98511, 19.96, 66.8, 0.73, 3.14);
          draw(407.99627, 19.95776, 16.9, 0.73, 3.14);
          draw(408.02888, 19.95689, 84.9, 0.73, 3.14);
        } else {
          // The long update before the first tread affects where the heel lands.
          draw(409.71, 19.625, 180, 0);
          for (let i = 1; i <= 9; i++) draw(409.71 - i * 0.0018, 19.625 + i * 0.00016, 16.7, 1.28);
          draw(409.69362, 19.62649, 17.4, 1.27);
          draw(409.65456, 19.62964, 48.4, 1.27);
          draw(409.62434, 19.63207, 17.1, 1.27);
          draw(409.47484, 19.64413, 84.6, 1.27);
          draw(409.4611, 19.64518, 83.4, 1.29);
          draw(409.29242, 19.65804, 83.5, 1.29);
          draw(409.12414, 19.67087, 83.3, 1.29);
          draw(409.04156, 19.67721, 81.5, 1.3);
          draw(408.90875, 19.68742, 85.4, 1.3);
          draw(408.87554, 19.68997, 83.4, 1.32);
          draw(408.62295, 19.70939, 143, 1.32);
          draw(408.58427, 19.71237, 21.9, 1.32);
          draw(408.55972, 19.71324, 85.2, 0.92);
          draw(408.52904, 19.71432, 83.5, 0.92);
          draw(408.49334, 19.72534, 83.3);
          checking = true;
          draw(408.39882, 19.75451, 83.4);
          draw(408.39882, 19.75451, 83.5);
          draw(408.36555, 19.75894, 33.2);
          draw(408.34643, 19.76149, 16.9);
          draw(408.30874, 19.76651, 33.3);
          draw(408.28984, 19.76903, 16.7);
          draw(408.27106, 19.77153, 16.6);
          draw(408.25295, 19.77395, 16);
          draw(408.21617, 19.77885, 32.5);
          draw(408.19558, 19.78159, 18.2);
          draw(408.19269, 19.78923, 31.4, 0);
          draw(408.18672, 19.80502, 18.4, 0);
          draw(408.18169, 19.81832, 15.5, 0);
          draw(408.17598, 19.83342, 17.6, 0);
          draw(408.1704, 19.84817, 17.2, 0);
          draw(408.16498, 19.8625, 16.7, 0);
          draw(408.15956, 19.87683, 16.7, 0);
          draw(408.15437, 19.89056, 16, 0);
          draw(408.14376, 19.91862, 32.7, 0);
          draw(408.13853, 19.93243, 16.1, 0);
          draw(408.1325, 19.94839, 18.6, 0);
          draw(408.13, 19.955, 16.7, 0);
          for (let i = 0; i < 20; i++) draw(408.13, 19.955, 1000 / 60, 0);
        }
      } finally {
        rig.dispose();
      }
    },
  );
}

test("a turning visitor leaves shin clearance on the first step down", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, yaw: number, ms: number, speed = 0.73) {
      rig.root.position.set(701.96, 20.115, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    // Turn on the landing. The foot locks partway through the turn,
    // before the carrier has started to drop to the next tread.
    draw(408.15, 0, 180, 0);
    for (let i = 1; i <= 10; i++) draw(408.15 - 0.08 * i, 0, 1000 / 12, 1);
    for (let i = 0; i < 12; i++) draw(407.35, 0, 1000 / 12, 0);
    draw(407.3501, 0.00141, 16.5, 1.45);
    for (let i = 1; i <= 11; i++) draw(407.3501 + i * 0.0035, 0.00141 + i * 0.0471, 16.7, 1.45);
    draw(407.39198, 0.54698, 18.4);
    draw(407.41858, 0.76383, 16.6);
    draw(407.55219, 1.85329, 83.4);
    draw(407.68581, 2.94275, 83.4);
    draw(407.74065, 3.00863, 83.3);
    draw(407.80869, 3.09037, 83.5);
    // A triangle can cut the strip even when all three vertices clear it.
    // Use the rendered W16 nosing, which protrudes beyond the stone.
    const strip = new T.Box3(
      new T.Vector3(701.10502, 20.0575, 407.82334),
      new T.Vector3(704.05502, 20.0945, 407.87734),
    );
    const triangle = new T.Triangle();
    const hits: string[] = [];
    rig.root.updateMatrixWorld(true);
    rig.model.traverseVisible((node) => {
      if (!(node instanceof T.SkinnedMesh)) return;
      const { index, attributes } = node.geometry;
      const vertex = (i: number, v: T.Vector3) =>
        node.getVertexPosition(index ? index.getX(i) : i, v).applyMatrix4(node.matrixWorld);
      const count = index?.count ?? attributes.position!.count;
      for (let i = 0; i < count; i += 3) {
        vertex(i, triangle.a);
        vertex(i + 1, triangle.b);
        vertex(i + 2, triangle.c);
        if (strip.intersectsTriangle(triangle)) hits.push(`${node.name} face ${i / 3}`);
      }
    });
    expect(hits).toEqual([]);
    const low = Math.min(...bootGaps(rig, game));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

for (const restart of [false, true]) {
  test(`a visitor keeps the rear shin clear on a ${restart ? "resumed" : "long"} uphill step`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, "changfeng");
    try {
      rig.root.rotation.y = 0;
      function draw(z: number, y: number, ms: number, speed: number) {
        rig.root.position.set(restart ? 701.96 : 701.95, y, z);
        rig.animate({ ...peer, speed }, ms / 1000);
      }
      function check(z: number, y: number, ms: number, speed: number) {
        const before = rig.soles();
        draw(z, y, ms, speed);
        const shins = skinGaps(rig, "Shin", game, ({ z }) => {
          if (z >= 407.82334 && z <= 407.87734) return 20.0945;
          if (z >= 408.10667 && z <= 408.16067) return 19.929854;
        });
        expect(Math.min(...shins), `shin at ${z}`).toBeGreaterThan(0);
        const low = Math.min(...bootGaps(rig, game));
        expect(low).toBeGreaterThan(-0.006);
        expect(low).toBeLessThan(0.025);
        for (const [side, sole] of rig.soles().entries())
          expect(sole.distanceTo(before[side]!)).toBeLessThan(0.105 * Math.max(1, ms * 0.06));
      }
      if (restart) {
        // Keep one foot on the middle tread during a short pause in the updates.
        draw(408.27, 19.84, 180, 0);
        draw(408.12, 19.955, 115.9, 0);
        for (let i = 0; i < 32; i++) draw(408.12, 19.955, 33.3, 0);
        for (const [z, ms] of [
          [408.11725, 34.8],
          [408.11583, 16.6],
          [408.11011, 66.7],
          [408.08677, 113],
          [408.0686, 20.4],
          [408.05364, 16.8],
          [407.99467, 66.2],
          [407.97944, 17.1],
          [407.96456, 16.7],
          [407.96456, 33.3],
        ] as const)
          draw(z, 19.955, ms, 0.73);
        draw(407.91723, 19.99029, 50.1, 0.73);
        draw(407.89951, 20.00351, 16.7, 0.73);
        check(407.83086, 20.0547, 64.7, 0.73);
        check(407.81102, 20.0695, 18.7, 0.73);
        check(407.80369, 20.07157, 66.7, 0.73);
        check(407.69332, 20.10276, 138.6, 0.73);
      } else {
        // The lead boot approaches the landing while the rear heel rolls off the ramp.
        draw(408.67, 19.705, 180, 0);
        for (let i = 1; i <= 12; i++) draw(408.67 - 0.00075 * i, 19.705, 1000 / 60, 1.45);
        draw(408.65865, 19.7061, 16.7, 2.17);
        for (let i = 1; i <= 10; i++)
          draw(408.65865 - 0.0431145 * i, 19.7061 + 0.020299 * i, 1000 / 60, 2.17);
        draw(408.13, 19.955, 83.5, 2.17);
        draw(408.13, 19.955, 83.4, 2.17);
        draw(408.1095, 19.96245, 83.4, 2.17);
        check(407.99854, 20.0028, 100.7, 2.17);
        check(407.98278, 20.00853, 14.3, 2.17);
        check(407.96251, 20.01591, 18.4, 2.17);
        check(407.94598, 20.02192, 15, 2.17);
        check(407.84744, 20.03731, 68.4, 0.51);
      }
    } finally {
      rig.dispose();
    }
  });
}

test("a visitor keeps one boot loaded through a second stop on the stairs", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, speed = 0.73, dt = 1 / 60) {
      rig.root.position.set(701.96, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    // Stop on the approach. A gap in the next updates starts a return
    // to rest on the first tread, then the carrier advances again.
    draw(408.8, 19.69, 0, 0.18);
    draw(408.7, 19.6975, 1.28, 1 / 12);
    draw(408.6, 19.705, 1.28, 1 / 12);
    for (let i = 0; i < 12; i++) draw(408.6, 19.705, 0, 1 / 12);
    for (let i = 1; i <= 9; i++)
      draw(408.6 - (0.31 * i) / 9, 19.705 + (0.08 * i) / 9, 0.73, 1 / 30);
    for (let i = 0; i < 21; i++) draw(408.29, 19.785);
    for (let i = 1; i <= 11; i++) draw(408.29 - (0.046 * i) / 11, 19.785 + (0.052 * i) / 11);
    for (let i = 1; i <= 12; i++) draw(408.244 - (0.134 * i) / 12, 19.837 + (0.118 * i) / 12, 0);
    // The second nosing projects beyond the stone under the loaded shin.
    for (let i = 0; i < 42; i++) {
      const before = rig.soles();
      draw(408.11, 19.955, 0);
      for (const [j, sole] of rig.soles().entries()) {
        expect(Math.abs(sole.y - before[j]!.y), `boot ${j} at rest frame ${i}`).toBeLessThan(0.105);
      }
      const shins = skinGaps(rig, "Shin", game, ({ z }) =>
        z >= 408.10667 && z <= 408.16067 ? 19.929854 : undefined,
      );
      expect(Math.min(...shins), `shin at rest frame ${i}`).toBeGreaterThan(0);
      const gap = Math.min(...bootGaps(rig, game));
      expect(gap).toBeGreaterThan(-0.006);
      expect(gap, `support at rest frame ${i}`).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor climbing from the ramp keeps a continuous landing after a pause", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game);
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, speed = 0.73, dt = 1 / 60) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    // Resume partway up the ramp. The carrier keeps interpolating
    // after the stop packet, then accelerates again during the next swing.
    draw(408.79, 19.6975, 1.31, 0.18);
    for (let i = 1; i <= 3; i++) draw(408.79 - i * 0.03, 19.6975 + i * 0.0025, 1.31, 0.024);
    for (let i = 0; i < 12; i++) draw(408.7, 19.705, 1.31);
    for (let i = 1; i <= 12; i++)
      draw(408.7 - (0.25 * i) / 12, 19.705 + (0.02 * i) / 12, i <= 6 ? 0.18 : 0, 1 / 30);
    for (let i = 0; i < 23; i++) draw(408.45, 19.725, 0);
    for (let i = 1; i <= 12; i++) draw(408.45 - (0.043 * i) / 12, 19.725 + (0.019 * i) / 12);
    for (let i = 1; i <= 11; i++) {
      const before = rig.soles();
      draw(408.407 - i / 60, 19.744 + 0.0035 * i);
      for (const [j, sole] of rig.soles().entries()) {
        expect(sole.distanceTo(before[j]!), `boot ${j} at frame ${i}`).toBeLessThan(0.105);
      }
      const gap = Math.min(...bootGaps(rig, game));
      expect(gap).toBeGreaterThan(-0.006);
      expect(gap).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a slow visitor plants the first boot before the other leaves the ramp", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, speed: number, dt = 1 / 12) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    // Two idle packets still move the carrier. The toe reaches the first
    // stair before the hips, then the observer resumes at full frame rate.
    draw(410.44, 19.575, 0, 0.18);
    for (let i = 1; i <= 14; i++) draw(410.44 - (1.78 * i) / 14, 19.575 + (0.13 * i) / 14, 1.28);
    draw(408.616, 19.709, 0);
    draw(408.568, 19.713, 0);
    draw(408.528, 19.728, 0.73);
    function support() {
      const gap = Math.min(...bootGaps(rig, game));
      expect(gap).toBeGreaterThan(-0.006);
      expect(gap).toBeLessThan(0.025);
    }
    for (let i = 1; i <= 5; i++) {
      draw(408.528 - (0.268 * i) / 5, 19.728 + (0.056 * i) / 5, 0.73);
      support();
    }
    for (let i = 1; i <= 12; i++) {
      draw(408.26 - 0.01 * i, 19.784 + (0.171 * i) / 12, 0.1, 1 / 60);
      support();
    }
    for (let i = 0; i < 30; i++) {
      draw(408.14, 19.955, 0, 1 / 60);
      support();
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor keeps a boot on the last tread while stepping off and stopping", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = -3.14;
    function draw(z: number, y: number, speed: number, dt = 1 / 60) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    function support() {
      const gap = Math.min(...bootGaps(rig, game));
      expect(gap).toBeGreaterThan(-0.006);
      return gap;
    }
    draw(407.69, 20.115, 0, 0.18);
    for (let i = 1; i <= 60; i++) draw(407.69 + (0.63 * i) / 60, 20.115 - (0.33 * i) / 60, 0.73);
    // The carrier reaches the pavement first. The next packet slows
    // before the displayed position stops and the front boot draws back.
    let moving = 0;
    for (let i = 1; i <= 12; i++) {
      draw(408.32 + (0.19 * i) / 12, 19.785 - (0.065 * i) / 12, 1.55);
      moving = Math.max(moving, support());
    }
    for (let i = 1; i <= 12; i++) {
      draw(408.51 + (0.27 * i) / 12, 19.72 - (0.025 * i) / 12, 0.07);
      moving = Math.max(moving, support());
    }
    let stopped = 0;
    for (let i = 0; i < 45; i++) {
      draw(408.78, 19.695, 0);
      stopped = Math.max(stopped, support());
    }
    expect(moving, `step off ${moving}, stop ${stopped}`).toBeLessThan(0.025);
    expect(stopped).toBeLessThan(0.025);
    for (const gap of bootGaps(rig, game)) expect(gap).toBeLessThan(0.022);
  } finally {
    rig.dispose();
  }
});

test("a downhill visitor in long boots settles without a heel bounce at a fixed position", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  for (const approach of [12, 20, 40, 60]) {
    const rig = await visitor(game, "changfeng");
    try {
      rig.root.rotation.y = -3.14;
      const frame = trackBoots(rig);
      for (let i = approach; i >= 0; i--)
        frame(408.4 - i * 0.01, 19.785 + 0.17 * T.MathUtils.clamp((i - 14) / 10, 0, 1));
      for (let i = 0; i < 24; i++) frame(408.4, 19.785, 1 / 60, true);
    } finally {
      rig.dispose();
    }
  }
});

test("a waving visitor holds ground while another copy runs and switches to flight", async () => {
  const [still, moving] = await Promise.all([visitor(), visitor()]);
  const dt = 1 / 30;
  const flight = { ...peer, mode: "flight" as const, speed: 0 };
  const hover = costume(await asset, flight);
  try {
    still.animate(peer, dt);
    moving.animate(peer, dt);
    const initial = still.soles();
    const handHeight = (name: string) => still.bone(name).getWorldPosition(new T.Vector3()).y;
    for (let i = 0; i < 24; i++) {
      moving.move(peer.speed * dt);
      moving.animate(peer, dt);
      still.animate(peer, dt, i * dt);
    }
    expect(handHeight("Hand_R")).toBeGreaterThan(handHeight("UpperArm_R"));
    for (const [j, sole] of still.soles().entries())
      expect(sole.distanceTo(initial[j]!)).toBeLessThan(0.002);
    expect(moving.soles()[0]!.distanceTo(initial[0]!)).toBeGreaterThan(2);
    still.animate(peer, dt);
    expect(handHeight("Hand_R")).toBeLessThan(handHeight("UpperArm_R"));
    for (let i = 0; i < 20; i++) {
      moving.move(0.5);
      moving.animate(flight, dt);
      hover.animate(flight, dt);
    }
    for (const limb of ["Thigh_L", "Shin_R", "Boot_R"]) {
      const reference = hover.model.getObjectByName(limb)!.quaternion;
      expect(moving.bone(limb).quaternion.angleTo(reference)).toBeLessThan(0.002);
    }
    moving.animate(peer, dt);
    for (const sole of moving.soles()) expect(Math.abs(sole.y - peer.y)).toBeLessThan(0.022);
  } finally {
    still.dispose();
    moving.dispose();
    hover.dispose();
  }
});

test("a turning visitor clears the whole shoe over the upper W16 step at 12 Hz", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game);
  try {
    function frame(z: number, y: number, yaw = 0) {
      rig.root.position.set(701.95, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate(peer, 1 / 12);
    }
    // Reproduce the observer's interpolated positions after the pause.
    for (let i = 0; i <= 10; i++) {
      const left = 1 - i / 10;
      frame(407.35 + 1.32 * left, 20.115 - 0.41 * left);
    }
    for (let i = 0; i < 18; i++) frame(407.35, 20.115);
    for (const [z, y, yaw] of [
      [407.361, 20.115, 0.0788],
      [407.3943, 20.115, 0.3173],
      [407.428, 20.115, 0.5587],
      [407.6894, 20.0571, 1.4935],
      [407.9793, 19.9919, 2.5441],
    ] as const) {
      frame(z, y, yaw);
      for (const gap of bootGaps(rig, game)) {
        expect(Number.isFinite(gap)).toBe(true);
        expect(gap).toBeGreaterThan(-0.006);
      }
    }
    for (let i = 0; i < 15; i++) frame(407.9793, 19.9919, 2.5441);
    for (const gap of bootGaps(rig, game)) {
      expect(gap).toBeGreaterThan(-0.006);
      expect(gap).toBeLessThan(0.022);
    }
  } finally {
    rig.dispose();
  }
});

test("a slow visitor keeps a supporting foot when leaving W16 and stopping", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  // Rounded positions rendered by the observer. The step briefly slows
  // down or pauses while the next packet catches up at the last riser.
  for (const pause of [false, true]) {
    const rig = await visitor(game);
    try {
      rig.root.rotation.y = -Math.PI;
      for (const [z, y] of [
        [407.57, 20.115],
        [407.646, 20.115],
        [407.711, 20.115],
        [407.725, 20.104],
        [407.812, 20.037],
        [407.9, 19.97],
        [407.944, 19.965],
        [408.002, 19.959],
        [408.026, 19.936],
        [408.099, 19.864],
        [408.172, 19.792],
        [408.228, 19.79],
        [408.289, 19.787],
        [408.321, 19.774],
        [408.388, 19.749],
        [pause ? 408.388 : 408.399, pause ? 19.749 : 19.747],
        [408.548, 19.725],
        [408.731, 19.698],
        [408.82, 19.691],
        [408.95, 19.682],
        [408.962, 19.681],
        [409.006, 19.678],
        [409.052, 19.676],
        [409.06, 19.675],
      ] as const) {
        rig.root.position.set(701.95, y, z);
        rig.animate({ ...peer, speed: z > 408.95 ? 0 : 0.95 }, 1 / 12);
        if (z < 408.82) continue;
        const lowest = Math.min(...bootGaps(rig, game));
        expect(lowest).toBeGreaterThan(-0.006);
        expect(lowest).toBeLessThan(0.025);
      }
      for (let i = 0; i < 12; i++) rig.animate({ ...peer, speed: 0 }, 1 / 12);
      for (const gap of bootGaps(rig, game)) {
        expect(gap).toBeGreaterThan(-0.006);
        expect(gap).toBeLessThan(0.022);
      }
    } finally {
      rig.dispose();
    }
  }
});

test("an uphill visitor resumes a short step after stopping at different points in the stride", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  // Walk up to W16 and wait. Different approach lengths leave the next
  // shoe near the beginning or the end of its swing on the observer.
  for (const hz of [12, 60]) {
    for (const approach of [0.404, 0.522]) {
      const rig = await visitor(game);
      try {
        const place = (z: number, y: number, dt: number, speed: number) => {
          rig.root.position.set(701.95, y, z);
          rig.animate({ ...peer, speed }, dt);
        };
        rig.root.rotation.y = 0;
        for (let i = 0; i <= 5; i++)
          place(408.67 + approach * (1 - i / 5), 19.705, approach / 7.5, 1.5);
        for (let i = 0; i < 18; i++) place(408.67, 19.705, 1 / 12, 0);

        // Approximate the displayed positions as the walker climbs the first
        // two treads. The next packet can arrive during an unfinished step.
        const route =
          hz === 12
            ? ([
                [408.661, 19.706],
                [408.651, 19.707],
                [408.59, 19.722],
                [408.467, 19.755],
                [408.461, 19.755],
                [408.364, 19.768],
                [408.268, 19.78],
                [408.222, 19.825],
                [408.149, 19.897],
                [408.134, 19.902],
                [408.054, 19.926],
                [407.978, 19.95],
              ] as const)
            : ([
                [408.661, 19.707],
                ...Array.from(
                  { length: 11 },
                  (_, i) => [408.661 - (i + 1) * 0.0228, 19.707 + (i + 1) * 0.0066] as const,
                ),
                [408.41, 19.779],
                ...Array.from(
                  { length: 12 },
                  (_, i) => [408.41 - (i + 1) * 0.0116, 19.779 + (i + 1) * 0.0005] as const,
                ),
                ...Array.from(
                  { length: 11 },
                  (_, i) => [408.271 - (i + 1) * 0.0096, 19.785 + (i + 1) * 0.0134] as const,
                ),
              ] as const);
        for (const [z, y] of route) {
          place(z, y, 1 / hz, 0.73);
          if (z > 408.23) continue;
          const gap = Math.min(...bootGaps(rig, game));
          expect(gap).toBeGreaterThan(-0.006);
          expect(gap).toBeLessThan(0.025);
        }
      } finally {
        rig.dispose();
      }
    }
  }
});

test("a visitor reversing after a rest holds a supporting boot through either turn", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  // The observer first sees a gentle turn, then the next packet catches
  // up. Heading lags travel by nearly half a turn on the upper landing.
  // Quantised lateral motion may momentarily point against the turn.
  for (const jitter of [0, 0.0001])
    for (const sign of [1, -1]) {
      const rig = await visitor(game);
      try {
        function step(z: number, angle: number, dt: number, speed: number) {
          rig.root.position.set(701.95 - (angle ? sign * jitter : 0), 20.115, z);
          rig.root.rotation.y = -sign * angle;
          rig.animate({ ...peer, speed }, dt);
        }
        for (let i = 0; i <= 10; i++) step(407.34 + 0.08 * (10 - i), 0, 0.08, 1);
        for (let i = 0; i < 18; i++) step(407.34, 0, 1 / 12, 0);
        step(407.3409, 0.01013, 0.0156, 1.45);
        step(407.34548, 0.06167, 0.0178, 1.45);
        step(407.35962, 0.22091, 0.055, 1.45);
        for (let i = 1; i <= 6; i++)
          step(407.35962 + 0.0051 * i, 0.22091 + 0.056 * i, 1 / 60, 1.45);
        let planted = 0;
        let previous = rig.soles();
        let prior = bootGaps(rig, game);
        for (let i = 1; i <= 10; i++) {
          step(407.3902 + 0.0293 * i, 0.55713 + 0.2164 * i, 1 / 60, 0.73);
          const gaps = bootGaps(rig, game);
          const centres = rig.soles();
          expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
          let supported = false;
          for (const [j, centre] of centres.entries()) {
            if (Math.max(prior[j]!, gaps[j]!) >= 0.025) continue;
            expect(centre.distanceTo(previous[j]!)).toBeLessThan(0.088);
            supported = true;
          }
          if (supported) planted++;
          previous = centres;
          prior = gaps;
        }
        expect(planted).toBeGreaterThanOrEqual(6);
      } finally {
        rig.dispose();
      }
    }
});

test("a visitor reaching the W16 landing rechecks a locked step beyond the sill", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game);
  try {
    rig.root.rotation.y = 0;
    const pause = 407.85;
    let lowest = Infinity;
    function step(z: number, dt = 1 / 60) {
      const height = 20.115 - Math.max(0, z - pause) * (0.39 / 0.56);
      rig.root.position.set(701.96, height, z);
      rig.animate({ ...peer, speed: z > 407.69 ? 0.73 : z >= 407.39 ? 1.45 : 0 }, dt);
      if (z > 407.49) return;
      const gaps = bootGaps(rig, game, ({ z }) =>
        z >= 406.965 && z <= 407.535 ? 20.093 : undefined,
      );
      lowest = Math.min(lowest, ...gaps);
    }
    // The observer stalls on the last step, then receives a burst of
    // forward motion. The planted heel must stay above the stone even
    // when the predicted stride would end on the lower ground indoors.
    step(408.45, 0.017);
    for (let i = 1; i <= 39; i++) step(408.45 + ((pause - 408.45) * i) / 39, i <= 2 ? 0.1 : 1 / 60);
    for (let i = 0; i < 28; i++) step(pause, i >= 12 && i < 17 ? 1 / 12 : 1 / 60);
    for (let i = 1; i <= 9; i++) step(pause - 0.0012 * i);
    for (let z = pause - 0.01 - 0.016; z > 407.49; z -= 0.016) step(z);
    for (let i = 0; i <= 12; i++) step(407.49 - i / 120);
    step(407.39, 0.1);
    for (let i = 0; i <= 28; i++) step(407.39 - i * 0.002);
    expect(lowest).toBeGreaterThan(-0.006);
    expect(lowest).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("a visitor slowing down at the top of W16 keeps the heel above the door sill", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game);
  try {
    rig.root.rotation.y = 0;
    let lowest = Infinity;
    function step(z: number, speed: number, dt = 1 / 60) {
      rig.root.position.set(701.95, 20.115, z);
      rig.animate({ ...peer, speed }, dt);
      // The stone continues behind the walkable rectangle to the door.
      const gaps = bootGaps(rig, game, ({ z }) =>
        z >= 406.965 && z <= 407.535 ? 20.093 : undefined,
      );
      lowest = Math.min(lowest, ...gaps);
    }
    // After one slow frame the observer catches up, then the last
    // fraction of the stride plays out after the stop packet arrives.
    step(407.831, 0.73, 0.18);
    step(407.814, 0.73);
    for (let i = 1; i <= 12; i++) step(407.814 - i * 0.0019, 0.73);
    step(407.7855, 0.73);
    for (let i = 1; i <= 5; i++) step(407.7855 - i * 0.0134, 0.73);
    step(407.644, 0.73, 0.0935);
    step(407.637, 1.45, 0.0235);
    for (let i = 1; i <= 10; i++) step(407.637 - 0.0201 * i, 1.45);
    step(407.416, 0);
    for (let i = 0; i <= 12; i++) step(407.416 - i * 0.0055, 0);
    for (let i = 0; i < 20; i++) step(407.35, 0);
    expect(lowest).toBeGreaterThan(-0.006);
  } finally {
    rig.dispose();
  }
});

test("armoured boots stay apart when a visitor turns off the landing in a late update", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, yaw: number, ms: number, speed: number) {
      rig.root.position.set(701.96, 20.115, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    // Having stood still, the visitor turns through the last quarter
    // turn in one update. The new downhill heel passes the inside shin.
    draw(407.35, 0, 180, 0);
    for (let i = 0; i < 6; i++) draw(407.35, 0, 85, 0);
    draw(407.35214, 0.03259, 24.3, 1.45);
    draw(407.36419, 0.21653, 66.6, 1.45);
    draw(407.37604, 0.39744, 65.5, 1.45);
    draw(407.37931, 0.44743, 18.1, 1.45);
    draw(407.40431, 0.63933, 33.4, 0.73);
    draw(407.52928, 1.59886, 65, 0.73);
    for (const ms of [118.4, 32.1]) {
      draw(407.73, 3.14, ms, 0.73);
      const [left, right] = rig.soles();
      expect(left!.x - right!.x).toBeGreaterThan(0.21);
    }
    expect(Math.min(...bootGaps(rig, game))).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("an uphill restart waits for the returning foot to take the load", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, ms: number, speed: number) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    draw(408.89009, 19.68428, 180, 1.3);
    for (const ms of [16.6, 83.5, 83.1, 98.6, 68.5, 62.1]) draw(408.88, 19.685, ms, 1.3);
    draw(408.87563, 19.68547, 21.3, 1.32);
    draw(408.84591, 19.68865, 66.7, 1.32);
    draw(408.82568, 19.69082, 45.4, 1.32);
    draw(408.81614, 19.69184, 21.4, 1.32);
    draw(408.80874, 19.69263, 16.6, 1.32);
    draw(408.72353, 19.70011, 50, 0);
    draw(408.61756, 19.70942, 49, 0);
    draw(408.57949, 19.71276, 17.6, 0);
    draw(408.54359, 19.71591, 16.6, 0);
    draw(408.47504, 19.72192, 31.7, 0);
    for (const ms of [18.6, 16.7, 100]) draw(408.44, 19.725, ms, 0);
    // A second packet arrives while the leading boot is still settling.
    draw(408.43651, 19.72849, 134, 0.73);
    for (const [z, y, ms] of [
      [408.43408, 19.73092, 16.2],
      [408.42909, 19.73591, 33.3],
      [408.41932, 19.74568, 65.2],
      [408.41678, 19.74822, 16.9],
      [408.4141, 19.7509, 17.9],
      [408.38567, 19.75719, 66.7],
      [408.34741, 19.76566, 50.2],
      [408.33484, 19.76844, 16.5],
      [408.27113, 19.78254, 83.6],
    ] as const) {
      draw(z, y, ms, 0.73);
      const gap = Math.min(...bootGaps(rig, game));
      expect(gap).toBeGreaterThan(-0.006);
      expect(gap).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor turning beside the east edge of W16 keeps the feet on their own sides", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game);
  try {
    // The observer has settled beside the stairs. At 12 Hz the body
    // turns across the edge while the downhill foot is still planted.
    rig.root.rotation.y = 0;
    for (let i = 0; i <= 10; i++) {
      const left = 1 - i / 10;
      rig.root.position.set(704.1, 20.005 - 0.15 * left, 407.34 + 2.89 * left);
      rig.animate(peer, 1 / 12);
    }
    for (let i = 0; i < 18; i++) rig.animate(peer, 1 / 12);
    for (const [z, y, yaw] of [
      [407.34095, 20.005, 0.01858],
      [407.35084, 20.005, 0.21231],
      [407.36075, 20.005, 0.40626],
      [407.6325, 19.9965, 1.17506],
      [408.03013, 19.98407, 2.29994],
      [408.16238, 19.97658, 2.39102],
      [408.66543, 19.9481, 2.73744],
      [409.16968, 19.91955, 3.08469],
    ] as const) {
      rig.root.position.set(704.1, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate(peer, 1 / 12);
      const [left, right] = rig.soles();
      const across = right!.sub(left!);
      expect(across.x * Math.cos(yaw) + across.z * Math.sin(yaw)).toBeGreaterThan(0.05);
    }
  } finally {
    rig.dispose();
  }
});

test("a long first stride keeps the rear shin clear as two late updates arrive", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, ms: number, speed: number) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    draw(408.67, 19.705, 180, 0);
    draw(408.66509, 19.705, 150.1, 1.45);
    draw(408.6643, 19.705, 16.7, 1.45);
    draw(408.66114, 19.70637, 81.5, 2.17);
    // The carrier crosses two risers while the rear toe is still loaded.
    for (const [z, y, ms] of [
      [408.23085, 19.89369, 150],
      [408.04719, 20.00633, 152.2],
      [407.89765, 20.09804, 83.3],
      [407.87, 20.115, 82.1],
      [407.87, 20.115, 84.8],
    ] as const) {
      const before = rig.soles();
      draw(z, y, ms, 2.17);
      const low = Math.min(...bootGaps(rig, game));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      expect(Math.min(...skinGaps(rig, "Shin", game)), `shin at ${z}`).toBeGreaterThan(0);
      for (const [side, sole] of rig.soles().entries()) {
        expect(sole.distanceTo(before[side]!)).toBeLessThan(0.105 * ms * 0.06);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a running visitor clears the crest without folding the trailing leg in one frame", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, dt = 1 / 60, speed = 2.17) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    for (let i = 0; i < 20; i++) draw(408.67, 19.705, 1 / 60, 0);
    for (let i = 1; i <= 12; i++) draw(408.67 - 0.0042 * i, 19.705 + 0.0012 * i, 1 / 60, 2.94);
    for (let i = 0; i <= 10; i++) draw(408.611 - 0.0529 * i, 19.7225 + 0.01949 * i);
    // Two slow frames carry the left boot part of the way up.
    // The next update moves the carrier onto the last tread.
    draw(407.9591, 19.9678, 0.0834);
    draw(407.8796, 20.0004, 1 / 30);
    for (let i = 1; i <= 6; i++) {
      const last = rig.soles();
      draw(407.8796 - 0.0398 * i, 20.0004 + 0.0163 * i);
      for (const [side, sole] of rig.soles().entries())
        expect(Math.abs(sole.y - last[side]!.y), "boot " + side + " at frame " + i).toBeLessThan(
          0.105,
        );
      const gap = Math.min(...bootGaps(rig, game));
      expect(gap).toBeGreaterThan(-0.006);
      expect(gap).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor stopping before W16 bears weight on the rounded toe of the rear boot", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game);
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, speed: number) {
      rig.root.position.set(701.95, 19.705 - (z - 408.63) * 0.075, z);
      rig.animate({ ...peer, speed }, 1 / 60);
    }
    for (let i = 0; i < 30; i++) draw(409.19, 0);
    for (let i = 1; i <= 10; i++) draw(409.19 - 0.0037 * i, 1.3);
    draw(409.141, 1.31);
    for (let i = 1; i <= 11; i++) draw(409.141 - 0.0367 * i, 1.31);
    // A stop packet arrives while the other boot is still coming down.
    draw(408.735, 0);
    for (let i = 1; i <= 12; i++) {
      draw(Math.max(408.63, 408.735 - 0.0089 * i), 0);
      const low = Math.min(...bootGaps(rig, game));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor crossing the second riser as the body drops keeps the shin clear", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, y: number, yaw: number, ms: number, speed = 2.17) {
      rig.root.rotation.y = -yaw;
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    draw(408.67, 19.705, 0, 180, 0);
    for (let i = 1; i <= 36; i++)
      draw(408.67 - (1.32 * i) / 36, 19.705 + (0.41 * i) / 36, 0, 1000 / 60);
    for (let i = 0; i < 68; i++) draw(407.35, 20.115, 0, 1000 / 60, 0);
    for (let i = 0; i < 12; i++)
      draw(407.3511 + 0.00477 * i, 20.115, -0.0108 - 0.045 * i, 1000 / 60, 3.77);
    draw(407.4093, 20.1137, -0.5274, 16.6);
    draw(407.4663, 20.1004, -0.7453, 16.8);
    draw(407.5793, 20.0741, -1.1771, 33.3);
    draw(407.6925, 20.0477, -1.6102, 33.4);
    draw(407.7492, 20.0345, -1.8268, 16.7);
    draw(408.03, 19.969, -2.9005, 82.8);
    draw(408.1734, 19.8843, -2.9804, 84, 2.18);
    const gaps = skinGaps(rig, "Shin", game, ({ z }) =>
      z > 408.10667 && z <= 408.16067 ? 19.92985 : undefined,
    );
    expect(Math.min(...gaps)).toBeGreaterThan(0);
    const low = Math.min(...bootGaps(rig, game));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("a descending visitor keeps the leading shin off the riser after a two-step stride", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, y: number, yaw: number, ms: number, speed = 2.17) {
      rig.root.rotation.y = -yaw;
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    draw(408.14, 19.955, 0, 180, 0);
    for (let i = 1; i <= 10; i++) draw(408.14 - 0.08 * i, 20.115, 0, 1000 / 12, 1);
    for (let i = 0; i < 12; i++) draw(407.34, 20.115, 0, 1000 / 12, 0);
    draw(407.34, 20.115, 0, 100.9, 1.43);
    draw(407.3439, 20.115, -0.138, 98.5, 1.43);
    draw(407.3447, 20.115, -0.1688, 18.2, 1.43);
    draw(407.3447, 20.115, -0.1688, 16.8);
    draw(407.4251, 20.0914, -0.6008, 115.6);
    draw(407.653, 20.0246, -1.8258, 84.5);
    draw(407.8779, 19.9586, -3.0348, 83.4);
    draw(408.0227, 19.8928, -3.0747, 83.5);
    const gaps = skinGaps(rig, "Shin", game, ({ z }) =>
      z > 408.10667 && z <= 408.16067 ? 19.92985 : undefined,
    );
    expect(Math.min(...gaps)).toBeGreaterThan(0);
    const low = Math.min(...bootGaps(rig, game));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("a boot stays loaded on the last tread over sloping pavement", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, y: number, ms: number, speed = 0.73, yaw = 3.14) {
      rig.root.rotation.y = -yaw;
      rig.root.position.set(701.96, y, z);
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    draw(408.15, 19.955, 180, 0, 0);
    for (let i = 1; i <= 10; i++) draw(408.15 - 0.08 * i, 20.115, 1000 / 12, 1, 0);
    for (let i = 0; i < 12; i++) draw(407.35, 20.115, 1000 / 12, 0, 0);
    draw(407.3517, 20.115, 140, 0.5, 0.1354);
    draw(407.3652, 20.115, 33.4, 0.73, 0.2666);
    draw(407.391, 20.115, 16.7, 0.73, 0.5157);
    draw(407.468, 20.115, 50, 0.73, 1.2615);
    draw(407.5965, 20.115, 83.4, 0.73, 2.5055);
    draw(407.6587, 20.115, 143.6, 0.73, 2.7206);
    draw(407.6587, 20.115, 21.9, 0.73, 2.7206);
    draw(407.6919, 20.0939, 101.4, 0.73, 2.776);
    draw(407.7151, 20.0791, 16.3, 0.73, 2.8147);
    draw(407.8105, 20.0183, 67.1, 0.73, 2.974);
    draw(407.8342, 20.0033, 16.6, 0.73, 3.0134);
    draw(407.8817, 19.973, 33.4, 0.73, 3.0927);
    draw(407.9054, 19.9579, 16.7);
    draw(407.9164, 19.9576, 50.1);
    draw(407.9336, 19.9571, 33.3);
    draw(407.9516, 19.9569, 163.8);
    draw(407.9737, 19.9567, 19.7);
    draw(407.9904, 19.9566, 14.9);
    draw(408.0483, 19.956, 51.7);
    draw(408.0671, 19.9559, 16.8);
    draw(408.0673, 19.9557, 83.4);
    draw(408.0857, 19.9416, 16.7);
    draw(408.1219, 19.9138, 32.9);
    draw(408.1592, 19.8853, 33.8);
    draw(408.1797, 19.8771, 133.4);
    draw(408.3614, 19.8044, 145.3);
    draw(408.3884, 19.7936, 21.6);
    // Heading stays fixed after the feet turn. The leading toe
    // passes the edge while the other boot leaves the upper step.
    for (const [z, y, ms] of [
      [408.4551, 19.7726, 66.7],
      [408.524, 19.751, 49.4],
      [408.5481, 19.7434, 17.3],
      [408.5946, 19.7287, 33.4],
      [408.6177, 19.7214, 16.6],
      [408.67, 19.705, 50.1],
      [408.67, 19.705, 33.3],
      [408.67, 19.705, 50.1],
    ] as const) {
      draw(z, y, ms, 1.55);
      const low = Math.min(...bootGaps(rig, game));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor stopping just before the stairs brings up the rear boot first", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, speed: number, dt = 1 / 60) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    // After a long frame the carrier catches up with two packets,
    // leaving the right boot on a higher step than the hips.
    draw(409.133, 19.6733, 1.31, 0.18);
    for (let i = 1; i <= 10; i++) draw(409.133 - 0.04375 * i, 19.6733 + 0.00313 * i, 1.31, 0.01746);
    draw(408.69, 19.705, 1.31);
    draw(408.67954, 19.70548, 0.29);
    for (let i = 1; i <= 11; i++) draw(408.67954 - 0.01762 * i, 19.70548 + 0.0008 * i, 0.29);
    draw(408.48495, 19.71432, 0);
    draw(408.47839, 19.71462, 0, 1 / 12);
    draw(408.47198, 19.71491, 0, 1 / 12);
    for (let i = 0; i < 9; i++) {
      draw(408.47, 19.715, 0, 1 / 12);
      const low = Math.min(...bootGaps(rig, game));
      const shins = skinGaps(rig, "Shin", game, ({ z }) =>
        z >= 408.10667 && z <= 408.16067 ? 19.929854 : undefined,
      );
      expect(Math.min(...shins)).toBeGreaterThan(0);
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor turning on the landing pivots over the resting boot", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function step(z: number, angle: number, speed: number) {
      rig.root.position.set(701.96, 20.115, z);
      rig.root.rotation.y = -angle;
      rig.animate({ ...peer, speed }, 1 / 60);
    }
    for (let i = 0; i < 25; i++) step(407.34, 0, 0);
    // A second position update accelerates the turn before the resting
    // foot starts to travel across the landing.
    for (let i = 1; i <= 11; i++) step(407.34 + 0.00016 * i, 0.012 * i, 0.46);
    for (let i = 0; i <= 10; i++) {
      step(407.34334 + 0.02378 * i, 0.1493 + 0.2431 * i, 0.73);
      const low = Math.min(...bootGaps(rig, game));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor resuming a short uphill step does not kick up to the next tread", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, dt: number, speed = 1.31) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    for (const distance of [1.6, 1.67, 1.69]) {
      draw(408.77 + distance, 19.575, 0.18, 0);
      for (let i = 1; i <= 15; i++)
        draw(408.77 + distance * (1 - i / 15), 19.575 + 0.008 * i, distance / 1.31 / 15);
      draw(408.77, 19.695, 1 / 12);
      draw(408.77, 19.695, 0.1, 0);
      // The carrier is still advancing while the latest packet says stopped.
      for (let i = 1; i <= 29; i++) {
        const sole = rig.soles()[1]!;
        const shin = rig.bone("Shin_R");
        const knee = shin.getWorldPosition(new T.Vector3());
        draw(408.77 - (0.52 * i) / 60, 19.695 + (0.0495 * i) / 60, 1 / 60, 0);
        expect(rig.soles()[1]!.distanceTo(sole)).toBeLessThan(0.105);
        expect(shin.getWorldPosition(new T.Vector3()).distanceTo(knee)).toBeLessThan(0.105);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor keeps the whole forefoot clear of the next nosing at the first tread", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, dt: number, speed: number) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    // The first landing is picked from the slope before the hips enter the flight.
    for (const distance of [1.65, 1.67, 1.68]) {
      draw(408.72 + distance, 19.625, 0.18, 0);
      for (let i = 1; i <= 10; i++)
        draw(408.72 + distance * (1 - i / 10), 19.625 + 0.008 * i, 1 / 12, 1.31);
      draw(408.68, 19.705, 1 / 12, 0);
      draw(408.64, 19.705, 1 / 12, 0);
      draw(408.586, 19.724, 1 / 12, 0.73);
      draw(408.484, 19.757, 1 / 12, 0.73);
      draw(408.473, 19.759, 1 / 12, 0.73);
      draw(408.389, 19.77, 1 / 12, 0.73);
      for (let i = 1; i <= 5; i++) draw(408.389 - 0.018 * i, 19.77 + 0.004 * i, 1 / 60, 0.73);
      for (let i = 1; i <= 12; i++) {
        draw(408.299 - 0.012 * i, 19.79 + 0.013 * i, 1 / 60, 0.73);
        const low = Math.min(...bootGaps(rig, game));
        expect(low).toBeGreaterThan(-0.006);
        expect(low).toBeLessThan(0.025);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a visitor easing to a second stop finishes lifting the trailing boot before shifting it", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, speed: number, dt = 1 / 30) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    for (const steps of [16, 18, 19]) {
      draw(409.1, 19.625, 0, 0.18);
      for (let i = 1; i <= 16; i++) draw(409.1 - (0.55 * i) / 16, 19.625 + (0.09 * i) / 16, 1.28);
      for (let i = 0; i < 4; i++) draw(408.55, 19.715, 0);
      for (let i = 1; i <= steps; i++)
        draw(408.55 - (0.44 * i) / steps, 19.715 + (0.24 * i) / steps, 0.73);
      for (let i = 0; i < 20; i++) {
        const before = rig.soles();
        draw(408.11, 19.955, 0);
        for (const [side, sole] of rig.soles().entries())
          expect(sole.distanceTo(before[side]!)).toBeLessThan(0.21);
        const low = Math.min(...bootGaps(rig, game));
        expect(low).toBeGreaterThan(-0.006);
        expect(low).toBeLessThan(0.025);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a descending visitor rolls over the heel still on the upper tread", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, y: number, yaw: number, dt: number, speed = 0.73) {
      rig.root.position.set(701.96, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, dt);
    }
    for (const z of [407.312, 407.314, 407.316, 407.328]) {
      draw(z + 0.08, 20.115, 0, 0.18, 0);
      draw(z, 20.115, 0, 0.08);
      for (let i = 0; i < 12; i++) draw(z, 20.115, 0, 1 / 12, 0);
      for (let i = 1; i <= 2; i++) draw(z + 0.0224 * i, 20.115, 0.28 * i, 0.1, 1.45);
      draw(z + 0.0562, 20.115, 0.65, 1 / 60);
      for (let i = 1; i <= 10; i++) draw(z + 0.0562 + 0.0272 * i, 20.115, 0.65 + 0.209 * i, 1 / 60);
      draw(z + 0.3282, 20.115, 2.74, 1 / 60);
      for (let i = 1; i <= 4; i++) draw(z + 0.3282 + 0.0219 * i, 20.115, 2.74 + 0.0456 * i, 0.025);
      draw(z + 0.431, 20.1046, 2.937, 0.125);
      for (let i = 1; i <= 11; i++)
        draw(z + 0.431 + 0.0185 * i, 20.1046 - 0.01266 * i, 2.937 + 0.0172 * i, 0.016);
      draw(z + 0.72, 19.9593, 3.134, 0.12);
      draw(z + 0.776, 19.902, 3.136, 0.148);
      // The sole centre has passed the edge but the heel still carries the load.
      for (let i = 1; i <= 15; i++) {
        draw(z + 0.776 + 0.014 * i, Math.max(19.785, 19.902 - 0.014 * i), 3.14, 1 / 60);
        const gap = Math.min(...bootGaps(rig, game));
        expect(gap).toBeGreaterThan(-0.006);
        expect(gap).toBeLessThan(0.025);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("the trailing shin clears the upper step when turning downhill across a long frame", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    // Capture the toe direction before the mixer moves the boot.
    // The visitor faces -Z in the carrier's local frame.
    const boot = rig.bone("Boot_R");
    const rotation = new T.Quaternion();
    const toe = rig.root.getWorldDirection(new T.Vector3()).negate();
    toe.applyQuaternion(boot.getWorldQuaternion(rotation).invert());
    function draw(z: number, y: number, yaw: number, dt: number, speed = 2.17) {
      rig.root.position.set(701.95, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, dt);
    }
    draw(407.42, 20.115, 0, 0.18, 0);
    draw(407.34, 20.115, 0, 0.08, 1);
    for (let i = 0; i < 12; i++) draw(407.34, 20.115, 0, 1 / 12, 0);
    for (let i = 0; i < 12; i++)
      draw(407.34212 + 0.00365 * i, 20.115, -0.025 - 0.04306 * i, 1 / 60, 3.38);
    for (let i = 0; i < 5; i++)
      draw(407.40737 + 0.05416 * i, 20.10891 - 0.01317 * i, -0.5988 - 0.2167 * i, 1 / 60);
    // The leading foot takes the load while the rear toe still points across the stairs.
    draw(407.89591, 19.99005, -2.5535, 0.0836);
    draw(408.00945, 19.93749, -2.6656, 0.0833, 2.68);
    const gaps = skinGaps(rig, "Shin", game, ({ z }) =>
      z > 407.82334 && z <= 407.87734 ? 20.0945 : undefined,
    );
    const low = Math.min(...bootGaps(rig, game));
    expect(Math.min(...gaps)).toBeGreaterThan(0);
    const knee = rig.bone("Shin_R").getWorldPosition(new T.Vector3());
    const shin = knee.sub(boot.getWorldPosition(new T.Vector3()));
    toe.applyQuaternion(boot.getWorldQuaternion(rotation));
    expect(T.MathUtils.radToDeg(shin.angleTo(toe))).toBeGreaterThan(45);
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("a visitor keeps approaching a locked stair landing smoothly before reaching the flight", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "lanyu");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, dt = 1 / 60, speed = 1.28) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    draw(410.23, 19.585, 0.18, 0);
    for (let i = 1; i <= 30; i++) draw(410.23 - (0.7 * i) / 30, 19.585 + (0.06 * i) / 30);
    for (let i = 1; i <= 12; i++) draw(409.53 - (0.247 * i) / 12, 19.645 + (0.0095 * i) / 12);
    for (let i = 1; i <= 5; i++) draw(409.283 - 0.0243 * i, 19.6545 + 0.00252 * i);
    draw(409.1168, 19.6718, 0.0309);
    for (let i = 1; i <= 12; i++) {
      const last = rig.soles()[0]!;
      draw(409.1168 - 0.0244 * i, 19.6718 + 0.00254 * i);
      const low = Math.min(...bootGaps(rig, game));
      expect(rig.soles()[0]!.distanceTo(last)).toBeLessThan(0.105);
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

// All fixtures replay the published speed separately from the visual carrier.
// Carrier rows contain z, lifted y, elapsed milliseconds and packet speed.
const arrivalRows = [
  [410.199394, 19.58831, 180, 1.28],
  [410.191065, 19.588915, 16.7, 1.28],
  [410.165934, 19.590744, 34.4, 1.28],
  [410.153953, 19.591616, 16.4, 1.28],
  [410.141826, 19.592498, 16.6, 1.28],
  [410.141826, 19.592498, 16.6, 1.28],
  [409.88407, 19.611327, 50.2, 1.28],
  [409.606131, 19.63163, 48.2, 1.28],
  [409.56, 19.635, 18.4, 1.28],
  [409.56, 19.635, 16.1, 1.28],
  [409.55691, 19.635294, 65.7, 1.27],
  [409.518177, 19.638983, 35.1, 1.27],
  [409.482643, 19.642367, 32.2, 1.27],
  [409.426253, 19.647738, 51.1, 1.27],
  [409.408045, 19.649472, 16.5, 1.27],
  [409.238988, 19.664455, 180, 1.29],
] as const;
const resumeRows = [
  [409.210212, 19.667005, 20, 1.29],
  [409.12, 19.675, 82.7, 1.29],
  [409.12, 19.675, 17.7, 1.29],
  [409.12, 19.675, 16.7, 1.29],
  [409.12, 19.675, 16.1, 1.29],
  [409.12, 19.675, 33.2, 1.29],
  [409.12, 19.675, 17.5, 1.29],
  [409.12, 19.675, 33.3, 1.29],
  [409.12, 19.675, 33.3, 1.29],
  [409.100366, 19.675818, 49.7, 1.3],
  [409.050657, 19.677889, 83.8, 1.3],
  [409.040751, 19.678302, 16.7, 1.3],
  [408.818647, 19.692395, 170.6, 1.31],
  [408.818647, 19.692395, 96.3, 0],
] as const;
for (const [label, rows, transfer] of [
  ["slow walk after a brief catch-up", arrivalRows, 10],
  ...[179, 178].map(
    (ms) =>
      [
        `a ${ms} ms update just below the reset threshold`,
        [...arrivalRows.slice(0, -1), [409.238988, 19.664455, ms, 1.29] as const, ...resumeRows],
        10,
      ] as const,
  ),
  [
    "a short braking frame before the carrier moves again",
    [
      [410.318958, 19.584161, 180, 1.28],
      [410.313669, 19.58455, 15.8, 1.28],
      [410.289369, 19.586339, 17, 1.28],
      [410.228334, 19.590831, 42.7, 1.28],
      [410.193171, 19.59342, 24.6, 1.28],
      [410.023436, 19.605515, 50, 1.28],
      [409.94987, 19.610757, 16.6, 1.28],
      [409.87586, 19.616031, 16.7, 1.28],
      [409.75, 19.625, 32.1, 1.28],
      [409.75, 19.625, 18, 1.28],
      [409.75, 19.625, 16.6, 1.28],
      [409.75, 19.625, 50.1, 1.28],
      [409.734714, 19.626019, 32.3, 1.27],
      [409.709714, 19.627686, 17.5, 1.27],
      [409.638571, 19.632429, 49.8, 1.27],
      [409.614143, 19.634057, 17.1, 1.27],
      [409.456214, 19.647118, 180, 1.28],
    ],
    12,
  ],
] as const) {
  test(`a visitor hands off support without a jump during ${label}`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, "changfeng");
    try {
      rig.root.rotation.y = 0;
      let previous: T.Vector3[] | undefined;
      for (const [i, [z, y, ms, speed]] of rows.entries()) {
        rig.root.position.set(701.95, y, z);
        rig.animate({ ...peer, speed }, ms / 1000);
        const gaps = bootGaps(rig, game);
        const low = Math.min(...gaps);
        expect(low, `floor at z=${z}`).toBeGreaterThan(-0.006);
        expect(low, `support at z=${z}`).toBeLessThan(0.025);
        if (i >= transfer && i < transfer + 5)
          expect(gaps[1]!, `front boot at z=${z}`).toBeLessThan(0.025);
        const soles = rig.soles();
        if (previous) {
          const limit = 0.105 * Math.max(1, (ms / 1000) * 60);
          for (const [j, centre] of soles.entries())
            expect(centre.distanceTo(previous[j]!), `boot ${j} at z=${z}`).toBeLessThan(limit);
        }
        previous = soles;
      }
    } finally {
      rig.dispose();
    }
  });
}

test("a regular jog retains its first flight at the idle render rate", async () => {
  const speed = 4.35;
  for (const character of ["lanyu", "changfeng"] as const) {
    const rig = await visitor(undefined, character);
    try {
      const runner = { ...peer, character, avatar: character, speed };
      const dt = 1 / 12;
      rig.animate(runner, dt);
      let flight = false;
      for (let i = 0; i < 6; i++) {
        rig.move(speed * dt);
        rig.animate(runner, dt);
        if (Math.min(...bootGaps(rig)) >= 0.025) flight = true;
      }
      expect(flight, character).toBe(true);
    } finally {
      rig.dispose();
    }
  }
});

test("a visitor keeps the leading boot loaded when walking resumes after a pause", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, ms: number) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed: 2.17 }, ms / 1000);
    }
    draw(408.653723, 19.707757, 16.5);
    draw(408.609733, 19.728525, 16.9);
    draw(408.568605, 19.74794, 15.8);
    draw(408.522792, 19.769568, 17.6);
    draw(408.479583, 19.789967, 16.6);
    draw(408.436894, 19.81012, 16.4);
    draw(408.392643, 19.83101, 17);
    draw(408.349172, 19.851532, 16.7);
    draw(408.132082, 19.954017, 83.4);
    for (const ms of [83.4, 83.5]) draw(408.13, 19.955, ms);
    // The carrier pauses even though the reported speed stays constant.
    expect(bootGaps(rig, game)[1]!).toBeLessThan(0.025);
    for (const [z, y, ms] of [
      [408.084163, 19.972056, 81.4],
      [407.993865, 20.005655, 85.3],
      [407.958508, 20.018811, 33.4],
      [407.94083, 20.025389, 16.7],
      [407.923998, 20.031652, 15.9],
    ] as const) {
      draw(z, y, ms);
      const gaps = bootGaps(rig, game);
      expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
      expect(gaps[1]!).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

// Reproduce two short segments of a 12 Hz visitor crossing the lower
// flight. The carrier moves continuously between the two packet heights.
const libraryCrossings = [
  [
    [13.0374, -1.9214, 0.0834],
    [12.8931, -1.8949, 0.0834],
    [12.7488, -1.8683, 0.0834],
    [12.6803, -1.8406, 0.0821],
    [12.594, -1.8056, 0.0848],
    [12.454, -1.7346, 0.0834],
    [12.2721, -1.6423, 0.0834],
    [12.1995, -1.5789, 0.1335],
    [12.1659, -1.5495, 0.0331],
    [12.0808, -1.4753, 0.0836],
  ],
  [
    [11.2322, -0.9012, 0.0819],
    [11.4243, -1.0116, 0.083],
    [11.6218, -1.1251, 0.0853],
    [11.641, -1.1361, 0.0815],
    [11.648, -1.1428, 0.0853],
    [11.7253, -1.2172, 0.082],
    [11.8052, -1.2942, 0.0848],
    [12.0475, -1.4477, 0.0835],
    [12.4051, -1.6743, 0.0816],
    [12.4406, -1.6881, 0.0845],
  ],
] as const;

for (const character of ["changfeng", "lanyu"] as const) {
  test(character + " clears the library risers and nosings in both directions", async () => {
    const game = new Game();
    const { base, steps } = libraryProfile();
    function surface(point: T.Vector3) {
      const { v } = libraryLocal(point.x, point.z);
      const edge = steps.find((step) => Math.abs(step.front - v) <= 0.0265);
      if (edge && point.y >= base + edge.top - 0.034) return base + edge.top + 0.004;
      return groundLevel(point.x, point.z);
    }
    for (const [direction, crossing] of libraryCrossings.entries()) {
      const rig = await visitor(game, character);
      const yaw = direction * Math.PI - library.yaw;
      rig.root.rotation.y = -yaw;
      for (const [v, height, dt] of crossing) {
        const { x, z } = libraryPoint(0, v);
        const y = base + height;
        rig.root.position.set(x, y + 0.025, z);
        rig.animate({ ...peer, character, x, y, z, yaw, speed: 1.33 }, dt);
        for (const bone of ["Boot", "Shin"] as const) {
          const gap = Math.min(...skinGaps(rig, bone, game, surface));
          expect(gap, bone + " at " + v).toBeGreaterThan(-0.006);
        }
        expect(rig.root.position.toArray()).toEqual([x, y + 0.025, z]);
      }
      for (let i = 0; i < 12; i++) rig.animate({ ...peer, character, yaw, speed: 0 }, 1 / 12);
      expect(Math.min(...bootGaps(rig, game, surface))).toBeLessThan(0.025);
      rig.dispose();
    }
  });
}
test("an interrupted stair return keeps the upper toe loaded until the other boot lands", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, ms: number, speed: number) {
      rig.root.position.set(701.96, y, z);
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    // Reduced W16 approach. The right heel starts returning to the lower tread.
    draw(409.086119, 19.671522, 33.8, 0);
    draw(408.814297, 19.691045, 116.8, 0);
    draw(408.653466, 19.702596, 66.8, 0);
    draw(408.62239, 19.713114, 50, 0.84);
    draw(408.46498, 19.766391, 131.7, 0.84);
    draw(408.364276, 19.782538, 135.1, 0.73);
    draw(408.298646, 19.784713, 100.2, 0.73);
    for (let i = 0; i < 18; i++) draw(408.29, 19.785, 16.7, 0.73);
    for (const ms of [33.3, 83.5, 16.6]) draw(408.29, 19.785, ms, 0.73);
    draw(408.287988, 19.787012, 16.7, 0.73);
    draw(408.269083, 19.805917, 66.7, 0.73);

    // The left boot swings through the stop packet while the carrier catches up.
    function check(z: number, y: number, ms: number, speed = 0) {
      draw(z, y, ms, speed);
      const gaps = bootGaps(rig, game);
      expect(gaps[1]!, `right toe at z=${z}`).toBeLessThan(0.025);
      expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
    }
    check(408.245445, 19.829555, 83.4, 0.73);
    check(408.231128, 19.84287, 50);
    check(408.182483, 19.881519, 66.8);
    check(408.158161, 19.900844, 33.4);
    check(408.109662, 19.939378, 66.6);
    for (const ms of [33.4, 16.7, 16.6, 16.8, 33.3, 16.7, 16.7]) check(408.09, 19.955, ms);
  } finally {
    rig.dispose();
  }
});

// A slow descent can temporarily interpolate just above walking speed
// as consecutive packets reach the shorter lower flight.
test("a visitor keeps contact while catching up on the library steps", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  try {
    const yaw = Math.PI - library.yaw;
    rig.root.rotation.y = -yaw;
    for (const [v, height, dt] of [
      [9.79044, 0.11611, 0.0836],
      [9.98848, 0.03095, 0.0824],
      [10.1058, -0.07257, 0.0844],
      [10.27363, -0.22065, 0.0834],
      [10.32573, -0.25101, 0.0834],
      [10.51203, -0.35957, 0.0826],
      [10.70194, -0.47022, 0.0842],
      [10.82947, -0.58932, 0.0825],
    ] as const) {
      const { x, z } = libraryPoint(0, v);
      const y = library.base + height;
      rig.root.position.set(x, y + 0.025, z);
      rig.animate({ ...peer, character: "changfeng", x, y, z, yaw, speed: 1.7 }, dt);
      const low = Math.min(
        ...bootGaps(rig, game, (p) => {
          const { v } = libraryLocal(p.x, p.z);
          const step = libraryProfile().steps.find((s) => Math.abs(s.front - v) <= 0.0265);
          return step ? library.base + step.top + 0.004 : groundLevel(p.x, p.z);
        }),
      );
      expect(low, "support at " + v).toBeLessThan(0.025);
      expect(low, "clearance at " + v).toBeGreaterThan(-0.006);
    }
  } finally {
    rig.dispose();
  }
});

test("W16 turn from rest keeps the visitor's pivot loaded through the last quarter turn", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, yaw: number, speed: number, dt: number) {
      rig.root.position.set(701.96, 20.115, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, dt);
    }
    draw(407.45, 0, 0, 0.08);
    for (let i = 0; i < 15; i++) draw(407.35, 0, 0, 1 / 12);
    draw(407.35571, 0.17385, 1.45, 0.1);
    draw(407.37197, 0.33608, 0.73, 0.1282);
    let last = rig.soles()[0]!;
    for (let i = 0; i <= 10; i++) {
      draw(407.40275 + 0.02433 * i, 0.64317 + 0.24277 * i, 0.73, i ? 1 / 60 : 0.0212);
      const gaps = bootGaps(rig, game);
      expect(gaps[0]!, "left boot at " + i).toBeLessThan(0.025);
      expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
      const centre = rig.soles()[0]!;
      expect(centre.distanceTo(last)).toBeLessThan(0.088);
      last = centre;
    }
  } finally {
    rig.dispose();
  }
});
test("a visitor waits for the returning heel before lifting off and continuing uphill", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    function draw(z: number, y: number, speed: number, dt = 1 / 60) {
      rig.root.position.set(701.96, y, z);
      rig.animate({ ...peer, speed }, dt);
    }
    // Two approaches to the same step. A late packet leaves the leading
    // heel above the lower tread when its horizontal return finishes.
    for (const start of [409.82, 409.86]) {
      draw(start + 0.1, 19.615, 0, 0.18);
      for (let i = 0; i < 10; i++) draw(start, 19.615, 1.28, 1 / 12);
      for (let i = 1; i <= 31; i++)
        draw(start + ((408.54 - start) * i) / 31, 19.615 + (0.1 * i) / 31, 1.28, 1 / 30);
      for (let i = 1; i <= 8; i++) draw(408.54 - (0.106 * i) / 8, 19.715 + (0.049 * i) / 8, 0.73);
      draw(408.383, 19.77, 0.73, 0.1265);
      for (let i = 1; i <= 9; i++) draw(408.383 - (0.123 * i) / 9, 19.77 + (0.015 * i) / 9, 0.73);
      let high = 0,
        low = Infinity,
        shin = Infinity;
      function check(z: number, y: number, speed: number, dt = 1 / 60) {
        draw(z, y, speed, dt);
        const boot = Math.min(...bootGaps(rig, game));
        high = Math.max(boot, high);
        low = Math.min(boot, low);
        // Include the raised strip over the second riser.
        shin = Math.min(
          shin,
          ...skinGaps(rig, "Shin", game, (p) =>
            p.z >= 408.10667 && p.z <= 408.16067 ? 19.929854 : undefined,
          ),
        );
      }
      for (let i = 0; i < 21; i++) check(408.26, 19.785, 0.73);
      check(408.26, 19.785, 0.73, 1 / 30);
      for (let i = 1; i <= 12; i++) check(408.26 - i * 0.005, 19.785 + i * 0.005, 0.73);
      for (let i = 1; i <= 12; i++) check(408.2 - (0.14 * i) / 12, 19.845 + (0.11 * i) / 12, 0);
      for (let i = 0; i < 18; i++) check(408.06, 19.955, 0);
      expect(high, "support at " + start).toBeLessThan(0.025);
      expect(low).toBeGreaterThan(-0.006);
      expect(shin, "shin at " + start).toBeGreaterThan(-0.006);
    }
  } finally {
    rig.dispose();
  }
});
function libraryBootSurface() {
  const { base, steps } = libraryProfile();
  return (p: T.Vector3) => {
    const { v } = libraryLocal(p.x, p.z);
    const edge = steps.find((step) => Math.abs(step.front - v) <= 0.0265);
    if (edge && p.y >= base + edge.top - 0.034) return base + edge.top + 0.004;
    return groundLevel(p.x, p.z);
  };
}

test("an uphill visitor brakes on the library steps while the carrier is still moving", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  const surface = libraryBootSurface();
  const yaw = -library.yaw;
  const knee = () => rig.bone("Shin_L").getWorldPosition(new T.Vector3()).y;
  function step(v: number, height: number, dt: number, speed: number, check = false) {
    const { x, z } = libraryPoint(0, v);
    const y = library.base + height;
    const last = knee();
    const before = rig.soles()[0]!;
    rig.root.position.set(x, y + 0.025, z);
    rig.animate({ ...peer, avatar: "changfeng", character: "changfeng", x, y, z, yaw, speed }, dt);
    if (!check) return;
    const low = Math.min(...bootGaps(rig, game, surface));
    expect(low).toBeGreaterThan(-0.006);
    expect(low).toBeLessThan(0.025);
    const limit = 0.105 * Math.max(1, 60 * dt);
    expect(Math.abs(knee() - last), "left knee at " + v).toBeLessThan(limit);
    expect(rig.soles()[0]!.distanceTo(before), "left sole at " + v).toBeLessThan(limit);
  }
  try {
    rig.root.rotation.y = -yaw;
    // A short uphill approach followed by the switch to nearby updates.
    for (let i = 8; i >= 0; i--) {
      const d = (1.688 * i) / 6;
      step(9.884 + d, 0.129 - 0.694 * d, 1 / 6, 1.36);
    }
    step(9.7009, 0.189, 0.0833, 1.36);
    step(9.4654, 0.2662, 0.0835, 1.36);
    step(9.3989, 0.27365, 0.0834, 1.37);
    let t = 0;
    for (const ms of [33.3, 16, 17.4, 16.1, 17.3, 16.6, 16.8, 15.7, 17.6]) {
      t += ms / 1000;
      step(9.3989 - 2.116 * t, 0.27365 + 0.238 * t, ms / 1000, 1.37, ms === 17.6);
    }
    // The stop packet arrives with 4 mm of interpolated travel left.
    step(9.3989 - 2.116 * t - 0.004, 0.27365 + 0.238 * t, 0.0166, 0, true);
  } finally {
    rig.dispose();
  }
});

test("a visitor settles smoothly after stopping between the library flights", async () => {
  const game = new Game();
  const surface = libraryBootSurface();
  const yaw = -library.yaw;
  const dt = 1 / 60;
  const point = new T.Vector3();
  // Stop at the same tread with different amounts of the stride remaining.
  // Watch through the end of the heel return and recovery of the hips.
  for (const [speed, count] of [
    [1.4, 64],
    [1.36, 66],
  ] as const) {
    const rig = await visitor(game, "changfeng");
    try {
      rig.root.rotation.y = -yaw;
      const heights = () =>
        ["Shin_L", "Shin_R", "Pelvis"].map((name) => rig.bone(name).getWorldPosition(point).y);
      for (let i = 0; i <= count + 60; i++) {
        const { x, z } = libraryPoint(0, 9.05 + speed * dt * Math.max(0, count - i));
        const y = groundLevel(x, z);
        const before = rig.soles();
        const last = heights();
        rig.root.position.set(x, y + 0.025, z);
        rig.animate({ ...peer, x, y, z, yaw, speed: i <= count ? speed : 0 }, dt);
        if (i < count) continue;
        const low = Math.min(...bootGaps(rig, game, surface));
        expect(low).toBeGreaterThan(-0.006);
        expect(low).toBeLessThan(0.025);
        for (const [j, y] of heights().entries())
          expect(Math.abs(y - last[j]!), "joint " + j + " at " + i).toBeLessThan(0.105);
        for (const [j, sole] of rig.soles().entries())
          expect(sole.distanceTo(before[j]!), "sole " + j + " at " + i).toBeLessThan(0.105);
      }
    } finally {
      rig.dispose();
    }
  }
});

test("a visitor on the library steps lifts the knee smoothly at idle update rate", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  const dt = 1 / 12;
  const speed = 1.68;
  const yaw = -library.yaw;
  const point = new T.Vector3();
  const knees = () => ["Shin_L", "Shin_R"].map((name) => rig.bone(name).getWorldPosition(point).y);
  const surface = libraryBootSurface();
  try {
    rig.root.rotation.y = -yaw;
    for (let i = 0; i < 38; i++) {
      const { x, z } = libraryPoint(0, 14.7 - speed * dt * i);
      const y = groundLevel(x, z);
      const before = rig.soles();
      const last = knees();
      rig.root.position.set(x, y + 0.025, z);
      rig.animate({ ...peer, x, y, z, yaw, speed }, dt);
      if (!i) continue;
      const low = Math.min(...bootGaps(rig, game, surface));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      const limit = 0.105 * Math.max(1, 60 * dt);
      const after = knees();
      for (const [j, sole] of rig.soles().entries()) {
        expect(Math.abs(after[j]! - last[j]!), "knee at " + i).toBeLessThan(limit);
        expect(sole.distanceTo(before[j]!), "sole at " + i).toBeLessThan(limit);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a slow W16 visitor keeps support through a late uphill update", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    let high = 0;
    // Interpolated z, carrier y including its 25 mm lift, tick ms and packet speed.
    for (const [z, y, ms, speed] of [
      [409.71, 19.625, 83.3, 0],
      [409.709548, 19.625, 83.4, 1.28],
      [409.705581, 19.625, 83.3, 1.28],
      [409.701614, 19.625, 83.3, 1.28],
      [409.698433, 19.625218, 83.4, 1.27],
      [409.603804, 19.631708, 83.3, 1.27],
      [409.53237, 19.637067, 83.4, 1.28],
      [409.228698, 19.659847, 99.9, 1.28],
      [409.16, 19.665, 66.7, 1.3],
      [409.068273, 19.672056, 83.3, 1.3],
      [408.96098, 19.680309, 83.4, 1.3],
    ] as const) {
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, speed }, ms / 1000);
      const low = Math.min(...bootGaps(rig, game));
      expect(low, "clearance at " + z).toBeGreaterThan(-0.006);
      high = Math.max(high, low);
    }
    expect(high).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("a W16 visitor keeps a foot down when reversing off the landing after settling", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, yaw: number, speed: number, ms: number, y = 20.115) {
      rig.root.position.set(701.96, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    // Last uphill update, then the interpolated root settles despite a zero packet speed.
    draw(407.371115, 0, 0, 83.3, 20.114955);
    for (const ms of [83.5, 83.4, 82.1, 82.9, 85.2, 83.4, 83.4, 83.4, 83.4, 82, 84.8, 82.4]) {
      draw(407.35, 0, 0, ms);
    }
    // The root turns towards increasing z. Use its interpolated yaw, not the packet heading.
    for (const [z, yaw, speed, ms] of [
      [407.350743, -0.048657, 0.97, 83.2],
      [407.352354, -0.154206, 0.97, 84.6],
      [407.358626, -0.217999, 0.73, 82.6],
      [407.478645, -1.438771, 0.73, 84.2],
      [407.597666, -2.649395, 0.73, 83.5],
    ] as const) {
      draw(z, yaw, speed, ms);
      const low = Math.min(...bootGaps(rig, game));
      expect(low).toBeGreaterThan(-0.006);
      expect(low, "support at " + z).toBeLessThan(0.025);
    }
  } finally {
    rig.dispose();
  }
});

test("a W16 visitor loads the leading boot after a short pause and a downhill turn", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(x: number, y: number, z: number, yaw: number, speed: number, ms: number) {
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, ms / 1000);
      const low = Math.min(...bootGaps(rig, game));
      expect(low, "clearance at " + z).toBeGreaterThan(-0.006);
      expect(low, "support at " + z).toBeLessThan(0.025);
    }
    // The interpolated carrier keeps climbing after the packet reports a stop.
    draw(701.96, 19.95569576, 407.97055929, 0, 0.73, 82.9);
    draw(701.96, 20.02158183, 407.89588242, 0, 0.73, 82.8);
    draw(701.96, 20.08762704, 407.82102517, 0, 0.73, 83);
    draw(701.96, 20.09470203, 407.77940562, 0, 0.73, 84.9);
    draw(701.96, 20.10590749, 407.71348794, 0, 0.73, 82.2);
    draw(701.96, 20.10674771, 407.69098781, 0, 1.45, 84.6);
    draw(701.96, 20.11054004, 407.58943315, 0, 1.45, 83.5);
    draw(701.96, 20.11426878, 407.4895812, 0, 1.45, 82.1);
    draw(701.96, 20.11451898, 407.4418224, 0, 0, 84.6);
    draw(701.96, 20.11482395, 407.38360546, 0, 0, 83.5);
    for (const ms of [
      83.3, 83.4, 83.4, 83.4, 83.4, 83.4, 82.1, 82.7, 83.5, 84.6, 84.2, 82.1, 84.6, 83.2, 81.9,
    ]) {
      draw(701.96, 20.115, 407.35, 0, 0, ms);
    }
    // Follow the carrier yaw through the turn and the next step down.
    draw(701.96, 20.115, 407.36452, -0.20397143, 1.45, 84.8);
    draw(701.96, 20.115, 407.38106, -0.43631905, 1.45, 82.7);
    draw(701.9581454, 20.115, 407.44391979, -0.93588896, 0.73, 84.4);
    draw(701.95408506, 20.115, 407.58154083, -2.02961401, 0.73, 82.1);
    draw(701.9540406, 20.115, 407.5844632, -2.04170134, 0.73, 84.7);
    draw(701.95237706, 20.115, 407.69378625, -2.49387733, 0.73, 82.3);
    draw(701.9506832, 20.115, 407.80510183, -2.95429467, 0.73, 83.8);
    draw(701.95052207, 20.07726489, 407.84399214, -2.99809224, 0.73, 82.7);
    draw(701.95024287, 20.01187839, 407.91138037, -3.07398363, 0.73, 83);
  } finally {
    rig.dispose();
  }
});

test("a descending W16 visitor rolls over the last supported part of the trailing boot", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, y: number, yaw: number, speed: number, ms: number) {
      rig.root.position.set(701.96, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, speed }, ms / 1000);
    }
    // The carrier is still moving uphill after the stop packet.
    draw(407.47348672, 20.11375794, 0, 0, 83.4);
    draw(407.40212934, 20.11447567, 0, 0, 83.5);
    for (const ms of [
      83.4, 83.4, 83.3, 83.3, 83.6, 82.4, 84.3, 83.4, 83.5, 83.4, 83.1, 83.7, 83.4, 83.4, 83.4,
    ]) {
      draw(407.35, 20.115, 0, 0, ms);
    }
    // Follow the interpolated turn through the transfer to the pavement.
    let peak = 0;
    for (const [z, y, yaw, speed, ms] of [
      [407.36549714, 20.115, 0.19371429, 1.45, 83.4],
      [407.38456, 20.115, 0.432, 1.45, 83.4],
      [407.44331064, 20.115, 0.89256259, 0.73, 83.4],
      [407.5869999, 20.115, 2.01898254, 0.73, 83.4],
      [407.5869999, 20.115, 2.01898254, 0.73, 82.6],
      [407.69994673, 20.115, 2.48277495, 0.73, 84.2],
      [407.81316507, 20.115, 2.94768224, 0.73, 83.4],
      [407.8519831, 20.07777228, 2.99242944, 0.73, 82.4],
      [407.92169037, 20.01092079, 3.07278399, 0.73, 84.4],
      [407.93386354, 20.00730582, 3.07712913, 0.73, 82.7],
      [408.01186549, 19.98414221, 3.10497147, 0.73, 83.3],
      [408.08996108, 19.9609508, 3.13284723, 0.73, 83.4],
      [408.13360144, 19.90611921, 3.13507625, 0.73, 84.2],
      [408.19164938, 19.83318533, 3.13804116, 0.73, 83.4],
      [408.21537609, 19.82639427, 3.13831724, 0.73, 83],
      [408.28563397, 19.80628505, 3.13913472, 0.73, 83.8],
      [408.35480192, 19.78648779, 3.13993952, 0.73, 82.5],
      [408.4246397, 19.75952991, 3.13996233, 1.55, 84.4],
    ] as const) {
      draw(z, y, yaw, speed, ms);
      const low = Math.min(...bootGaps(rig, game));
      expect(low, "clearance at " + z).toBeGreaterThan(-0.006);
      peak = Math.max(peak, low);
    }
    expect(peak).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("an uphill library visitor keeps a boot loaded through a long climbing stride", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  const surface = libraryBootSurface();
  const yaw = -1.2;
  try {
    rig.root.rotation.y = -yaw;
    // Interpolated carrier (including its label lift), tick length and the
    // packet speed applied on that tick. The carrier briefly outruns it.
    for (const [x, y, z, ms, speed] of [
      [-772.57, 11.375, -460.53, 83.4, 0],
      [-772.57314667, 11.37539333, -460.53118, 83.4, 1.28],
      [-772.57947048, 11.37618381, -460.53355143, 83, 1.28],
      [-772.58413943, 11.37701463, -460.5353376, 83.9, 1.3],
      [-772.71841201, 11.40090781, -460.58670541, 83.4, 1.3],
      [-772.85236261, 11.42474369, -460.63795003, 83.2, 1.3],
      [-772.91970595, 11.43837727, -460.66330242, 83.6, 1.31],
      [-773.03982802, 11.46269582, -460.70852414, 83.3, 1.31],
      [-773.06422597, 11.46703682, -460.71838135, 83.4, 1.31],
      [-773.21061365, 11.49308277, -460.77752465, 83.4, 1.31],
      [-773.35717686, 11.51915996, -460.83673885, 83.5, 1.31],
      [-773.44268859, 11.53666206, -460.86910429, 83.2, 1.31],
      [-773.55507544, 11.55966482, -460.91164172, 82.8, 1.31],
      [-773.59961812, 11.56890578, -460.92838222, 84.2, 1.32],
      [-773.72980778, 11.59591531, -460.97731147, 83.3, 1.32],
      [-773.8589034, 11.62269787, -461.02582956, 82.6, 1.32],
      [-773.95182891, 11.64205377, -461.06438082, 84, 1.32],
      [-774.05525798, 11.66359752, -461.10728961, 83.7, 1.32],
      [-774.11939029, 11.67478208, -461.13181403, 83.4, 1.32],
      [-774.24291534, 11.69632463, -461.17905045, 83.4, 1.32],
      [-774.25413449, 11.70005326, -461.18347891, 83.4, 1.33],
      [-774.4003341, 11.748642, -461.24118727, 83.4, 1.33],
      [-774.54653371, 11.79723074, -461.29889562, 83.4, 1.33],
      [-774.62548805, 11.84505788, -461.33147761, 83.4, 1.33],
      [-774.746532, 11.91838111, -461.38142868, 83.4, 1.33],
      [-774.78445752, 11.94098388, -461.39588769, 83.4, 1.33],
      [-774.93579667, 12.03117866, -461.45358539, 83.4, 1.33],
      [-775.08713581, 12.12137345, -461.51128308, 83.4, 1.33],
      [-775.17876575, 12.23766992, -461.5456941, 83.5, 1.34],
      [-775.28764982, 12.37586531, -461.5865848, 83.3, 1.34],
      [-775.34343774, 12.4203625, -461.60862761, 83.5, 1.34],
    ] as const) {
      const before = rig.soles();
      const dt = ms / 1000;
      rig.root.position.set(x, y, z);
      rig.animate({ ...peer, character: "changfeng", x, y: y - 0.025, z, yaw, speed }, dt);
      const low = Math.min(...bootGaps(rig, game, surface));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      if (speed) {
        for (const [j, sole] of rig.soles().entries()) {
          expect(sole.distanceTo(before[j]!)).toBeLessThan(0.105 * Math.max(1, 60 * dt));
        }
      }
    }
  } finally {
    rig.dispose();
  }
});

test("an uphill visitor can load the first tread when the carrier briefly slows", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  const surface = libraryBootSurface();
  const yaw = -1.2;
  try {
    rig.root.rotation.y = -yaw;
    // Interpolated carrier (including its label lift), tick length and the
    // packet speed applied on that tick. The carrier nearly stops mid-swing.
    for (const [x, y, z, ms, speed] of [
      [-772.57, 11.375, -460.53, 81.6, 0],
      [-772.57458667, 11.37565524, -460.5316381, 85.2, 1.29],
      [-772.58548, 11.37721143, -460.53552857, 81.7, 1.29],
      [-772.59682667, 11.37883238, -460.53958095, 85.1, 1.29],
      [-772.72024475, 11.40195497, -460.58865105, 83.4, 1.31],
      [-772.86007393, 11.4281522, -460.64424607, 83.5, 1.31],
      [-772.94225395, 11.44480306, -460.67556964, 82, 1.31],
      [-773.08835176, 11.47440459, -460.73125597, 84.8, 1.31],
      [-773.11350795, 11.47886635, -460.74073563, 83.3, 1.31],
      [-773.25543645, 11.50403906, -460.79421885, 83.5, 1.31],
      [-773.39719497, 11.52918164, -460.84763801, 83.4, 1.31],
      [-773.48722202, 11.54634378, -460.8821853, 82.8, 1.31],
      [-773.60865723, 11.56949337, -460.92878525, 83.9, 1.31],
      [-773.65240439, 11.57841135, -460.94664864, 83.4, 1.32],
      [-773.78507759, 11.60545716, -461.00082345, 83.4, 1.32],
      [-773.91663723, 11.63227596, -461.05454355, 82.7, 1.32],
      [-774.00906357, 11.65150961, -461.08936591, 84, 1.32],
      [-774.1122024, 11.67297249, -461.12822429, 82.8, 1.32],
      [-774.174407, 11.68550799, -461.15283465, 83.9, 1.33],
      [-774.3028096, 11.71138374, -461.2036353, 83.6, 1.33],
      [-774.30917536, 11.71323036, -461.20606556, 81.5, 1.33],
      [-774.46000874, 11.75698515, -461.26364927, 85.3, 1.33],
      [-774.60429952, 11.79884202, -461.31873521, 81.6, 1.33],
      [-774.68736216, 11.88728715, -461.35327174, 84.9, 1.33],
      [-774.81804529, 12.02643859, -461.40760835, 83.7, 1.33],
      [-774.84904378, 12.0500922, -461.41926878, 83, 1.34],
      [-774.99515461, 12.16158305, -461.47422998, 83.9, 1.34],
      [-775.13708588, 12.26988466, -461.52761899, 81.5, 1.34],
      [-775.22567156, 12.32997158, -461.56409694, 84.5, 1.34],
      [-775.33923949, 12.40700374, -461.61086212, 84.1, 1.34],
    ] as const) {
      const before = rig.soles();
      const dt = ms / 1000;
      rig.root.position.set(x, y, z);
      rig.animate({ ...peer, character: "changfeng", x, y: y - 0.025, z, yaw, speed }, dt);
      const low = Math.min(...bootGaps(rig, game, surface));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      if (speed) {
        for (const [j, sole] of rig.soles().entries()) {
          expect(sole.distanceTo(before[j]!)).toBeLessThan(0.105 * Math.max(1, 60 * dt));
        }
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a walking W16 visitor finishes the swing smoothly when the carrier catches up", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    rig.root.rotation.y = 0;
    let previous: T.Vector3[] | undefined;
    // Carrier z, y including the label lift, tick ms and applied packet speed.
    // The stick stays down as the carrier nearly stalls, then catches up.
    for (const [z, y, ms, speed] of [
      [410.44, 19.575, 84.7, 0],
      [410.43878667, 19.57509333, 83.4, 1.28],
      [410.42846095, 19.57588762, 83.4, 1.28],
      [410.41837048, 19.57666381, 81.5, 1.28],
      [410.31570026, 19.5847819, 85.3, 1.28],
      [410.16781259, 19.59647531, 83.4, 1.28],
      [410.12604735, 19.59869975, 83.5, 1.28],
      [409.98168866, 19.60638837, 83.3, 1.28],
      [409.83698338, 19.61409546, 83.5, 1.28],
      [409.73182012, 19.62149786, 82.9, 1.28],
      [409.60859112, 19.6301719, 83.9, 1.28],
      [409.55348951, 19.63475364, 82, 1.28],
      [409.42735152, 19.64524212, 84.7, 1.28],
      [409.42175644, 19.64564106, 82.4, 1.29],
      [409.24913786, 19.65794906, 83.3, 1.29],
      [409.07382536, 19.67044914, 84.6, 1.29],
      [408.99086713, 19.67673863, 83.4, 1.31],
      [408.86002375, 19.68665854, 81.7, 1.31],
    ] as const) {
      const dt = ms / 1000;
      rig.root.position.set(701.95, y, z);
      rig.animate({ ...peer, character: "changfeng", yaw: 0, speed }, dt);
      const low = Math.min(...bootGaps(rig, game));
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      const soles = rig.soles();
      if (previous) {
        const limit = 0.105 * Math.max(1, 60 * dt);
        for (const [j, sole] of soles.entries()) {
          expect(sole.distanceTo(previous[j]!), "boot " + j + " at " + z).toBeLessThan(limit);
        }
      }
      previous = soles;
    }
  } finally {
    rig.dispose();
  }
});
test("a visitor keeps the walking swing smooth when aiming at the first W16 tread", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  for (const scale of [1, 0.99, 1.01]) {
    const rig = await visitor(game, "changfeng");
    const actor = { ...peer, character: "changfeng", yaw: 0, speed: 0 };
    try {
      // Finish the previous turn and let both feet settle before starting uphill.
      rig.root.position.set(701.95, 19.57584095, 410.42822667);
      rig.root.rotation.y = 0.26405905;
      rig.animate(actor, 0.0834);
      rig.root.position.set(701.95, 19.57505238, 410.43926667);
      rig.root.rotation.y = 0.01644762;
      rig.animate(actor, 0.0828);
      rig.root.position.set(701.95, 19.575, 410.44);
      rig.root.rotation.y = 0;
      for (const ms of [83.4, 84, 83.4, 81.6, 82, 86.6, 82.1, 84.7, 83.4, 83.4, 83])
        rig.animate(actor, ms / 1000);

      let last = rig.soles();
      // Carrier z, lifted y, tick ms, applied packet speed and any lateral drift.
      // The carrier catches up before the stop packet and moves again at speed zero.
      for (const [z, y, ms, speed, x = 701.95] of [
        [410.43975143, 19.575, 82.5, 0.5],
        [410.43894476, 19.575, 84.7, 0.5],
        [410.43815524, 19.575, 82.9, 0.5],
        [410.34193722, 19.58245428, 84, 1.28],
        [410.23627606, 19.59064014, 82.8, 1.28],
        [410.17419924, 19.59557746, 83.9, 1.28],
        [410.04715478, 19.60568202, 83.5, 1.28],
        [410.03457669, 19.60632627, 83.3, 1.28],
        [409.87800771, 19.61434578, 83.4, 1.28],
        [409.72369152, 19.6222499, 82.2, 1.28],
        [409.63946693, 19.62855932, 84.7, 1.27],
        [409.51403569, 19.63795561, 83.1, 1.27],
        [409.4816437, 19.64043, 81.8, 1.28],
        [409.33474165, 19.65165168, 83.9, 1.28],
        [409.18643887, 19.66298036, 84.7, 1.28],
        [409.0893049, 19.67044742, 83.4, 1.3],
        [408.97246053, 19.67942969, 82.4, 1.3],
        [408.9165264, 19.68373171, 83.8, 1.31],
        [408.77735303, 19.69443586, 84.1, 1.31],
        [408.77735303, 19.69443586, 82.9, 0],
        [408.68669009, 19.70301363, 83.9, 0, 701.95417123],
        [408.59645992, 19.71155047, 83.4, 0, 701.95832255],
        [408.53956214, 19.73000457, 83.3, 0.73, 701.95874401],
      ] as const) {
        const dt = (scale * ms) / 1000;
        rig.root.position.set(x, y, z);
        rig.animate({ ...actor, speed }, dt);
        const low = Math.min(...bootGaps(rig, game));
        expect(low).toBeGreaterThan(-0.006);
        expect(low).toBeLessThan(0.025);
        const soles = rig.soles();
        for (const [j, sole] of soles.entries()) {
          const limit = 0.105 * Math.max(1, 60 * dt);
          expect(sole.distanceTo(last[j]!), "boot " + j + " at " + z).toBeLessThan(limit);
        }
        last = soles;
      }
    } finally {
      rig.dispose();
    }
  }
});
test("a W16 visitor keeps support through a staggered turn from the sill", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    function draw(z: number, yaw: number, ms: number, speed: number, y = 20.115, x = 701.96) {
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, character: "changfeng", yaw, speed }, ms / 1000);
    }
    // The pause after the last movement lasts 683.3 ms, just short of settling.
    // Keep the uphill approach so the turn starts on the recorded foot.
    draw(410.44, 0, 83.3, 0, 19.575, 701.95);
    draw(410.43506, 0, 83.4, 1.28, 19.57526, 701.95);
    draw(410.416982857, 0, 99.9, 1.28, 19.576211429, 701.95);
    draw(410.404913333, 0, 66.7, 1.28, 19.576846667, 701.95);
    draw(410.250526977, 0, 83.4, 1.28, 19.587322326, 701.95);
    draw(410.079511239, 0, 83.3, 1.28, 19.598926347, 701.95);
    draw(410.006523623, 0, 83.4, 1.28, 19.604076539, 701.95);
    draw(409.854145968, 0, 83.3, 1.28, 19.614828694, 701.95);
    draw(409.845564859, 0, 83.3, 1.27, 19.615485565, 701.95);
    draw(409.683108851, 0, 83.3, 1.27, 19.627921339, 701.95);
    draw(409.520457818, 0, 83.4, 1.27, 19.640372041, 701.95);
    draw(409.440116681, 0, 83.3, 1.28, 19.646745333, 701.95);
    draw(409.312154601, 0, 83.3, 1.28, 19.656896293, 701.95);
    draw(409.282064605, 0, 83.4, 1.3, 19.659231319, 701.95);
    draw(409.133047479, 0, 83.2, 1.3, 19.670795258, 701.95);
    draw(408.983672139, 0, 83.4, 1.31, 19.682386995, 701.95);
    draw(408.886952018, 0, 83.4, 1.31, 19.689834526, 701.95);
    draw(408.765210503, 0, 83.2, 1.31, 19.699208727, 701.95);
    draw(408.740101778, 0, 83.4, 0, 19.700088886, 701.951519802);
    draw(408.671891105, 0, 83.4, 0, 19.702479936, 701.955648515);
    draw(408.603762219, 0, 83.3, 0.73, 19.70486812, 701.959772277);
    draw(408.5318808, 0, 83.3, 0.73, 19.73313633, 701.959852611);
    draw(408.450081317, 0, 83.3, 0.73, 19.765304935, 701.95994403);
    draw(408.411773931, 0, 83.4, 0.73, 19.769740851, 701.959956636);
    draw(408.339415537, 0, 83.3, 0.73, 19.778119804, 701.959980448);
    draw(408.331452965, 0, 83.3, 0.73, 19.78555542, 701.959981269);
    draw(408.253326082, 0, 83.4, 0.73, 19.85851194, 701.959989334);
    draw(408.175292876, 0, 83.3, 0.73, 19.931380983, 701.959997389);
    draw(408.159897283, 0, 83.3, 0, 19.937957396, 701.959998116);
    draw(408.132551647, 0, 100, 0, 19.949638413, 701.959999407);
    draw(408.121941105, 0, 66.6, 0.73, 19.950193151, 701.959999469);
    draw(408.079600475, 0, 83.4, 0.73, 19.952406797, 701.959999713);
    draw(408.037310612, 0, 83.3, 0.73, 19.954617788, 701.959999958);
    draw(407.990566574, 0, 83.3, 0.73, 19.954747903, 701.959999972);
    draw(407.933903016, 0, 83.4, 0.73, 19.954905629, 701.95999999);
    draw(407.908645576, 0, 83.3, 0.73, 19.981179149, 701.959999991);
    draw(407.845197669, 0, 83.4, 0.73, 20.047179498, 701.959999996);
    draw(407.781901916, 0, 83.2, 0.73, 20.113021572);
    draw(407.730226652, 0, 83.4, 0.73, 20.11374204);
    draw(407.673219813, 0, 83.4, 0.73, 20.114536842);
    draw(407.614328487, 0, 83.2, 1.45, 20.114644559);
    draw(407.50685504, 0, 83.4, 1.45, 20.114841136);
    draw(407.49787628, 0, 83.3, 0, 20.114850229);
    draw(407.432838824, 0, 83.3, 0, 20.1149161);
    draw(407.367723292, 0, 83.4, 0, 20.11498205);
    for (const ms of [83.4, 83.2, 83.4, 83.3, 83.4, 83.2, 83.4, 83.3, 100.1])
      draw(407.35, 0, ms, 0);
    // Interpolated z and yaw, elapsed milliseconds and packet speed.
    const right = rig.bone("Boot_R");
    let planted: { world: T.Vector3; local: T.Vector3 } | undefined;
    for (const [z, yaw, ms, speed, check] of [
      [407.350033727, 0.002529511, 66.6, 0.48],
      [407.350861026, 0.064576927, 83.4, 0.48],
      [407.351686341, 0.126475548, 83.2, 0.48],
      [407.441655016, 1.110120245, 100, 0.73],
      [407.552191751, 2.318639468, 83.3, 0.73],
      [407.566881703, 2.3828845, 66.7, 0.73],
      [407.644422337, 2.72200068, 83.4, 0.73, "pass"],
      [407.721869996, 3.060710246, 83.3, 0.73, "plant"],
      [407.768536075, 3.085689263, 83.4, 0.73, "transfer"],
      [407.829487689, 3.118314919, 83.2, 0.73],
    ] as const) {
      const before = rig.soles();
      draw(z, yaw, ms, speed);
      // The upper strip extends beyond the stone.
      const contact = new T.Vector3(0, Infinity, 0);
      const gaps = bootGaps(rig, game, (p) => {
        if (p.z < 407.82334 || p.z > 407.87734) return;
        if (p.y < contact.y) contact.copy(p);
        return 20.0945;
      });
      const low = Math.min(...gaps);
      expect(low).toBeGreaterThan(-0.006);
      expect(low, "support at " + z).toBeLessThan(0.025);
      const feet = rig.soles();
      if (check === "pass") {
        // At this angle the armoured boots overlap below 24.3 cm.
        const span = feet[1]!.clone().sub(feet[0]!);
        expect(span.x * Math.cos(yaw) + span.z * Math.sin(yaw)).toBeGreaterThan(0.25);
      } else if (check === "plant") {
        // Follow the same part of the loaded boot as the other heel lands.
        expect(contact.y - 20.0945).toBeLessThan(0.025);
        planted = { world: contact, local: right.worldToLocal(contact.clone()) };
      } else if (check === "transfer") {
        const p = right.localToWorld(planted!.local);
        expect(Math.hypot(p.x - planted!.world.x, p.z - planted!.world.z)).toBeLessThan(0.025);
      }
      for (const [j, sole] of feet.entries()) {
        expect(sole.distanceTo(before[j]!)).toBeLessThan(0.105 * Math.max(1, (60 * ms) / 1000));
      }
    }
  } finally {
    rig.dispose();
  }
});

test("a W16 visitor clears the nosings and the opposite leg while turning down from the sill", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    const hits = new Set<string>();
    const ray = new T.Ray(),
      hit = new T.Vector3();
    function crosses(a: T.Triangle, b: T.Triangle) {
      for (const [p, q] of [
        [a.a, a.b],
        [a.b, a.c],
        [a.c, a.a],
      ] as const) {
        ray.origin.copy(p);
        ray.direction.subVectors(q, p).normalize();
        if (
          ray.intersectTriangle(b.a, b.b, b.c, false, hit) &&
          hit.distanceToSquared(p) <= p.distanceToSquared(q)
        )
          return true;
      }
      return false;
    }
    // Probe both sides of the actual plates. A guard can clip the nosing between vertices.
    function check(part: "Boot" | "Shin", front: number, top: number) {
      const lip = new T.Box3(
        new T.Vector3(701.10502, top - 0.037, front - 0.054),
        new T.Vector3(704.05502, top, front),
      );
      const sides = [[], []] as [T.Triangle[], T.Triangle[]];
      rig.root.updateMatrixWorld(true);
      rig.model.traverseVisible((node) => {
        if (!(node instanceof T.SkinnedMesh)) return;
        const {
          index,
          attributes: { position, skinIndex, skinWeight },
        } = node.geometry;
        const sidesOf = node.skeleton.bones.map((b) => [part + "_L", part + "_R"].indexOf(b.name));
        const side = new Int8Array(position!.count).fill(-1);
        const v = (i: number) =>
          node.getVertexPosition(i, new T.Vector3()).applyMatrix4(node.matrixWorld);
        for (let i = 0; i < side.length; i++)
          for (let j = 0; j < 4; j++)
            if (skinWeight!.getComponent(i, j) >= 0.8)
              side[i] = sidesOf[skinIndex!.getComponent(i, j)]!;
        for (let k = 0; k < (index?.count ?? side.length); k += 3) {
          const a = index ? index.getX(k) : k,
            b = index ? index.getX(k + 1) : k + 1,
            c = index ? index.getX(k + 2) : k + 2;
          const group = Math.max(side[a]!, side[b]!, side[c]!);
          if (group < 0) continue;
          const face = new T.Triangle(v(a), v(b), v(c));
          if (lip.intersectsTriangle(face)) hits.add(part + " at strip " + front);
          sides[group]!.push(face);
        }
      });
      const [left, right] = sides;
      expect(Math.min(left.length, right.length)).toBeGreaterThan(0);
      const box = new T.Box3();
      for (const a of left) {
        box.setFromPoints([a.a, a.b, a.c]);
        if (right.some((b) => box.intersectsTriangle(b) && (crosses(a, b) || crosses(b, a)))) {
          hits.add(part + " against " + part);
          break;
        }
      }
    }
    function draw(z: number, y: number, ms: number, speed: number, yaw = 0, x = 701.96) {
      rig.root.position.set(x, y, z);
      rig.root.rotation.y = -yaw;
      rig.animate({ ...peer, character: "changfeng", speed, yaw }, ms / 1000);
    }
    // Interpolated roots and packet speeds. Keep the climb, including the zero-speed
    // packet, to place the turn just before the visitor finishes settling.
    draw(410.44, 19.575, 83.3, 1.28, 0, 701.95);
    draw(410.4215314, 19.576539, 83.3, 1.28, 0, 701.95);
    draw(410.4024686, 19.5781276, 83.4, 1.28, 0, 701.95);
    draw(410.3013233, 19.5841347, 83.2, 1.28, 0, 701.95);
    draw(410.0773267, 19.597438, 100.1, 1.28, 0, 701.95);
    draw(410.0589464, 19.5987459, 66.6, 1.28, 0, 701.95);
    draw(409.8994589, 19.610095, 83.3, 1.28, 0, 701.95);
    draw(409.73978, 19.6214577, 83.4, 1.28, 0, 701.95);
    draw(409.6449002, 19.6284428, 83.3, 1.27, 0, 701.95);
    draw(409.5118449, 19.6382383, 83.3, 1.27, 0, 701.95);
    draw(409.4377908, 19.643871, 100.0, 1.28, 0, 701.95);
    draw(409.3207431, 19.6527737, 66.7, 1.28, 0, 701.95);
    draw(409.1743897, 19.6639055, 83.4, 1.3, 0, 701.95);
    draw(409.0783669, 19.6715667, 83.2, 1.3, 0, 701.95);
    draw(408.969262, 19.6802717, 83.4, 1.3, 0, 701.95);
    draw(408.9034189, 19.6849335, 83.4, 1.31, 0, 701.95);
    draw(408.7594629, 19.6951258, 83.3, 1.31, 0, 701.95);
    draw(408.7564292, 19.6954816, 83.3, 0.48, 0, 701.950179);
    draw(408.6722455, 19.7053545, 99.9, 0.48, 0, 701.9551467);
    draw(408.6160388, 19.7119462, 66.7, 0.48, 0, 701.9584635);
    draw(408.5533778, 19.7313398, 83.4, 0.73, 0, 701.9588714);
    draw(408.4552639, 19.7617059, 83.3, 0.73, 0, 701.9595101);
    draw(408.438171, 19.763745, 83.4, 0.73, 0, 701.9595529);
    draw(408.3577285, 19.7733414, 83.3, 0.73, 0, 701.9597548);
    draw(408.277286, 19.7829379, 83.3, 0.73, 0, 701.9599566);
    draw(408.2311584, 19.8407501, 83.3, 0.73, 0, 701.9599712);
    draw(408.1625497, 19.9267382, 100.1, 0.73, 0, 701.9599929);
    draw(408.1479414, 19.9311991, 66.6, 0, 0, 701.959994);
    draw(408.1021474, 19.9451832, 100.0, 0, 0, 701.9599975);
    draw(408.1021474, 19.9451832, 66.6, 0.73, 0, 701.9599975);
    draw(408.0408038, 19.9491412, 83.4, 0.73, 0, 701.9599985);
    check("Shin", 408.160667, 19.929854);
    draw(407.9777182, 19.9532116, 83.3, 0.73, 0, 701.9599995);
    check("Shin", 408.160667, 19.929854);
    draw(407.9433806, 19.9908199, 83.3, 0.73, 0, 701.9599997);
    check("Shin", 408.160667, 19.929854);
    draw(407.8821315, 20.0579029, 83.3, 0.73, 0, 701.9599998);
    draw(407.8707993, 20.0614555, 83.4, 0.73, 0, 701.9599999);
    draw(407.7952814, 20.0851299, 83.3, 0.73, 0, 701.9599999);
    draw(407.7197634, 20.1088043, 83.3, 0.73);
    draw(407.663823, 20.1107323, 83.4, 1.45);
    draw(407.5740311, 20.1138271, 100.0, 1.45);
    draw(407.54, 20.115, 66.6, 1.45);
    draw(407.54, 20.115, 100.1, 1.45);
    draw(407.54, 20.115, 66.6, 0);
    draw(407.5067721, 20.115, 83.4, 0);
    draw(407.4679519, 20.115, 83.3, 0);
    draw(407.4291317, 20.115, 83.3, 0);
    draw(407.3903115, 20.115, 83.3, 0);
    draw(407.3514913, 20.115, 83.3, 0);
    for (const ms of [83.4, 83.3, 83.3, 100, 66.7, 83.3, 83.4, 83.3, 83.3])
      draw(407.35, 20.115, ms, 0);
    draw(407.3550971, 20.115, 100.0, 1.45, 0.108739);
    draw(407.36272, 20.115, 66.7, 1.45, 0.27136);
    draw(407.378655, 20.115, 99.9, 0.73, 0.4149317);
    draw(407.4838891, 20.115, 66.7, 0.73, 1.3630733);
    draw(407.6418191, 20.115, 100.1, 0.73, 2.7859966);
    check("Boot", 407.877342, 20.0945);
    draw(407.6742223, 20.115, 66.6, 0.73, 2.8585139);
    draw(407.7524909, 20.115, 100.0, 0.73, 3.0336764);
    check("Shin", 407.877342, 20.0945);
    const planted = rig.soles()[0]!;
    draw(407.7586327, 20.1097593, 66.7, 0.73, 3.0371589);
    check("Shin", 407.877342, 20.0945);
    const after = rig.soles()[0]!;
    if (Math.hypot(after.x - planted.x, after.z - planted.z) >= 0.025)
      hits.add("left boot moved after landing");
    draw(407.8516893, 20.0303548, 100.0, 0.73, 3.089925);
    expect([...hits]).toEqual([]);
  } finally {
    rig.dispose();
  }
});

function bootHits(model: T.Object3D) {
  const left: T.Triangle[] = [],
    right: T.Triangle[] = [];
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh)) return;
    const {
      index,
      attributes: { skinIndex, skinWeight },
    } = mesh.geometry;
    const sides = mesh.skeleton.bones.map((b) =>
      b.name === "Boot_L" ? left : b.name === "Boot_R" ? right : null,
    );
    const point = (i: number) =>
      mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(mesh.matrixWorld);
    const side = (i: number) => {
      for (let j = 0; j < 4; j++)
        if (skinWeight!.getComponent(i, j) >= 0.8) return sides[skinIndex!.getComponent(i, j)];
    };
    for (let i = 0; i < (index?.count ?? skinWeight!.count); i += 3) {
      const a = index?.getX(i) ?? i,
        b = index?.getX(i + 1) ?? i + 1,
        c = index?.getX(i + 2) ?? i + 2;
      const group = side(a) ?? side(b) ?? side(c);
      group?.push(new T.Triangle(point(a), point(b), point(c)));
    }
  });
  expect(Math.min(left.length, right.length)).toBeGreaterThan(0);
  const edge = new T.Line3(),
    plane = new T.Plane(),
    hit = new T.Vector3(),
    box = new T.Box3();
  function crosses(a: T.Triangle, b: T.Triangle) {
    b.getPlane(plane);
    const cuts = (x: T.Vector3, y: T.Vector3) =>
      plane.intersectLine(edge.set(x, y), hit) && b.containsPoint(hit);
    return cuts(a.a, a.b) || cuts(a.b, a.c) || cuts(a.c, a.a);
  }
  let count = 0;
  for (const a of left) {
    box.setFromPoints([a.a, a.b, a.c]);
    for (const b of right) if (b.intersectsBox(box) && (crosses(a, b) || crosses(b, a))) count++;
  }
  return count;
}

test("a returning W16 visitor keeps both boots clear through the next two treads", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  try {
    // The soles pass 204 mm apart across the body even as the boots intersect.
    const overlaps: number[] = [];
    let checking = false;
    // Interpolate from the last displayed pose. Each packet gives the span,
    // age at its first update and the per-frame animation intervals in ms.
    function packet(
      x: number,
      y: number,
      z: number,
      yaw: number,
      speed: number,
      span: number,
      elapsed: number,
      times: number[],
    ) {
      const from = rig.root.position.clone(),
        to = new T.Vector3(x, y + 0.025, z);
      const rotation = rig.root.rotation.y;
      for (const [index, ms] of times.entries()) {
        if (index) elapsed += ms;
        const t = T.MathUtils.clamp(elapsed / span, 0, 1);
        rig.root.position.lerpVectors(from, to, t);
        rig.root.rotation.y = T.MathUtils.lerp(rotation, -yaw, t);
        rig.animate({ ...peer, character: "changfeng", x, y, z, yaw, speed }, ms / 1000);
        if (checking) {
          rig.root.updateMatrixWorld(true);
          overlaps.push(bootHits(rig.model));
        }
      }
    }
    // The incoming turn before the climb sets the leading foot after the pause.
    rig.root.position.set(701.93, 19.585, 410.31);
    rig.root.rotation.y = 3.14;
    rig.animate(
      { ...peer, character: "changfeng", x: 701.93, y: 19.56, z: 410.31, yaw: -3.14, speed: 0 },
      0.0165,
    );
    const approach = [
      16.5, 16.8, 16.1, 17.5, 16.8, 15.2, 18.1, 14.9, 18.1, 17.0, 16.8, 15.8, 17.5, 16.7, 16.7,
      16.6, 16.4, 17.0, 16.7, 16.7, 16.7, 16.7, 16.6, 16.3, 17.1, 16.7, 14.8, 18.2, 16.6, 83.3,
      83.9, 82.2, 83.4, 83.5, 82.6, 85.3, 82.7, 84.1, 82.7, 84.1, 88.1, 78.3, 83.7, 83.5, 83.4,
      82.1, 83.8, 84.4, 82.5,
    ];
    packet(701.95, 19.6, 409.71, 0, 0, 1050, 11.4, approach);
    packet(701.95, 19.61, 409.62, 0, 1.28, 1050, 7, [83.1, 84.5, 83.5]);
    packet(701.95, 19.63, 409.37, 0, 1.27, 202.2, 55.5, [82.7, 84.1]);
    packet(701.95, 19.65, 409.11, 0, 1.29, 201.3, 21.6, [83.3, 83.1, 82.2]);
    packet(701.95, 19.67, 408.83, 0, 1.3, 200.4, 70.5, [84.0, 84.0]);
    packet(701.95, 19.68, 408.62, 0, 0, 202.2, 36.1, [83.8, 82.8]);
    packet(701.95, 19.69, 408.53, 0, 1.32, 203, -0.5, [83.6, 82.9, 83.2]);
    packet(701.95, 19.76, 408.35, 0, 0.73, 200.5, 49.1, [84.0, 83.8]);
    packet(701.95, 19.76, 408.23, 0, 0.73, 202.1, 14.3, [83.5, 83.4, 83.4]);
    packet(701.95, 19.93, 408.12, 0, 0, 202.2, 62.2, [83.3, 83.4]);
    packet(701.95, 19.93, 408.07, 0, 0.73, 202.1, 27, [83.5, 82.1, 84.7]);
    packet(701.95, 19.93, 407.95, 0, 0.73, 202.8, 74.4, [83.4, 83.4]);
    packet(701.96, 20.09, 407.82, 0, 0.73, 202.2, 39, [83.4, 83.4]);
    packet(701.96, 20.09, 407.69, 0, 0.73, 202.1, 3.4, [83.1, 82.6, 84.5]);
    packet(701.96, 20.09, 407.52, 0, 1.45, 202.1, 51.8, [83.4, 81.7]);
    const pause = [
      84.3, 84.2, 83.4, 81.9, 83.9, 84.4, 83.4, 83.4, 83.4, 83.5, 83.3, 83.4, 83.5, 82.9, 83.9,
      83.3, 83.4,
    ];
    packet(701.96, 20.09, 407.34, 0, 0, 202.2, 15.6, pause);
    packet(701.95, 20.09, 407.54, -2.89, 1.45, 1050, 20, [81.8, 85.1, 83.3]);
    packet(701.95, 20.09, 407.71, -3.13, 0.73, 202.2, 69.7, [83.5, 83.3]);
    packet(701.95, 20.09, 407.84, -3.14, 0.73, 200.1, 35.6, [82.7, 84.2]);
    packet(701.95, 19.93, 407.97, -3.14, 0.73, 201.4, 1.3, [82.9, 83.8, 81.5]);
    packet(701.95, 19.93, 408.1, -3.14, 0.73, 203.1, 48.9, [85.4, 83.4]);
    checking = true;
    packet(701.95, 19.76, 408.22, -3.14, 0.73, 201.9, 12.1, [81.7, 83.9, 82.9]);
    packet(701.95, 19.76, 408.34, -3.14, 0.73, 201.3, 62.5, [84.9]);
    expect(overlaps).toEqual([0, 0, 0, 0]);
  } finally {
    rig.dispose();
  }
});

function w16Intersections(
  model: T.Object3D,
  part: "Boot_R" | "Shin_L" | "Shin_R",
  obstacles: T.Box3[],
) {
  const hits = obstacles.map(() => 0);
  let faces = 0;
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof T.SkinnedMesh)) return;
    const bone = mesh.skeleton.bones.findIndex((b) => b.name === part);
    if (bone < 0) return;
    const {
      index,
      attributes: { skinIndex, skinWeight },
    } = mesh.geometry;
    function belongs(i: number) {
      for (let k = 0; k < 4; k++)
        if (skinIndex!.getComponent(i, k) === bone && skinWeight!.getComponent(i, k) >= 0.8)
          return true;
      return false;
    }
    const point = (i: number) =>
      mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(mesh.matrixWorld);
    for (let i = 0; i < (index?.count ?? skinIndex!.count); i += 3) {
      const a = index?.getX(i) ?? i,
        b = index?.getX(i + 1) ?? i + 1,
        c = index?.getX(i + 2) ?? i + 2;
      if (!belongs(a) && !belongs(b) && !belongs(c)) continue;
      faces++;
      const tri = new T.Triangle(point(a), point(b), point(c));
      for (const [k, box] of obstacles.entries()) if (box.intersectsTriangle(tri)) hits[k]!++;
    }
  });
  expect(faces).toBeGreaterThan(0);
  return hits;
}

// W16 packets carry a destination and an interpolation span. A stop can reach
// the observer before the carrier or either boot has finished the last step.
async function w16Arrival(
  part: "Boot_R" | "Shin_L",
  obstacles: T.Box3[],
  packets: [
    x: number,
    y: number,
    z: number,
    speed: number,
    span: number,
    age: number,
    ...ms: number[],
  ][],
  returning = false,
) {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  const idle: Peer = {
    ...peer,
    avatar: "changfeng",
    character: "changfeng",
    x: 701.95,
    y: 19.55,
    z: 410.44,
    yaw: 0,
    speed: 0,
  };
  try {
    // The last part of the incoming turn decides which foot leads after rest.
    if (returning) {
      rig.root.position.set(701.95, 19.5757219, 410.4298933);
      rig.root.rotation.y = 0.2266781;
      rig.animate(idle, 0.0833);
    }
    rig.root.position.set(idle.x, idle.y + 0.025, idle.z);
    rig.root.rotation.y = 0;
    const pause = [83.3, 83.4, 83.3, 83.3, 83.4, 83.3, 83.3, 83.4, 83.3, 83.4, 83.3, 83.2];
    for (const ms of returning ? pause : [83.4]) rig.animate(idle, ms / 1000);
    const contacts: number[][] = [];
    const support: number[] = [];
    for (const [x, y, z, speed, span, age, ...times] of packets) {
      const from = rig.root.position.clone(),
        to = new T.Vector3(x, y + 0.025, z);
      let elapsed = age;
      for (const [j, ms] of times.entries()) {
        if (j) elapsed += ms;
        rig.root.position.lerpVectors(from, to, T.MathUtils.clamp(elapsed / span, 0, 1));
        rig.animate({ ...idle, x, y, z, speed }, ms / 1000);
        if (z > 407.4) continue;
        const gaps = bootGaps(rig, game, (p) =>
          p.z >= 406.965 && p.z <= 407.535 ? 20.0930011 : undefined,
        );
        support.push(Math.min(...gaps));
        const hits = w16Intersections(rig.model, part, obstacles);
        if (hits.some(Boolean)) contacts.push(hits);
      }
    }
    expect(support.length).toBeGreaterThan(0);
    expect(contacts).toEqual([]);
    expect(Math.min(...support)).toBeGreaterThan(-0.006);
    expect(Math.max(...support)).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
}

test("a W16 visitor clears the door sill after the stop packet", async () => {
  // Sill 1412 extends beyond the walk surface. The sole centre can be indoors
  // while the back of the right boot still overlaps the stone.
  const sill = new T.Box3(
    new T.Vector3(701.085017, 19.9030011, 406.965),
    new T.Vector3(704.075017, 20.0930011, 407.535),
  );
  await w16Arrival(
    "Boot_R",
    [sill],
    [
      [701.95, 19.56, 410.35, 1.28, 1050, 69.3, 83.4, 83.3],
      [701.95, 19.57, 410.08, 1.28, 202.3, 33.6, 83.3, 83.3],
      [701.95, 19.59, 409.82, 1.28, 201.9, -1.7, 83.3, 83.4, 83.3],
      [701.95, 19.61, 409.57, 1.28, 200.5, 47.9, 83.4, 83.3],
      [701.95, 19.63, 409.31, 1.28, 201.6, 12.9, 83.3, 83.3, 83.3],
      [701.95, 19.65, 409.03, 1.29, 201.7, 61.2, 83.4, 83.3],
      [701.95, 19.67, 408.78, 1.31, 200.7, 27.1, 83.3, 83.4, 83.3],
      [701.96, 19.68, 408.6, 0, 203.2, 73.9, 83.3, 83.4],
      [701.96, 19.69, 408.49, 1.32, 199, 41.6, 83.3, 83.3],
      [701.96, 19.76, 408.33, 0.73, 201.7, 6.5, 83.3, 83.4, 83.3],
      [701.96, 19.76, 408.2, 0.73, 202.1, 54.5, 83.4, 83.2],
      [701.96, 19.93, 408.12, 0, 201.6, 19.5, 83.4, 83.4, 83.3],
      [701.96, 19.93, 408.07, 0.73, 202.1, 67.4, 83.3, 83.3],
      [701.96, 19.93, 407.94, 0.73, 202, 32.1, 83.4, 83.2],
      [701.96, 20.09, 407.82, 0.73, 200.4, -1.7, 83.4, 83.3, 83.4, 83.3, 83.4],
      [701.96, 20.09, 407.68, 0.73, 405.4, 9.6, 83.3, 83.3, 83.4],
      [701.96, 20.09, 407.52, 1.45, 202, 57.5, 83.2, 83.4],
      [701.96, 20.09, 407.35, 0, 200.3, 24, 83.4, 83.2, 83.3, 83.4, 83.3, 83.4, 83.3],
    ],
  );
});

test("a W16 visitor clears the top tread and strip before the stop packet", async () => {
  // The last moving packet still drives the pose when the stop is already visible.
  const stone = new T.Box3(
    new T.Vector3(701.085017, 19.239062, 407.5894923),
    new T.Vector3(704.075017, 20.0929998, 407.8738256),
  );
  const strip = new T.Box3(
    new T.Vector3(701.105017, 20.0575002, 407.8233418),
    new T.Vector3(704.055017, 20.0945002, 407.8773418),
  );
  await w16Arrival(
    "Shin_L",
    [stone, strip],
    [
      [701.95, 19.55, 410.39, 1.28, 1050, 37.3, 83.4, 83.4],
      [701.95, 19.57, 410.14, 1.28, 201.2, 2.8, 83.3, 83.3, 83.3],
      [701.95, 19.59, 409.86, 1.28, 202.2, 50.6, 83.4, 83.3],
      [701.95, 19.61, 409.59, 1.28, 201.3, 15.9, 83.3, 83.3, 83.4],
      [701.95, 19.63, 409.33, 1.28, 202.1, 63.8, 83.3, 83.3],
      [701.95, 19.66, 408.99, 1.29, 201.8, 28.7, 83.4, 83.3, 83.3],
      [701.95, 19.68, 408.73, 1.31, 202.8, 75.9, 83.4, 83.3],
      [701.95, 19.68, 408.62, 0, 200.3, 42.2, 83.3, 83.3],
      [701.96, 19.76, 408.42, 1.33, 202.2, 6.7, 83.4, 83.3, 83.3],
      [701.96, 19.76, 408.3, 0.73, 202, 54.6, 83.3, 83.4],
      [701.96, 19.76, 408.16, 0.73, 201.3, 20, 83.3, 83.4, 83.3, 83.3, 83.3],
      [701.96, 19.93, 408.13, 0, 404.1, 32.6, 83.4, 83.3, 83.4],
      [701.96, 19.93, 408.01, 0.73, 207.2, 75.3, 83.2, 83.4],
      [701.96, 19.93, 407.88, 0.73, 197.1, 44.9, 83.3, 83.3],
      [701.96, 20.09, 407.75, 0.73, 200.6, 11, 83.4, 100, 66.7],
      [701.96, 20.09, 407.63, 0.73, 202.3, 75.3, 99.9, 66.7],
      [701.96, 20.09, 407.4, 1.45, 201.9, 40.1, 100, 66.7, 83.3],
      [701.96, 20.09, 407.35, 0, 202, 71.4, 83.3, 83.3, 83.4],
    ],
    true,
  );
});

test("a library visitor limits the swinging boot when nearby updates resume on the apron", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  const surface = libraryBootSurface();
  const jumps: number[][] = [];
  try {
    // Keep the last moving tick before the stop. Starting at rest changes the lead boot.
    rig.root.position.set(-785.14762279, 15.595, -465.445049116);
    rig.root.rotation.y = 1.2;
    let seq = 431;
    let last = rig.soles();
    // Packet position, yaw, speed, interpolation span, initial age and tick lengths in ms.
    for (const [x, y, z, yaw, speed, span, age, ...times] of [
      [
        -785.36, 15.57, -465.53, -1.2, 0, 201.8, 193.5, 17.3, 15.8, 16.8, 17.4, 16.7, 16.7, 32.3,
        17.7, 16.7, 16.7, 31.5, 17.8, 84.1, 83.4, 83.5, 83.3, 83.5, 83.4, 83.4, 83.4, 82.2, 84.6,
        83.3, 83.4,
      ],
      [-785.22, 15.57, -465.47, 1.38, 1.96, 1050, 76, 83.5, 82.6],
      [-784.86, 15.57, -465.33, 1.92, 2, 195.4, 45.7, 82.5, 85.1],
      [-784.48, 15.57, -465.18, 1.94, 2, 200.5, 13.6, 83.3, 83.5, 83.3],
      [-784.11, 15.57, -465.04, 1.94, 1.94, 202.1, 61.8, 83.5, 83.4],
      [-783.76, 15.57, -464.9, 1.94, 1.89, 200.5, 27.2, 82.5, 83.7, 83.6],
      [-783.39, 15.57, -464.76, 1.94, 1.83, 203, 75.1, 83.6, 82.8],
      [-783.06, 15.62, -464.63, 1.94, 1.78, 200.2, 40.2, 82.5, 84],
      [-782.73, 15.46, -464.5, 1.94, 1.73, 201.1, 6.7, 83.6, 84, 82.3],
      [-782.41, 15.46, -464.37, 1.94, 1.72, 202.2, 55.6, 84.8, 82.6],
      [-782.1, 15.3, -464.25, 1.94, 1.71, 202.4, 18.5, 82.7, 84.9, 81.7],
      [-781.76, 15.15, -464.12, 1.94, 1.71, 200.6, 69.7, 85.2, 83.3],
      [-781.44, 15.15, -464, 1.94, 1.7, 202.8, 33.6, 83.4, 82.6, 84.3],
      [-781.13, 14.99, -463.87, 1.94, 1.69, 207.8, 76.1, 83.4, 82.7],
      [-780.82, 14.83, -463.75, 1.94, 1.7, 195.3, 47.2, 83.7, 82.2],
      [-780.51, 14.83, -463.63, 1.94, 1.7, 200.5, 13, 84.1, 84.3, 83.3],
      [-780.19, 14.67, -463.51, 1.94, 1.71, 201.8, 62.3, 83.5, 83.4],
      [-779.88, 14.51, -463.38, 1.94, 1.71, 204.1, 23.3, 81.7, 85, 83.4],
      [-779.57, 14.51, -463.26, 1.94, 0.76, 202.1, 73, 83.4, 83.5],
      [-779.39, 14.36, -463.19, 1.94, 1.71, 201.1, 38.8, 83.4, 83.3],
      [-779.05, 14.36, -463.06, 1.94, 1.71, 202.1, 2, 82, 83.4, 84.8],
      [-778.73, 14.2, -462.93, 1.94, 1.73, 200.5, 53.2, 83.5, 83.4],
      [-778.41, 14.04, -462.81, 1.94, 1.73, 203.7, 14.9, 82, 84.7, 83.4],
      [-778.1, 14.04, -462.69, 1.94, 1.72, 200.9, 65.6, 83.5, 83.4],
      [-777.78, 13.88, -462.56, 1.94, 1.72, 201.2, 29.2, 81.4, 85.4, 83.4],
      [-777.46, 13.72, -462.44, 1.94, 1.71, 207.7, 73.7, 83.4, 83.4],
      [-777.17, 13.72, -462.33, 1.94, 1.71, 193.6, 46.4, 82.9, 83.9],
      [-776.83, 13.57, -462.19, 1.94, 1.7, 203.1, 10.6, 83.4, 83.1, 81.7],
      [-776.49, 13.24, -462.06, 1.94, 1.7, 201.7, 59.1, 85.4, 83.4],
      [-776.18, 12.92, -461.94, 1.94, 1.7, 202.3, 23.6, 83.4, 83.4, 82.6],
      [-775.87, 12.76, -461.82, 1.94, 1.7, 202.1, 70.7, 83.2, 83.6],
      [-775.56, 12.6, -461.7, 1.94, 1.7, 202.2, 35.1, 83, 82.7],
      [-775.25, 12.27, -461.57, 1.94, 1.69, 203.4, -1.9, 83.7, 85, 83.4],
      [-774.94, 12.11, -461.45, 1.94, 1.69, 202, 46.7, 82.2, 83.8],
      [-774.63, 11.79, -461.33, 1.94, 1.68, 202.3, 12.5, 84.3, 83.4, 81.9],
      [-774.32, 11.69, -461.21, 1.94, 1.68, 202.1, 60.5, 84.8, 83.4],
      [-773.98, 11.62, -461.08, 1.94, 1.68, 201.8, 25.6, 83.5, 83.3, 82.3],
      [-773.68, 11.56, -460.96, 1.94, 1.67, 203.6, 71, 83.4, 82.8],

      // Follow the handoff from the left boot until the right heel settles.
      [-773.4, 11.51, -460.85, 1.94, 1.67, 201.3, 37.6, 85.1, 83.4],
      [
        -773.09, 11.45, -460.73, 1.94, 1.67, 201.5, 2.3, 82.8, 50.7, 16.7, 16.7, 16.4, 16.9, 16.1,
        16.6, 33.1,
      ],
      [-772.81, 11.39, -460.62, 1.94, 0.14, 202.2, 0.9, 17.6, 16, 17.4, 16.7, 16.6, 16.7, 16.7],
    ] as const) {
      const start = rig.root.position.clone(),
        end = new T.Vector3(x, y + 0.025, z);
      const heading = -rig.root.rotation.y;
      const delta = yaw - heading;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      let elapsed: number = age;
      for (const [i, ms] of times.entries()) {
        if (i) elapsed += ms;
        const t = T.MathUtils.clamp(elapsed / span, 0, 1);
        rig.root.position.lerpVectors(start, end, t);
        rig.root.rotation.y = -(heading + turn * t);
        const dt = ms / 1000;
        rig.animate(
          { ...peer, avatar: "changfeng", character: "changfeng", x, y, z, yaw, speed },
          dt,
        );
        const next = rig.soles();
        if (seq >= 544) {
          const low = Math.min(...bootGaps(rig, game, surface));
          expect(low).toBeGreaterThan(-0.006);
          expect(low).toBeLessThan(0.025);
          const travel = next.map((p, k) => p.distanceTo(last[k]!));
          if (Math.max(...travel) >= 0.105 * Math.max(1, 60 * dt)) jumps.push([seq, ms, ...travel]);
        }
        seq++;
        last = next;
      }
    }
    expect(seq).toBe(562);
    expect(bootGaps(rig, game, surface)[1]!).toBeLessThan(0.025);
    expect(jumps).toEqual([]);
  } finally {
    rig.dispose();
  }
});

// At zero age the new packet holds the previous position for one update.
// Keep the next arrival time identical in both replays.
for (const [age, first, second] of [
  [0.8, 83.3, 83.0],
  [0, 82.5, 83.8],
] as const) {
  test(`a W16 visitor keeps support through the last downhill packets at ${age} ms`, async () => {
    const game = new Game();
    haiyunNeighbors(new Campus(new T.Scene(), game, false));
    const rig = await visitor(game, "changfeng");
    const walker: Peer = { ...peer, avatar: "changfeng", character: "changfeng" };
    const gaps: number[] = [];
    try {
      // Use the packet received by the rig. Span, initial age and update intervals are in ms.
      function packet(
        x: number,
        y: number,
        z: number,
        yaw: number,
        speed: number,
        span: number,
        age: number,
        ...times: number[]
      ) {
        const from = rig.root.position.clone(),
          to = new T.Vector3(x, y + 0.025, z);
        const rotation = rig.root.rotation.y;
        for (const [i, ms] of times.entries()) {
          if (i) age += ms;
          const t = T.MathUtils.clamp(age / span, 0, 1);
          rig.root.position.lerpVectors(from, to, t);
          rig.root.rotation.y = T.MathUtils.lerp(rotation, -yaw, t);
          rig.animate({ ...walker, x, y, z, yaw, speed }, ms / 1000);
          // The last two moving packets and the stop span B97–104 on the slope.
          if (z >= 410.08) gaps.push(Math.min(...bootGaps(rig, game)));
        }
      }
      // Last approach update before the stop. The pause sets up the downhill pivot.
      rig.root.position.set(701.96, 20.1123814951, 407.6042055295);
      rig.root.rotation.y = 0;
      rig.animate({ ...walker, x: 701.96, y: 20.09, z: 407.57, yaw: 0, speed: 1.18 }, 0.0821);
      const pause = [
        84.7, 81.8, 84.4, 84.0, 83.3, 82.8, 84.1, 83.0, 83.7, 81.5, 83.8, 85.0, 83.4, 83.2, 83.4,
        83.6, 82.3,
      ];
      packet(701.96, 20.09, 407.35, 0, 0, 202, 49.8, ...pause);
      packet(701.94, 20.09, 407.56, -2.9, 1.45, 1050, 52.4, 83.2, 82.9);
      packet(701.94, 20.09, 407.72, -3.13, 0.73, 200.8, 18.7, 84.2, 82.8, 83.4);
      packet(701.94, 20.09, 407.84, -3.14, 0.73, 202, 67.9, 85.0, 83.4);
      packet(701.94, 19.93, 407.97, -3.14, 0.73, 201.7, 32.6, 83.0, 83.5, 83.7);
      packet(701.94, 19.93, 408.1, -3.14, 0.73, 207.9, 75.4, 83.5, 83.0);
      packet(701.94, 19.76, 408.23, -3.14, 0.73, 196.1, 44.3, 82.0, 85.1);
      packet(701.94, 19.76, 408.36, -3.14, 0.73, 202.1, 10.1, 82.8, 82.5, 84.7);
      packet(701.94, 19.69, 408.52, -3.14, 1.55, 200.7, 59.7, 83.1, 82.7);
      packet(701.94, 19.67, 408.83, -3.14, 1.55, 202.1, 24.2, 83.9, 84.2, 82.7);
      packet(701.94, 19.64, 409.14, -3.14, 1.53, 203, 70.7, 82.6, 83.5);
      packet(701.94, 19.62, 409.47, -3.14, 1.52, 202.2, 35.4, 83.4, 84.0);
      packet(701.93, 19.59, 409.77, -3.14, 1.52, 201.9, age, first, second, 84.2);
      packet(701.93, 19.57, 410.08, -3.14, 1.52, 202.3, 45.4, 79.7, 87.5);
      packet(701.93, 19.55, 410.38, -3.14, 1.53, 202.1, 14.3, 83.5, 83.2, 83.4);
      packet(701.93, 19.55, 410.43, -3.14, 0, 202.8, 61.6, 83.5, 81.8, 85.1);
      expect(gaps).toHaveLength(8);
      expect(gaps.filter((gap) => !(gap > -0.006 && gap < 0.025))).toEqual([]);
    } finally {
      rig.dispose();
    }
  });
}

test("a W16 visitor clears the middle strip and stone with the right shin on approach", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  const walker: Peer = { ...peer, avatar: "changfeng", character: "changfeng", x: 701.95, yaw: 0 };
  try {
    // The incoming turn and stop set the leading foot before the uphill packets.
    rig.root.position.set(walker.x, 19.585, 410.3);
    rig.root.rotation.y = 3.14;
    rig.animate({ ...walker, y: 19.56, z: 410.3, yaw: -3.14, speed: 0 }, 0.0166);
    // Applied y, z, speed, span, initial age and animation intervals in ms.
    for (const [y, z, speed, span, age, ...times] of [
      [
        19.6, 409.71, 0, 1050, 8.4, 16.7, 16.7, 16.7, 16.6, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6,
        16.7, 16.6, 16.7, 16.7, 16.7, 16.6, 16.7, 16.7, 16.6, 16.7, 16.6, 16.7, 16.7, 16.7, 16.6,
        16.7, 16.6, 83.4, 83.4, 83.3, 83.3, 83.3, 83.3, 83.3, 83.4, 83.3, 83.3, 83.4, 83.3, 83.4,
        83.3, 83.3, 83.3, 83.3, 83.4,
      ],
      [19.61, 409.64, 1.28, 1050, 10.8, 83.3, 83.4, 83.3],
      [19.63, 409.39, 1.27, 201.8, 59, 83.3, 83.3],
      [19.65, 409.11, 1.29, 202, 23.7, 83.4, 83.3, 83.3],
      [19.67, 408.85, 1.3, 202.8, 70.9, 83.4, 83.3],
      [19.69, 408.6, 0.35, 201.4, 36.1, 83.3, 83.3],
      [19.69, 408.57, 0.97, 200.4, 2.4, 83.4, 83.3, 83.3],
      [19.76, 408.36, 0.73, 204.6, 47.8, 83.4, 83.3],
    ] as const) {
      const from = rig.root.position.clone(),
        to = new T.Vector3(walker.x, y + 0.025, z);
      const heading = rig.root.rotation.y;
      let elapsed: number = age;
      for (const [j, ms] of times.entries()) {
        if (j) elapsed += ms;
        const t = T.MathUtils.clamp(elapsed / span, 0, 1);
        rig.root.position.lerpVectors(from, to, t);
        rig.root.rotation.y = T.MathUtils.lerp(heading, 0, t);
        rig.animate({ ...walker, y, z, speed }, ms / 1000);
      }
    }
    // B24. The shin can clip the strip and stone while a boot still supports the visitor.
    const strip = new T.Box3(
      new T.Vector3(701.105017066, 19.892854065, 408.106666991),
      new T.Vector3(704.055017114, 19.929854065, 408.160666993),
    );
    const stone = new T.Box3(
      new T.Vector3(701.085017085, 19.239061862, 407.872847989),
      new T.Vector3(704.075017095, 19.928353757, 408.157181308),
    );
    rig.root.updateMatrixWorld(true);
    expect(w16Intersections(rig.model, "Shin_R", [strip, stone])).toEqual([0, 0]);
  } finally {
    rig.dispose();
  }
});

test("a W16 visitor does not skip a tread on the second uphill restart", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  // W-restart, seq 1209. The approach before the turn sets the leading foot.
  const walker: Peer = {
    ...peer,
    avatar: "changfeng",
    character: "changfeng",
    x: 701.95,
    y: 19.61,
    z: 409.62,
    yaw: -3.14,
    speed: 1.52,
  };
  try {
    rig.root.position.set(701.9500000000112, 19.638401064138336, 409.57320100585275);
    rig.root.rotation.y = 3.1399999938341;
    rig.animate(walker, 0.0828);
    let seq = 1209;
    // Applied x, y, z, yaw, speed, span, initial age and update intervals in ms.
    for (const [x, y, z, yaw, speed, span, age, ...times] of [
      [701.95, 19.58, 409.92, -3.14, 1.52, 201.2, 64.1, 83.9, 83.4],
      [701.95, 19.56, 410.23, -3.14, 1.53, 204.3, 25.6, 82.4, 83.8, 83.7],
      [
        701.95, 19.56, 410.33, -3.14, 0, 202.6, 72.5, 82, 85, 83.6, 83.3, 83.4, 82, 84.9, 81.9,
        84.9, 83.3, 83.5, 82.8, 83.9, 83.5, 83.4, 83, 83.8, 83.4, 80.6, 17.2, 18.3, 16, 18, 15.7,
        17.6, 15.3, 17.5, 17.3, 14.9, 18.1, 16, 17.7, 14.8,
      ],
      [
        701.95, 19.55, 410.44, 0, 0, 1050, 5.9, 17.3, 17.2, 16.4, 16.8, 16.4, 17.1, 15.8, 17.4,
        15.8, 18.3, 14.9, 18.4, 17, 14.7, 17.7, 17.6, 16.6, 15.3, 16.2, 18.7, 15.2, 18.1, 15.9,
        16.9, 15.7, 17.4, 84.2, 83.4, 83.4, 81.8, 85, 83.4, 83.5, 83.3, 82.5, 82.9, 84.3, 82.3, 85,
        83.5, 81.8, 84.5, 83.8, 83.4, 83.4, 83.4, 83.5,
      ],
      [701.95, 19.56, 410.27, 0, 1.28, 1050, 37.8, 82.3, 84.1],
      [701.95, 19.58, 410.01, 0, 1.28, 201.3, 4.4, 83.8, 83.1, 83.7],
      [701.95, 19.6, 409.75, 0, 1.28, 201.7, 51.8, 82.3, 84.4],
      [701.95, 19.62, 409.5, 0, 1.28, 201.7, 17.4, 82.9, 84, 82.5],
      [701.95, 19.64, 409.25, 0, 1.28, 202.2, 64.2, 82.5, 83.3],
      [701.95, 19.66, 408.99, 0, 1.29, 202.7, 28.3, 83.5, 84, 84.6],
      [701.95, 19.68, 408.73, 0, 1.31, 204, 75.8, 82.9, 83.8],
      [701.96, 19.69, 408.51, 0, 0, 199, 42.8, 82.2, 84],
      [701.96, 19.76, 408.41, 0, 0.82, 202.3, 7.6, 83.1, 83.1, 83.1],
      [701.96, 19.76, 408.28, 0, 0.73, 202.3, 55.3, 83.8, 83.1],
      [701.96, 19.76, 408.16, 0, 0.73, 202.2, 19.7, 83.5, 84.8, 81.8],
      [701.96, 19.93, 408.06, 0, 0, 200.8, 73.1, 87.6, 80.2],
      [701.96, 19.93, 408.05, 0, 0.51, 202.5, 34.8, 84, 83.3],
      [701.96, 19.93, 407.93, 0, 0.73, 201.2, -1.5, 81.6, 84.6, 82.4],
    ] as const) {
      const from = rig.root.position.clone(),
        to = new T.Vector3(x, y + 0.025, z);
      const heading = rig.root.rotation.y;
      let elapsed: number = age;
      for (const [j, ms] of times.entries()) {
        if (j) elapsed += ms;
        // B41 has age -1.5 ms. Clamp the fraction only, so B42 starts at 83.1 ms.
        const t = T.MathUtils.clamp(elapsed / span, 0, 1);
        const before = rig.soles();
        rig.root.position.lerpVectors(from, to, t);
        rig.root.rotation.y = T.MathUtils.lerp(heading, -yaw, t);
        const dt = ms / 1000;
        rig.animate({ ...walker, x, y, z, yaw, speed }, dt);
        if (++seq < 1326) continue;
        for (const [side, sole] of rig.soles().entries())
          expect(sole.distanceTo(before[side]!) * 1000).toBeLessThan(105 * Math.max(1, 60 * dt));
      }
    }
    expect(seq).toBe(1328);
  } finally {
    rig.dispose();
  }
});

test("a visitor keeps support and limits shoe travel in the library walk-run transition", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  const surface = libraryBootSurface();
  const failures: number[][] = [];
  try {
    // W-library, the last carrier position before the stop packet at seq 310.
    rig.root.position.set(-785.321457209541, 15.595000034578417, -465.50953684764556);
    rig.root.rotation.y = 1.2;
    let seq = 310;
    // Applied x, z, yaw, speed, span, initial age and tick lengths in ms. All y are 15.57.
    // B281 still uses the third moving packet. The display already shows the next one.
    for (const [x, z, yaw, speed, span, age, ...times] of [
      [
        -785.42, -465.55, -1.2, 0, 201.5, 2.2, 17.6, 15.4, 17, 17.6, 16.4, 16.9, 16.4, 16, 17.7,
        16.7, 16, 17.3, 15.8, 17.6, 14.9, 18.5, 16, 17.3, 16.7, 15.6, 17.8, 81.5, 85.3, 83.4, 83.4,
        83.4, 83.4, 83.4, 83.4, 83.4, 82.9, 82.4, 83.9,
      ],
      [-785.13, -465.44, 1.8, 1.97, 1050, 6.8, 82.8, 85, 83.4],
      [-784.76, -465.29, 1.94, 2, 202.5, 55.1, 82.4, 83.4],
      [-784.38, -465.14, 1.94, 1.98, 202.2, 20.7, 84.4, 83.5, 81.4],
      [-784.02, -465, 1.94, 1.93, 200.6, 68.9, 83.9, 84.8],
      [-783.64, -464.85, 1.94, 1.87, 200.5, 36.6, 83.4, 83.4],
      [-783.3, -464.72, 1.94, 1.82, 201.8, 1.6, 83.4],
    ] as const) {
      const start = rig.root.position.clone(),
        end = new T.Vector3(x, 15.57 + 0.025, z);
      const heading = rig.root.rotation.y;
      let elapsed: number = age;
      for (const [j, ms] of times.entries()) {
        if (j) elapsed += ms;
        const t = T.MathUtils.clamp(elapsed / span, 0, 1);
        const before = rig.soles();
        rig.root.position.lerpVectors(start, end, t);
        rig.root.rotation.y = T.MathUtils.lerp(heading, -yaw, t);
        const dt = ms / 1000;
        rig.animate(
          { ...peer, avatar: "changfeng", character: "changfeng", x, y: 15.57, z, yaw, speed },
          dt,
        );
        if (seq >= 346) {
          const low = 1000 * Math.min(...bootGaps(rig, game, surface));
          const travel = rig.soles().map((p, k) => 1000 * p.distanceTo(before[k]!));
          const limit = 105 * Math.max(1, 60 * dt);
          if (!(low > -6 && low < 25 && Math.max(...travel) < limit))
            failures.push([seq, low, ...travel, limit]);
        }
        seq++;
      }
    }
    expect(seq).toBe(356);
    expect(failures).toEqual([]);
  } finally {
    rig.dispose();
  }
});

test("a W16 visitor keeps the left shin clear after the third release on the upper step", async () => {
  // The stop packet still moves the carrier across the upper strip at B51 and B52.
  const strip = new T.Box3(
    new T.Vector3(701.105017066, 20.057500213, 407.823341796),
    new T.Vector3(704.055017114, 20.094500214, 407.877341798),
  );
  const stone = new T.Box3(
    new T.Vector3(701.085017085, 19.239061952, 407.589492276),
    new T.Vector3(704.075017095, 20.092999816, 407.873825595),
  );
  // Applied packets and animation intervals in ms. B48 still uses the previous packet.
  await w16Arrival(
    "Shin_L",
    [strip, stone],
    [
      [701.95, 19.55, 410.44, 0, 1050, 1989.2, 79.2, 86.2, 84.9],
      [701.95, 19.56, 410.33, 1.28, 1050, 23.7, 83.4, 83.3, 82.8],
      [701.95, 19.57, 410.07, 1.28, 200.2, 73.6, 84, 83.5],
      [701.95, 19.59, 409.82, 1.28, 202, 38.5, 83.4, 83.4],
      [701.95, 19.61, 409.56, 1.28, 201, 4.3, 83.4, 81.9, 84.9],
      [701.95, 19.63, 409.31, 1.28, 202, 52.5, 83.4, 83.3],
      [701.95, 19.65, 409.06, 1.29, 201.4, 17.9, 83.5, 82.1, 84.7],
      [701.95, 19.67, 408.79, 1.3, 201.7, 66.4, 83.4, 83.4],
      [701.96, 19.69, 408.53, 0.35, 200.1, 31.2, 81.5, 84.7, 82.2],
      [701.96, 19.7, 408.45, 1.33, 206.2, 77.1, 85.2, 83.4],
      [701.96, 19.76, 408.31, 0.73, 196.4, 46, 81.9, 83.3],
      [701.96, 19.76, 408.18, 0.73, 202.2, 11.5, 84.4, 83.2, 82.3],
      [701.96, 19.93, 408.07, 0, 202.7, 59.6, 85.3, 82.5],
      [701.96, 19.93, 408.02, 0.73, 201.9, 24.5, 84.3, 83.4, 83.4],
      [701.96, 19.93, 407.9, 0.73, 202.2, 71.7, 82.6, 82.9],
      [701.96, 20.09, 407.77, 0.73, 202.2, 37.2, 84.8, 81.7],
      [701.96, 20.09, 407.66, 0.73, 202, 1.9, 85, 83.4, 91.8],
      [701.96, 20.09, 407.42, 1.45, 202.1, 50, 75, 83],
      [701.96, 20.09, 407.35, 0, 201, 15.9, 83.9, 81.8, 85, 82.3],
    ],
  );
});

test.each([0, 0.2, -0.6, 0.5, -1, 1])(
  "a library visitor transfers weight on stopping with a %p ms shift at B92",
  async (shift) => {
    const game = new Game();
    const rig = await visitor(game, "changfeng");
    const surface = libraryBootSurface();
    const yaw = -1.2;
    const across = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const joints = ["Boot_L", "Shin_L", "Boot_R", "Shin_R"].map(rig.bone);
    const height = () => joints.map((b) => b.getWorldPosition(new T.Vector3()).y);
    const jumps: number[][] = [];
    try {
      rig.root.position.set(-772.57, 11.375, -460.53);
      rig.root.rotation.y = -yaw;
      let seq = 162;
      // Applied x, y, z, speed, span, first age and update intervals in ms.
      // B92 still uses 1.37 despite displaying the stop packet. B93 applies it 2.8 ms in.
      for (const [x, y, z, speed, span, age, ...times] of [
        [-772.61, 11.35, -460.54, 1.28, 1050, 19.1, 31.9, 83.8, 84.5],
        [-772.83, 11.4, -460.63, 1.3, 202.1, 68.7, 83.4, 82.8],
        [-773.09, 11.45, -460.73, 1.31, 202.1, 33.4, 84, 83.4],
        [-773.35, 11.5, -460.83, 1.31, 202.1, -3.3, 82, 84.8, 83.4],
        [-773.59, 11.54, -460.93, 1.31, 201, 47.3, 83.4, 83.5],
        [-773.83, 11.59, -461.02, 1.32, 202.2, 11.7, 83.1, 83.6, 83.4],
        [-774.07, 11.64, -461.11, 1.32, 202.2, 59.9, 83.4, 82.2],
        [-774.31, 11.69, -461.21, 1.32, 202.1, 23.4, 83.4, 84.6, 83.5],
        [-774.56, 11.79, -461.3, 1.33, 201.4, 73.4, 83.3, 83.4],
        [-774.8, 11.95, -461.4, 1.33, 201.4, 38.9, 83.5, 83.3],
        [-775.05, 12.11, -461.5, 1.33, 202, 3.6, 83.4, 83.5, 82.4],
        [-775.29, 12.27, -461.59, 1.34, 202.7, 49.5, 82.7, 83.4],
        [-775.54, 12.43, -461.69, 1.34, 200.9, 17.1, 85.1, 81.4, 85.4],
        [-775.78, 12.76, -461.78, 1.34, 202, 65.3, 83.4, 83.3],
        [-776.03, 12.92, -461.88, 1.35, 202, 30, 83.4, 83.5, 83.4],
        [-776.28, 13.08, -461.98, 1.34, 205.4, 74.9, 83.4, 83.3],
        [-776.53, 13.24, -462.07, 1.35, 196.9, 44.7, 83.4, 82.3],
        [-776.77, 13.4, -462.17, 1.35, 202.2, 7.5, 82.7, 83.6, 84],
        [-777.02, 13.57, -462.27, 1.35, 201.8, 57.8, 84.5, 83.4],
        [-777.27, 13.72, -462.37, 1.36, 201.5, 22.8, 83.1, 83.7, 81.7],
        [-777.52, 13.88, -462.46, 1.36, 202.1, 69.9, 83.8, 83.1],
        [
          -777.77, 13.88, -462.56, 1.37, 201.7, 38.6, 87.3, 31.1, 16.6, 16.7, 16.4, 17, 16.6, 16.7,
          16.8,
        ],
        [-777.9, 13.88, -462.61, 0, 200.3, 2.8, 16.6, 16.7, 16.7, 32.3],
      ] as const) {
        const start = rig.root.position.clone(),
          end = new T.Vector3(x, y + 0.025, z);
        let elapsed: number = age;
        for (const [i, interval] of times.entries()) {
          seq++;
          // Move only B92. B93 still starts its own packet at age 2.8 ms.
          const ms = interval + (seq === 222 ? shift : seq === 223 ? -shift : 0);
          if (i) elapsed += ms;
          const dt = ms / 1000;
          const before = rig.soles(),
            prev = height();
          rig.root.position.lerpVectors(start, end, T.MathUtils.clamp(elapsed / span, 0, 1));
          rig.animate(
            { ...peer, avatar: "changfeng", character: "changfeng", x, y, z, yaw, speed },
            dt,
          );
          if (seq < 219) continue;
          const soles = rig.soles();
          const low = Math.min(...bootGaps(rig, game, surface));
          expect(low).toBeGreaterThan(-0.006);
          expect(low).toBeLessThan(0.025);
          expect(soles[1]!.clone().sub(soles[0]!).dot(across)).toBeGreaterThan(0);
          const travel = soles.map((p, k) => 1000 * p.distanceTo(before[k]!));
          const dy = height().map((v, k) => 1000 * (v - prev[k]!));
          const a = dy[0]!,
            b = dy[2]!;
          const both = a * b > 0 ? Math.min(Math.abs(a), Math.abs(b)) : 0;
          const scale = Math.max(1, 60 * dt);
          if (!(Math.max(...travel, ...dy.map(Math.abs)) < 105 * scale && both < 79 * scale))
            jumps.push([seq, ...travel, ...dy, both]);
        }
      }
      expect(seq).toBe(226);
      expect(jumps).toEqual([]);
    } finally {
      rig.dispose();
    }
  },
);

test("a W16 visitor rocks over the loaded heel when turning onto the next tread", async () => {
  const game = new Game();
  haiyunNeighbors(new Campus(new T.Scene(), game, false));
  const rig = await visitor(game, "changfeng");
  const walker: Peer = { ...peer, avatar: "changfeng", character: "changfeng", x: 701.96 };
  try {
    // Stop at the sill long enough to settle the lead foot before turning downhill.
    rig.root.position.set(701.96, 20.112430882, 407.467459428);
    rig.root.rotation.y = 0;
    rig.animate({ ...walker, y: 20.09, z: 407.4, yaw: 0, speed: 1.45 }, 0.1);
    const gaps: number[] = [];
    // Applied y, z, yaw, speed, span, initial age and update intervals in ms.
    for (const [y, z, yaw, speed, span, age, ...times] of [
      [
        20.09, 407.35, 0, 0, 202.2, 14.6, 66.7, 83.3, 83.4, 83.3, 83.3, 83.3, 83.3, 83.4, 83.3,
        83.4, 83.3, 83.4, 83.3, 83.3, 83.4,
      ],
      [20.09, 407.59, 3, 1.45, 1050, 51.2, 83.3, 83.3],
      [20.09, 407.73, 3.14, 0.73, 202.1, 15.7, 83.3, 83.3],
      [20.09, 407.86, 3.14, 0.73, 202.1, -3, 100.1, 66.6, 83.3],
      [19.93, 407.99, 3.14, 0.73, 202.3, 27.9, 83.3, 83.4, 83.3],
    ] as const) {
      const from = rig.root.position.clone(),
        to = new T.Vector3(walker.x, y + 0.025, z);
      const heading = rig.root.rotation.y;
      let elapsed: number = age;
      for (const [i, ms] of times.entries()) {
        if (i) elapsed += ms;
        const t = T.MathUtils.clamp(elapsed / span, 0, 1);
        rig.root.position.lerpVectors(from, to, t);
        rig.root.rotation.y = T.MathUtils.lerp(heading, -yaw, t);
        rig.animate({ ...walker, y, z, yaw, speed }, ms / 1000);
        if (z === 407.99) gaps.push(Math.min(...bootGaps(rig, game)));
      }
    }
    expect(gaps).toHaveLength(3);
    expect(gaps.filter((gap) => !(gap > -0.006 && gap < 0.025))).toEqual([]);
  } finally {
    rig.dispose();
  }
});

test.each([
  [312, 0],
  [312, -0.6],
  [311, 1],
])(
  "a descending visitor keeps support and clears the twentieth library strip with B%i shifted by %p ms",
  async (frame, shift) => {
    const game = new Game();
    const rig = await visitor(game, "changfeng");
    try {
      // W-library, seq327–385. Keep the last motion before the pause to preserve the lead foot.
      rig.root.position.set(-785.3668425950367, 15.595000007993544, -465.52880850007386);
      rig.root.rotation.y = 1.2;
      let at = 254;
      // Applied x, y, z, yaw, speed, span, first age and update intervals in ms.
      // B305 still uses the previous packet. B313 uses the new one at age 49.7 ms.
      for (const [x, y, z, yaw, speed, span, age, ...times] of [
        [
          -785.38, 15.57, -465.54, -1.2, 0, 205.8, 195.3, 16.8, 16.6, 16.7, 16.6, 16.8, 16.6, 16.7,
          15.8, 17.6, 83.4, 81.5, 85.3, 81.8, 85, 83.3, 83.5, 83.4, 83.4, 83.4,
        ],
        [-785.38, 15.57, -465.53, -0.38, 0.52, 1050, 35.8, 83.2, 83.6],
        [-785.03, 15.57, -465.4, 1.87, 1.99, 200.8, 2, 83.4, 83.4, 81.7],
        [-784.66, 15.57, -465.25, 1.94, 2, 201.4, 50.7, 85, 83.5],
        [-784.29, 15.57, -465.11, 1.94, 1.97, 201.6, 15, 82.4, 84.4, 83.4],
        [-783.93, 15.57, -464.97, 1.94, 1.92, 201.1, 65.1, 83.4, 83.4],
        [-783.58, 15.57, -464.83, 1.94, 1.86, 207.1, 24.3, 82.9, 82.3, 83.3],
        [-783.24, 15.62, -464.7, 1.94, 1.81, 202, 73, 85.1, 83.4],
        [-782.91, 15.62, -464.57, 1.94, 1.76, 200.6, 38.4, 82.6, 84.2],
        [-782.59, 15.46, -464.44, 1.94, 1.73, 202.2, 3.9, 83.5, 83.3, 83.4],
        [-782.25, 15.3, -464.31, 1.94, 1.71, 202.1, 51.9, 83.4, 83.4],
        [-781.96, 15.3, -464.2, 1.94, 1.7, 204.1, 12.7, 81.5, 83.4, 85.3],
        [-781.62, 15.15, -464.06, 1.94, 1.71, 201.9, 61.2, 81.7, 84.9],
        [-781.28, 14.99, -463.93, 1.94, 1.69, 202.4, 27.3, 83.6, 83.5, 83.4],
        [-780.97, 14.99, -463.81, 1.94, 1.69, 201.9, 75.7, 83.4, 81.5],
        [-780.66, 14.83, -463.69, 1.94, 1.7, 202.2, 40.3, 85.3, 83.4],
        [-780.37, 14.83, -463.58, 1.94, 1.7, 205.2, 1.8, 83.3, 83.5, 83.3],
        [-780.03, 14.67, -463.44, 1.94, 1.71, 202.3, 49.7, 83.4],
      ] as const) {
        const start = rig.root.position.clone(),
          end = new T.Vector3(x, y + 0.025, z);
        const heading = rig.root.rotation.y;
        let elapsed: number = age;
        for (const [i, interval] of times.entries()) {
          // Shift one update and compensate on the next. B313 keeps its own packet age.
          at++;
          const ms = interval + (at === frame ? shift : at === frame + 1 ? -shift : 0);
          if (i) elapsed += ms;
          const t = T.MathUtils.clamp(elapsed / span, 0, 1);
          rig.root.position.lerpVectors(start, end, t);
          rig.root.rotation.y = T.MathUtils.lerp(heading, -yaw, t);
          rig.animate(
            { ...peer, avatar: "changfeng", character: "changfeng", x, y, z, yaw, speed },
            ms / 1000,
          );
        }
      }
      expect(at).toBe(313);
      // Match the recording probes. Higher heel armour can graze the lip without sole support.
      const { base, steps } = libraryProfile();
      let low = Infinity;
      const point = new T.Vector3();
      rig.root.updateMatrixWorld(true);
      rig.model.traverseVisible((mesh) => {
        if (!(mesh instanceof T.SkinnedMesh)) return;
        const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
        const boots = mesh.skeleton.bones.map((b) => b.name === "Boot_L" || b.name === "Boot_R");
        for (let j = 0; j < position!.count; j++) {
          point.fromBufferAttribute(position!, j).applyMatrix4(mesh.bindMatrix);
          if (point.y >= 0.06) continue;
          for (let k = 0; k < 4; k++) {
            if (skinWeight!.getComponent(j, k) < 0.8 || !boots[skinIndex!.getComponent(j, k)])
              continue;
            mesh.getVertexPosition(j, point).applyMatrix4(mesh.matrixWorld);
            const { v } = libraryLocal(point.x, point.z);
            const edge = steps.find((s) => Math.abs(s.front - v) <= 0.0265);
            const y = edge ? base + edge.top + 0.004 : groundLevel(point.x, point.z);
            low = Math.min(low, point.y - y);
          }
        }
      });
      expect(low).toBeGreaterThan(-0.006);
      expect(low).toBeLessThan(0.025);
      // A heel edge can cross the strip even when all its vertices clear it.
      const { front, halfWidth, top } = steps[19]!;
      const half = halfWidth - 0.24;
      const strip = new T.Box3(
        new T.Vector3(-half, base + top - 0.034, front - 0.0265),
        new T.Vector3(half, base + top + 0.004, front + 0.0265),
      );
      // Express the finished pose in the library frame for the box test.
      const p = rig.root.position,
        { u, v } = libraryLocal(p.x, p.z);
      p.set(u, p.y, v);
      rig.root.rotation.y -= library.yaw;
      rig.root.updateMatrixWorld(true);
      expect(w16Intersections(rig.model, "Boot_R", [strip])).toEqual([0]);
    } finally {
      rig.dispose();
    }
  },
);

test("a stopped uphill library visitor keeps the supporting sole from sliding back", async () => {
  const game = new Game(),
    rig = await visitor(game, "changfeng");
  try {
    const surface = libraryBootSurface(),
      yaw = -1.2;
    const across = new T.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
    const joints = ["Boot_L", "Shin_L", "Boot_R", "Shin_R"].map(rig.bone);
    const height = () => joints.map((b) => b.getWorldPosition(new T.Vector3()).y);
    const sole = rig.model.getObjectByName("Changfeng_plates");
    if (!(sole instanceof T.SkinnedMesh)) throw new Error("Missing Changfeng sole");
    const p = new T.Vector3();
    let held: { v: number; floor: number } | undefined;
    let tick = 88717.2,
      packet = 0,
      tracked = 0,
      back = 0;
    rig.root.position.set(-772.57, 11.375, -460.53);
    rig.root.rotation.y = -yaw;
    // C-library B40–134. Applied x,y,z,speed, packet arrival and update clocks (ms).
    // Keep arrival precision. B103 shows the stop but B104 first applies it.
    for (const [x, y, z, speed, arrival, ...times] of [
      [-772.57, 11.35, -460.53, 0, 86608.79999998212, 88733.8, 88817.2],
      [-772.63, 11.36, -460.55, 1.28, 88825.39999997616, 88900.4, 88983.7],
      [-772.89, 11.41, -460.65, 1.3, 89026.59999999404, 89067.1, 89150.5],
      [-773.13, 11.45, -460.75, 1.31, 89227.59999999404, 89233.8, 89317.1, 89400.4],
      [-773.37, 11.5, -460.84, 1.31, 89429.69999998808, 89483.8, 89567.1],
      [-773.61, 11.55, -460.93, 1.31, 89631.79999998212, 89650.4, 89733.8, 89817],
      [-773.85, 11.59, -461.03, 1.32, 89834.79999998212, 89900.4, 89983.8],
      [-774.09, 11.64, -461.12, 1.32, 90036.19999998808, 90067.1, 90150.4, 90233.7],
      [-774.33, 11.69, -461.22, 1.32, 90243.69999998808, 90317, 90400.4],
      [-774.6, 11.79, -461.32, 1.33, 90439.89999997616, 90483.7, 90567.1],
      [-774.84, 11.95, -461.41, 1.33, 90642.09999999404, 90650.4, 90733.7, 90817.1],
      [-775.08, 12.11, -461.51, 1.33, 90844.89999997616, 90900.4, 90983.7],
      [-775.33, 12.27, -461.61, 1.34, 91045.39999997616, 91067, 91150.3, 91233.7],
      [-775.58, 12.6, -461.7, 1.34, 91247.59999999404, 91317, 91400.3],
      [-775.82, 12.76, -461.8, 1.34, 91449.69999998808, 91483.7, 91567],
      [-776.07, 12.92, -461.9, 1.35, 91651.09999999404, 91650.4, 91733.6, 91817],
      [-776.32, 13.08, -461.99, 1.35, 91853.5, 91900.3, 91983.7],
      [-776.56, 13.24, -462.09, 1.35, 92053.89999997616, 92067, 92150.3, 92233.7],
      [-776.81, 13.4, -462.19, 1.35, 92255.39999997616, 92316.9, 92400.3],
      [-777.06, 13.72, -462.28, 1.35, 92457, 92483.6, 92566.9, 92650.3],
      [-777.31, 13.72, -462.38, 1.36, 92661.89999997616, 92733.7, 92817, 92833.6, 92850.3],
      [
        -777.58, 13.88, -462.49, 1.36, 92862.29999998212, 92866.9, 92883.6, 92900.3, 92916.9,
        92933.6, 92950.3, 92967, 92983.6, 93000.3, 93016.9, 93033.7, 93050.2,
      ],
      [
        -777.79, 13.88, -462.57, 0, 93064.29999998212, 93066.9, 93083.6, 93100.3, 93116.9, 93133.6,
        93150.3, 93167, 93183.6, 93200.3, 93216.9, 93233.6, 93250.2, 93267, 93283.6, 93300.3, 93317,
        93333.6, 93350.3, 93366.9, 93383.6, 93400.3, 93417, 93433.6, 93450.3, 93467, 93483.6,
        93500.2, 93583.6, 93667, 93750.3, 93833.6,
      ],
    ] as const) {
      const start = rig.root.position.clone(),
        end = new T.Vector3(x, y + 0.025, z);
      const span = Math.min(1050, arrival - packet);
      packet = arrival;
      for (const now of times) {
        const dt = (now - tick) / 1000,
          before = rig.soles(),
          prev = height();
        tick = now;
        rig.root.position.lerpVectors(start, end, T.MathUtils.clamp((now - arrival) / span, 0, 1));
        rig.animate(
          { ...peer, avatar: "changfeng", character: "changfeng", x, y, z, yaw, speed },
          dt,
        );
        if (now < 93267) continue; // B116, carrier reaches the stop.
        const gaps = bootGaps(rig, game, surface),
          low = Math.min(...gaps);
        expect(low).toBeGreaterThan(-0.006);
        expect(low).toBeLessThan(0.025);
        const feet = rig.soles(),
          dy = height().map((y, k) => y - prev[k]!);
        const travel = feet.map((p, k) => p.distanceTo(before[k]!));
        const scale = Math.max(1, 60 * dt),
          a = dy[0]!,
          b = dy[2]!;
        expect(Math.max(...travel, ...dy.map(Math.abs))).toBeLessThan(0.105 * scale);
        if (a * b > 0) expect(Math.min(Math.abs(a), Math.abs(b))).toBeLessThan(0.079 * scale);
        expect(feet[1]!.clone().sub(feet[0]!).dot(across)).toBeGreaterThan(0);
        expect(bootHits(rig.model)).toBe(0);
        // Track the same vertex while the left boot is the only support. Increasing v is downhill.
        // A transfer, a lifted sole or a different tread releases it. The strip is just 4 mm higher.
        sole.getVertexPosition(1139, p).applyMatrix4(sole.matrixWorld);
        const floor = surface(p),
          { v } = libraryLocal(p.x, p.z);
        if (gaps[1]! < 0.025 || p.y - floor >= 0.025) held = undefined;
        else if (!held || Math.abs(floor - held.floor) > 0.025) held = { v, floor };
        else {
          tracked++;
          back = Math.max(back, v - held.v);
        }
      }
    }
    expect(tick).toBe(93833.6);
    expect(tracked).toBeGreaterThan(0);
    expect(back).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});

test("an uphill library visitor settles both boots after the first stop", async () => {
  const game = new Game();
  const rig = await visitor(game, "changfeng");
  const surface = libraryBootSurface();
  const yaw = -1.2;
  try {
    rig.root.position.set(-772.57, 11.375, -460.53);
    rig.root.rotation.y = -yaw;
    let tick = 14985.2,
      packet = 12823.90000000596;
    const settled: number[] = [];
    // W-library B35–121. Applied x, y, z, speed, packet arrival and update clocks in ms.
    // The last moving packet and the stop have the same target but different spans.
    for (const [x, y, z, speed, arrival, ...times] of [
      [-772.61, 11.35, -460.54, 1.28, 15042.40000000596, 15069.6, 15153, 15236.5],
      [-772.87, 11.4, -460.64, 1.3, 15246.300000011921, 15319.8, 15403.2],
      [-773.11, 11.45, -460.74, 1.31, 15446.40000000596, 15486.7, 15570],
      [-773.35, 11.5, -460.83, 1.31, 15647.700000017881, 15653.2, 15736.1, 15820.2],
      [-773.59, 11.54, -460.93, 1.31, 15849.40000000596, 15902.7, 15986.3],
      [-773.83, 11.59, -461.02, 1.32, 16051.40000000596, 16070.4, 16153.8, 16236.5],
      [-774.07, 11.64, -461.11, 1.32, 16252.200000017881, 16320.7, 16402.6],
      [-774.31, 11.69, -461.21, 1.32, 16454.100000023842, 16487.4, 16570.9],
      [-774.58, 11.79, -461.31, 1.33, 16654.40000000596, 16652.4, 16737.7, 16819.1],
      [-774.82, 11.95, -461.41, 1.33, 16854.90000000596, 16903, 16987.2],
      [-775.07, 12.11, -461.5, 1.33, 17057.100000023842, 17071.1, 17154.6, 17237.1],
      [-775.31, 12.27, -461.6, 1.34, 17259.5, 17321.5, 17404.9],
      [-775.58, 12.6, -461.7, 1.34, 17460.90000000596, 17488.3, 17571.7, 17654],
      [-775.83, 12.76, -461.8, 1.34, 17663.100000023842, 17738.4, 17821.9],
      [-776.07, 12.92, -461.9, 1.35, 17864.0, 17905.3, 17986.8],
      [-776.32, 13.08, -461.99, 1.35, 18069.80000001192, 18070.9, 18154.5, 18238.9],
      [-776.57, 13.24, -462.09, 1.35, 18271.70000001788, 18322.3, 18405.7],
      [-776.82, 13.4, -462.19, 1.35, 18473.80000001192, 18489.1, 18572.5, 18655.9],
      [-777.06, 13.72, -462.28, 1.35, 18674.40000000596, 18738.3, 18820.9],
      [-777.31, 13.72, -462.38, 1.36, 18876.80000001192, 18905.8, 18988, 19072.9],
      [-777.58, 13.88, -462.49, 1.36, 19081.600000023842, 19156.3, 19239.8, 19273.1],
      [
        -777.81, 13.88, -462.58, 0.39, 19281.0, 19289.7, 19305.5, 19323.1, 19339.8, 19355.2,
        19373.2, 19389.9, 19421.7, 19439.9, 19456.6,
      ],
      [
        -777.81, 13.88, -462.58, 0, 19483.40000000596, 19489.9, 19506.6, 19538.2, 19554.7, 19573.3,
        19590, 19606.5, 19638.8, 19655, 19673.5, 19690.1, 19722.6, 19739.6, 19755.3, 19773.5,
        19789.6, 19806.8, 19823.5, 19840.2, 19856.9, 19873.6, 19957, 20040.3, 20123.7, 20207.2,
      ],
    ] as const) {
      const start = rig.root.position.clone(),
        end = new T.Vector3(x, y + 0.025, z);
      const span = Math.min(1050, arrival - packet);
      packet = arrival;
      for (const now of times) {
        const dt = (now - tick) / 1000;
        tick = now;
        rig.root.position.lerpVectors(start, end, T.MathUtils.clamp((now - arrival) / span, 0, 1));
        rig.animate(
          { ...peer, avatar: "changfeng", character: "changfeng", x, y, z, yaw, speed },
          dt,
        );
        if (speed !== 0) continue;
        const gaps = bootGaps(rig, game, surface);
        expect(Math.min(...gaps)).toBeGreaterThan(-0.006);
        expect(Math.min(...gaps)).toBeLessThan(0.025);
        // B119–121 are the last three visible updates. Check each boot after the transfer.
        if (now >= 20040.3) settled.push(...gaps);
      }
    }
    expect(settled).toHaveLength(6);
    expect(Math.max(...settled)).toBeLessThan(0.025);
  } finally {
    rig.dispose();
  }
});
