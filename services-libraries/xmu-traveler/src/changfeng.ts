import * as T from "three";
import type { Journey } from "./journey";

// Adapted from the Siming Changfeng renderer at 3ad30cc0ce04. The host
// owns locomotion and calls this unit only when the pilot is visible.

// The reference finish lives in the GLB. Only the painted panels, the silk
// and the optics change. Keep bare metal, panel gaps and flex joints intact.
const finishes: Record<string, number>[] = [
  {},
  {
    Pearl: 0x303447,
    Mist: 0x485068,
    Ivory: 0xffdfa3,
    Gilt: 0xffbd49,
    Edge: 0xffcd76,
    Slate: 0x261f32,
    Inlet: 0x632817,
    Ink: 0x140f22,
    Ion: 0xffa632,
    Core: 0xfff4b9,
    Silk: 0xff6c25,
    Lacquer: 0xa02628,
  },
  {
    Pearl: 0x2466ac,
    Mist: 0x273e86,
    Ivory: 0xd1ffff,
    Gilt: 0x69f8dd,
    Edge: 0x86edff,
    Slate: 0x175478,
    Inlet: 0x0b5463,
    Ink: 0x101d46,
    Ion: 0x20ffd2,
    Core: 0xe4fff6,
    Silk: 0x4ff6e1,
    Lacquer: 0x0a939f,
  },
];

// The campus uses a diffuse hemisphere. Give the brushed steel and clear
// lacquer their own soft sky, horizon and shadowed ground for reflections.
// One small texture is filtered once by Three and shared by all panels.
function skyProbe() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, "#91b5e2");
  sky.addColorStop(0.28, "#c6e5ff");
  sky.addColorStop(0.47, "#f6faff");
  sky.addColorStop(0.51, "#26344c");
  sky.addColorStop(0.62, "#646e83");
  sky.addColorStop(1, "#30374a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 128);
  const probe = new T.CanvasTexture(canvas);
  probe.colorSpace = T.SRGBColorSpace;
  probe.mapping = T.EquirectangularReflectionMapping;
  return probe;
}

function glowMask() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d")!;
  const falloff = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [r, alpha] of [
    [0, 1],
    [0.12, 0.97],
    [0.23, 0.61],
    [0.43, 0.24],
    [0.75, 0.047],
    [1, 0],
  ] as const)
    falloff.addColorStop(r, "rgba(255,255,255," + alpha + ")");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(canvas);
}

// Revolve two independent profiles around the nozzle's local -Y axis.
// The pale core narrows much more slowly than the translucent exhaust.
function jetGeometry() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const segments = 12;
  for (const profile of [
    [
      [0, 0.065, 0.98],
      [0.09, 0.053, 0.88],
      [0.29, 0.038, 0.5],
      [0.69, 0.019, 0.19],
      [1, 0.008, 0],
    ],
    [
      [0, 0.085, 0.39],
      [0.05, 0.115, 0.28],
      [0.26, 0.088, 0.12],
      [0.6, 0.046, 0.04],
      [0.93, 0.022, 0],
    ],
  ] as const) {
    for (const [d, r, alpha] of profile) {
      const base = positions.length / 3;
      for (let i = 0; i < segments; i++) {
        const angle = (i * 2 * Math.PI) / segments;
        positions.push(r * Math.cos(angle), -d, r * Math.sin(angle));
        colors.push(1, 1, 1, alpha);
        if (!d) continue;
        const a = base + i,
          b = base + ((i + 1) % segments);
        indices.push(a, b, a - segments, b, b - segments, a - segments);
      }
    }
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  mesh.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  mesh.setIndex(indices);
  return mesh;
}

const additive = {
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  toneMapped: false,
};

