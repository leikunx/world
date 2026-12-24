import * as T from "three";
import { pose, type Play } from "./basketball-motion";
import { ballRadius } from "./basketball-plan";

const up = new T.Vector3(0, 1, 0);
const chalk = 0xfff8e7;
const soles = 0xf4eedd;
const trims = [0xf8d884, 0x9fdad1, 0xffd688] as const;

// Knee and elbow targets are constrained to the plane of a bend. The
// perpendicular component remains continuous as the wrist passes the face.
export function joint(a: T.Vector3, b: T.Vector3, pole: T.Vector3, length: number) {
  const axis = new T.Vector3().subVectors(b, a);
  const d = axis.length();
  axis.normalize();
  pole.addScaledVector(axis, -pole.dot(axis)).normalize();
  const bend = Math.sqrt(Math.max(0, length * length - 0.25 * d * d));
  return a.clone().lerp(b, 0.5).addScaledVector(pole, bend);
}

function ballSkin() {
  // Draw continuous channels in spherical coordinates, including the
  // seam across the UV cut. This also keeps tools and tests DOM-free.
  const width = 256,
    height = 128;
  const data = new Uint8Array(width * height * 4);
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const angle = ((i + 0.5) * 2 * Math.PI) / width;
      const lat = ((j + 0.5) / height - 0.5) * Math.PI;
      const x = Math.cos(angle) * Math.cos(lat),
        y = Math.sin(lat),
        z = Math.sin(angle) * Math.cos(lat);
      const groove = Math.min(
        Math.abs(y),
        Math.abs(z),
        Math.abs(Math.abs(x) - 0.59 * (1 - 0.6 * y * y)),
      );
      const ink = T.MathUtils.smoothstep(groove, 0.019, 0.036);
      const relief = (0.5 + 0.5 * Math.sin(i * 2.61 + j * 31.2)) * 16;
      const color = [244 - relief, 100 - relief + (x * z > 0 ? 9 : -4), 27 - relief / 2];
      const k = 4 * (j * width + i);
      for (let n = 0; n < 3; n++) data[k + n] = Math.round(35 * (1 - ink) + color[n]! * ink);
      data[k + 3] = 255;
    }
  const map = new T.DataTexture(data, width, height);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
function softShadow() {
  const data = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 32 * 32; i++) {
    const r = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 15.5;
    data[4 * i + 3] = Math.round(99 * Math.pow(Math.max(0, 1 - r * r), 1.55));
  }
  const map = new T.DataTexture(data, 32, 32);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