// Sample the actual wing-tip paths in world space. Reproject to the
// moving rig each frame, so banking leaves a curve instead of two rods.
export function wingTrails(group: T.Group, tips: T.Object3D[]) {
  const steps = 14,
    spacing = 0.29;
  // A flat ribbon turns edge-on when its diagonal lines up with the
  // direction of flight. A narrow tube keeps both trails visible in a bank.
  const ring = Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI * i) / 3;
    return [Math.cos(angle), Math.sin(angle)] as const;
  });
  const points = new T.BufferAttribute(new Float32Array(steps * ring.length * 3 * tips.length), 3);
  points.setUsage(T.DynamicDrawUsage);
  const indices: number[] = [],
    rgba: number[] = [];
  const paths = tips.map((tip, i) => {
    for (let j = 0; j < steps; j++) {
      const offset = (i * steps + j) * ring.length;
      const alpha = Math.pow(1 - j / (steps - 1), 1.25);
      for (let k = 0; k < ring.length; k++) {
        rgba.push(1, 1, 1, alpha);
        if (!j) continue;
        const a = offset + k,
          b = offset + ((k + 1) % ring.length);
        indices.push(a, b, a - ring.length, b, b - ring.length, a - ring.length);
      }
    }
    return { tip, history: Array.from({ length: steps }, () => new T.Vector3()) };
  });
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", points);
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
  const material = new T.MeshBasicMaterial({ ...additive, side: T.DoubleSide, vertexColors: true });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = mesh.visible = false;
  group.add(mesh);
  const inverse = new T.Matrix4(),
    local = new T.Vector3(),
    head = new T.Vector3(),
    axis = new T.Vector3(),
    u = new T.Vector3(),
    v = new T.Vector3();
  let last = -1;
  function update(t: number, strength: number) {
    mesh.visible = strength > 0;
    if (!mesh.visible) {
      last = -1;
      return;
    }
    material.opacity = strength * 0.39;
    group.updateWorldMatrix(true, false);
    inverse.copy(group.matrixWorld).invert();
    let index = 0;
    for (const { tip, history } of paths) {
      tip.getWorldPosition(head);
      const distance = head.distanceTo(history[0]!);
      // Reset on teleport, a resumed tab, or a change of character.
      if (last < 0 || t - last > 0.15 || distance > 14) {
        for (const p of history) p.copy(head);
      } else {
        // Carry the sub-step remainder into the next frame. The path
        // length is independent of refresh rate and speed.
        for (let d = distance; d >= spacing; d -= spacing) {
          const p = history.pop()!.lerpVectors(history[0]!, head, spacing / d);
          history.unshift(p);
        }
      }
      for (let j = 0; j < steps; j++) {
        const point = j ? history[j - 1]! : head;
        local.copy(point).applyMatrix4(inverse);
        axis.subVectors(j > 1 ? history[j - 2]! : head, history[Math.max(1, j)]!);
        if (axis.lengthSq() < 1e-9) axis.set(0, 0, 1);
        else axis.transformDirection(inverse);
        // Form two perpendicular radii in the rig's local frame.
        if (Math.abs(axis.y) > 0.99) u.set(0, 0, 1);
        else u.set(0, 1, 0);
        u.cross(axis).normalize();
        v.crossVectors(axis, u);
        const r = 0.012 * (1 - (0.68 * j) / (steps - 1));
        for (const [a, b] of ring) {
          points.setXYZ(
            index++,
            local.x + r * (a * u.x + b * v.x),
            local.y + r * (a * u.y + b * v.y),
            local.z + r * (a * u.z + b * v.z),
          );
        }
      }
    }
    points.needsUpdate = true;
    last = t;
  }
  return { material, update };
}

export function changfeng(hero: T.Group, group: T.Group) {
  const plates = new Map<string, { mat: T.MeshStandardMaterial; original: T.Color }>();
  const reflection = skyProbe();
  hero.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh)) return;
    const mat = o.material as T.MeshStandardMaterial;
    mat.envMap = reflection;
    plates.set(mat.name.slice(3), { mat, original: mat.color.clone() });
  });
  const gradient = glowMask(),
    exhaust = jetGeometry();
  const gas = new T.MeshBasicMaterial({ ...additive, vertexColors: true, side: T.DoubleSide });
  const flare = new T.SpriteMaterial({ ...additive, map: gradient });
  const boost = new T.MeshBasicMaterial({ ...additive, vertexColors: true, side: T.DoubleSide });
  const burst = new T.SpriteMaterial({ ...additive, map: gradient });
  const nozzles = ["L", "R"].map((side) => {
    const socket = hero.getObjectByName("Exhaust_" + side)!;
    const tail = new T.Mesh(exhaust, gas);
    const light = new T.Sprite(flare);
    light.position.y = -0.083;
    socket.add(tail, light);
    const calf = hero.getObjectByName("Vernier_" + side)!;
    const pulse = new T.Mesh(exhaust, boost);
    const halo = new T.Sprite(burst);
    halo.position.y = -0.046;
    calf.add(pulse, halo);
    return { tail, light, pulse, halo };
  });
  const trails = wingTrails(
    group,
    ["L", "R"].map((side) => hero.getObjectByName("Wake_" + side)!),
  );
  const ion = plates.get("Ion")!.mat;
  const core = plates.get("Core")!.mat;
  let previousSkin = -1;
  function finish(skin: number) {
    if (skin === previousSkin) return;
    previousSkin = skin;
    const colors = finishes[skin] ?? finishes[0]!;
    for (const [key, { mat, original }] of plates) {
      if (colors[key] !== undefined) mat.color.setHex(colors[key]);
      else mat.color.copy(original);
    }
    core.emissive.copy(core.color);
    ion.emissive.copy(ion.color);
    gas.color.copy(ion.color).lerp(core.color, 0.25);
    flare.color.copy(ion.color);
    trails.material.color.copy(gas.color);
    boost.color.copy(core.color);
    burst.color.copy(gas.color);
  }

  let light = -1;
  let thrust = 0,
    speed = 0,
    bank = 0,
    lastYaw = 0,
    previousBoost = false,
    ignition = -1,
    last = -1;
  function update(g: Journey, t: number, dt: number) {
    const lighting = g.dusk ? 0.81 : 1.44;
    if (light !== lighting) {
      light = lighting;
      for (const { mat } of plates.values()) mat.envMapIntensity = lighting;
    }
    const flying = g.mode === "fly";
    const flight = flying ? g.flight : undefined;
    const powered = flying && !flight?.falling;
    const yaw = flight ? g.heading : g.eye.yaw;
    const resumed = last < 0 || t - last > 0.16;
    // Clearing a roof can briefly arrest forward travel. The gas jet
    // decays over several frames, even when velocity falls to zero.
    speed = powered
      ? Math.max(
          flight
            ? T.MathUtils.smoothstep(flight.throttle, 0, 1)
            : T.MathUtils.smoothstep(g.speed, 0, 35.15),
          resumed ? 0 : speed * Math.exp(-14 * dt),
        )
      : 0;
    const turn = resumed ? 0 : Math.sin(yaw - lastYaw) / Math.max(dt, 0.001);
    lastYaw = yaw;
    last = t;
    const roll = powered ? T.MathUtils.clamp(-turn * 0.11, -0.57, 0.57) : 0;
    bank = !flying || resumed ? 0 : T.MathUtils.damp(bank, roll, 7, dt);
    group.rotation.z = bank;
    group.position.set(0.96 * Math.sin(bank), 0.96 * (1 - Math.cos(bank)), 0);

    const target = flight?.falling
      ? 0.22 + 0.21 * (1 - T.MathUtils.smoothstep(flight.clearance, 0, 3))
      : flying
        ? 0.52 + 0.48 * speed
        : 0;
    thrust = resumed ? target : T.MathUtils.damp(thrust, target, 14, dt);
    const lit = flying;
    core.emissiveIntensity = 0.92 + thrust * 1.75;
    ion.emissiveIntensity = 0.68 + thrust * 0.35;
    gas.opacity = thrust * 0.67;
    flare.opacity = 0.62 + thrust * 0.38;
    // Short secondary impulse on acceleration, then only a narrow core.
    // The sockets hang off the shins rather than the main thruster pivots.
    const boosted = powered && !!g.boosted;
    if (boosted && !previousBoost) ignition = t;
    previousBoost = boosted;
    const power = boosted
      ? (1 - T.MathUtils.smoothstep(t - ignition, 0.18, 0.54) * 0.69) * speed
      : 0;
    boost.opacity = power * 0.77;
    burst.opacity = power;
    for (const [i, { tail, light, pulse, halo }] of nozzles.entries()) {
      tail.visible = light.visible = lit;
      const flicker = 1 + 0.043 * Math.sin(t * 33 + i * 1.73);
      tail.scale.y = (0.1 + 0.86 * thrust + speed * 1.04) * flicker;
      light.scale.setScalar((0.32 + 0.98 * thrust) * flicker);
      pulse.visible = halo.visible = power > 0;
      pulse.scale.set(0.57, (0.38 + 0.68 * power) * flicker, 0.57);
      halo.scale.setScalar((0.23 + power * 0.67) * flicker);
    }
    trails.update(t, boosted && speed > 0.01 ? speed : 0);
  }
  return { finish, update };
}