export function teamBatches(root: T.Group, low: boolean, slab?: T.BufferGeometry) {
  const solid = new T.MeshLambertMaterial();
  function group(name: string, geo: T.BufferGeometry, count: number, mat: T.Material = solid) {
    const mesh = new T.InstancedMesh(geo, mat, count);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    // The whole group is already culled by distance and camera direction.
    // The rigid body's first pose cannot serve as a bound for a moving player.
    mesh.frustumCulled = false;
    mesh.receiveShadow = mat === solid;
    root.add(mesh);
    return mesh;
  }
  const round = group("关节与轮廓", new T.SphereGeometry(0.5, low ? 8 : 9, 6), 470);
  const tube = group("球衣与四肢", new T.CylinderGeometry(0.53, 0.44, 1, low ? 7 : 10), 275);
  const strip = group("队服镶边与号码", slab ?? new T.BoxGeometry(1, 1, 1), 440);
  const balls = group(
    "篮球",
    new T.SphereGeometry(0.5, low ? 16 : 28, low ? 12 : 18),
    3,
    new T.MeshLambertMaterial({ map: ballSkin() }),
  );
  const shadow = group(
    "移动接触阴影",
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    144,
    softShadow(),
  );
  const batches = [round, tube, strip, balls, shadow];
  const temp = new T.Object3D(),
    rgb = new T.Color();
  let sx = 0,
    sz = 0;
  const start = (dusk: boolean, indoor = false) => {
    for (const m of batches) m.count = 0;
    // Cache the static sun map between frames. Project the moving joints
    // onto this level court along the same light direction as light.ts.
    const x = dusk ? 285 / 134 : -224 / 259;
    const z = dusk ? -210 / 134 : -235 / 259;
    const c = Math.cos(root.rotation.y),
      s = Math.sin(root.rotation.y);
    sx = x * c - z * s;
    sz = x * s + z * c;
    shadow.material.opacity = dusk ? 0.56 : 0.8;
    // Short, soft shadows under the overhead lighting in the gym.
    if (indoor) {
      sx = 0.12;
      sz = 0.1;
      shadow.material.opacity = 0.58;
    }
  };
  const finish = () => {
    for (const m of batches) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
  let dx = 0,
    dz = 0,
    dir = 1;
  function place(u: number, v: number, sign: number) {
    dx = u;
    dz = v;
    dir = sign;
  }
  function write(mesh: T.InstancedMesh, color: number) {
    const id = mesh.count++;
    temp.position.set(dx + dir * temp.position.x, temp.position.y, dz + dir * temp.position.z);
    temp.updateMatrix();
    mesh.setMatrixAt(id, temp.matrix);
    mesh.setColorAt(id, rgb.setHex(color));
  }
  function form(
    m: T.InstancedMesh,
    color: number,
    position: T.Vector3,
    w: number,
    h: number,
    d: number,
    yaw = 0,
    pitch = 0,
  ) {
    temp.position.copy(position);
    temp.scale.set(w, h, d);
    temp.rotation.set(pitch, yaw + (dir < 0 ? Math.PI : 0), 0, "YXZ");
    write(m, color);
  }
  const segment = new T.Vector3();
  function limb(color: number, a: T.Vector3, b: T.Vector3, r: number) {
    temp.position.copy(a).lerp(b, 0.5);
    segment.subVectors(a, b);
    temp.scale.set(r, segment.length(), r);
    segment.x *= dir;
    segment.z *= dir;
    temp.quaternion.setFromUnitVectors(up, segment.normalize());
    write(tube, color);
  }
  function shade(x: number, z: number, w: number, d: number, angle = 0) {
    form(shadow, 0xffffff, segment.set(x, 0.005, z), w, 1, d, angle);
  }
  function project(a: T.Vector3, b: T.Vector3, w: number) {
    const x = a.x + dir * sx * a.y,
      z = a.z + dir * sz * a.y;
    const u = b.x + dir * sx * b.y - x,
      v = b.z + dir * sz * b.y - z;
    shade(x + u / 2, z + v / 2, w, 1.32 * Math.hypot(u, v) + w, Math.atan2(u, v));
  }
  function ball(s: Play) {
    const r = ballRadius * 2;
    form(balls, 0xffffff, s.p, r, r, r, s.elapsed * 1.4, s.elapsed * 7);
    project(s.p, s.p, 0.36 + 0.046 * s.p.y);
  }
  function actor(i: number, s: Play, game: number) {
    const m = pose(i, s);
    const { point, yaw, lift, dip, x, z, lean } = m;
    const skin = [0xd49467, 0xe4ab7a, 0xc98256, 0xe6ad7b][(i + game) % 4]!;
    const hair = 0x251e1d;
    const home = i < 2;
    const jersey = (home ? [0x993338, 0x214b6e, 0x26564f] : [0xffefde, 0xffdc97, 0xfbf1e3])[game]!;
    const shorts = home ? [0x712632, 0x192d44, 0x163d3a][game]! : 0x233e54;
    const band = home ? trims[game]! : shorts;
    const number = home ? chalk : 0x93403b;
    const scale = [1.0, 0.96, 1.015, 1.025][i]!;
    const top = 1.398 * scale;
    const torso = point(0, (0.91 + top) / 2, lean * 0.55);
    const faceY = top + 0.21 * scale;
    const head = lean + 0.037;
    // All facial features follow a common pivot, so looking up at a shot
    // cannot detach the brows or bury the mouth in the tilted head.
    const centre = point(0, faceY, head);
    const range = Math.max(0.65, Math.hypot(s.p.x - x, s.p.z - z));
    const look = 0.44 * Math.atan2(s.p.y - centre.y, range);
    const gaze = yaw + 0.65 * Math.sin(Math.atan2(s.p.x - x, s.p.z - z) - yaw);
    const feature = (side: number, y: number, z: number) => {
      const f = z * Math.cos(look) - y * Math.sin(look);
      return new T.Vector3(
        centre.x + side * Math.cos(gaze) + f * Math.sin(gaze),
        centre.y + y * Math.cos(look) + z * Math.sin(look),
        centre.z - side * Math.sin(gaze) + f * Math.cos(gaze),
      );
    };
    const longHair = i === 1 || (game === 1 && i === 0);
    project(point(0, 0.82, 0), point(0, top, lean), 0.67);
    project(point(0, top, lean), centre, 0.4);
    form(tube, jersey, torso, 0.406, top - 0.86, 0.248, yaw, lean * 1.7);
    form(round, jersey, point(0, top - 0.03, lean), 0.45, 0.168, 0.249, yaw);
    form(tube, shorts, point(0, 0.899, 0), 0.373, 0.186, 0.252, yaw);
    form(tube, band, point(0, 0.966, 0.012), 0.372, 0.032, 0.247, yaw);
    form(tube, skin, point(0, top + 0.076, lean), 0.123, 0.19, 0.126, yaw);
    form(tube, band, point(0, top + 0.042, lean), 0.186, 0.037, 0.192, yaw);
    form(round, skin, centre, 0.238, 0.299, 0.245, gaze, -look);
    form(round, hair, feature(0, 0.077, -0.026), 0.258, 0.206, 0.263, gaze, -look - 0.18);
    form(round, hair, feature(-0.035, 0.119, 0.043), 0.198, 0.09, 0.172, gaze, -look);
    if (longHair) {
      form(round, hair, feature(0, 0.106, -0.157), 0.148, 0.146, 0.145, gaze, -look);
      form(
        round,
        hair,
        feature(0, 0.044, -0.21),
        0.115,
        0.22,
        0.102,
        gaze,
        -look - 0.44 + 0.18 * Math.sin(7 * s.elapsed),
      );
    }
    form(round, skin, feature(0, -0.02, 0.116), 0.04, 0.04, 0.035, gaze, -look);
    form(strip, 0x8d4c3a, feature(0, -0.059, 0.112), 0.056, 0.009, 0.009, gaze, -look);
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    // Seven-segment numerals on both sides of the jersey.
    const bars = ["012", "023456", "012356", "1256"][i]!;
    for (const face of [-1, 1])
      for (const key of bars) {
        const b = Number(key),
          vertical = b === 1 || b === 2 || b === 4 || b === 5;
        const h =
          b === 0 ? 0.086 : b === 3 ? -0.086 : b === 6 ? 0 : b === 1 || b === 5 ? 0.043 : -0.043;
        const side = vertical ? (b < 3 ? 0.049 : -0.049) * face : 0;
        form(
          strip,
          number,
          point(side, 1.189 + h, (0.133 + h * 0.04) * face + lean * (0.55 + 1.7 * h)),
          vertical ? 0.023 : 0.115,
          vertical ? 0.09 : 0.023,
          0.01,
          yaw,
          lean * 1.7,
        );
      }
    for (const sign of [-1, 1]) {
      form(round, skin, feature(sign * 0.113, -0.005, -0.006), 0.038, 0.063, 0.038, gaze, -look);
      form(round, hair, feature(sign * 0.104, 0.052, 0.015), 0.045, 0.1, 0.107, gaze, -look);
      form(round, 0x342621, feature(sign * 0.048, 0.007, 0.113), 0.019, 0.023, 0.012, gaze, -look);
      form(strip, hair, feature(sign * 0.048, 0.034, 0.11), 0.038, 0.009, 0.012, gaze, -look);
      const step = Math.max(0, sign * Math.sin(2 * Math.PI * m.pivot));
      const ankle = point(
        sign * (m.defend ? 0.292 : 0.178),
        0.111 + dip + 0.061 * step,
        0.101 * sign,
      );
      const hip = point(sign * 0.103, 0.9, 0);
      const knee = joint(hip, ankle, new T.Vector3(sin, 0, cos), 0.413);
      project(ankle, knee, 0.246);
      project(knee, hip, 0.32);
      const hem = hip.clone().lerp(knee, 0.81);
      limb(skin, hem, knee, 0.121);
      limb(shorts, hip, hem, 0.194);
      limb(band, hip.clone().lerp(hem, 0.9), hem, 0.18);
      form(round, skin, knee, 0.124, 0.127, 0.128, yaw);
      limb(skin, knee, ankle, 0.107);
      const sock = knee.clone().lerp(ankle, 0.55);
      limb(chalk, sock, ankle, 0.11);
      limb(band, sock, sock.clone().lerp(ankle, 0.15), 0.116);
      const shoe = ankle.clone();
      shoe.y -= 0.038;
      shoe.x += 0.059 * sin;
      shoe.z += 0.059 * cos;
      shade(shoe.x, shoe.z, 0.315 + lift, 0.51 + lift, yaw);
      form(round, home ? soles : shorts, shoe, 0.154, 0.133, 0.311, yaw);
      shoe.y -= 0.041;
      form(round, soles, shoe, 0.166, 0.064, 0.328, yaw);
      shoe.y += 0.067;
      form(strip, home ? shorts : jersey, shoe, 0.137, 0.025, 0.061, yaw);
      const shoulder = point(sign * 0.198, top - 0.043, lean);
      const palm = m.hand(sign);
      const elbow = joint(
        shoulder,
        palm,
        new T.Vector3(sign * cos - sin, -1.25, -sign * sin - cos),
        0.332,
      );
      project(shoulder, elbow, 0.266);
      project(elbow, palm, 0.206);
      limb(skin, shoulder, elbow, 0.108);
      form(round, skin, elbow, 0.102, 0.105, 0.104);
      limb(skin, elbow, palm, 0.09);
      const sleeve = shoulder.clone().lerp(elbow, 0.39);
      limb(jersey, shoulder, sleeve, 0.151);
      form(round, jersey, shoulder, 0.15, 0.148, 0.147);
      limb(band, sleeve, sleeve.clone().lerp(elbow, 0.086), 0.137);
      if (sign === 1)
        limb(band, elbow.clone().lerp(palm, 0.73), elbow.clone().lerp(palm, 0.86), 0.092);
      form(round, skin, palm, 0.087, 0.103, 0.145, yaw, -0.34);
      const thumb = palm.clone();
      thumb.x -= sign * cos * 0.037;
      thumb.z += sign * sin * 0.037;
      thumb.y += 0.018;
      form(round, skin, thumb, 0.041, 0.045, 0.075, yaw, -0.48);
    }
  }
  return { start, finish, place, actor, ball };
}
