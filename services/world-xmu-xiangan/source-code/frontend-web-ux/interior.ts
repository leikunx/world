import * as T from "three";
export type Venue = "library" | "arena";
export const programs = {
  library: [
    "储存书库 · 资源加工",
    "南北厅 · 总服务台 · 信息共享空间",
    "人文社科 · 艺术空间",
    "理工医 · 外文书 · 教材",
    "香山书房 · 期刊 · 研讨间",
    "储存书库",
  ],
  arena: ["比赛场地 · 健身房 · 体育教室", "观众看台 · 服务用房（内梯位置推定）"],
};
type Stair = { x: number; z: number; level: number; count: number; length: number; curve: number };
type Obstacle = { x: number; z: number; w: number; d: number; floor: number; label: string };
export function layout(venue: Venue) {
  const gym = venue === "arena",
    rise = gym ? 5.05 : 4.8,
    width = gym ? 40 : 43,
    depth = gym ? 42 : 46;
  const stairs: Stair[] = [],
    walls: Obstacle[] = [];
  for (let level = 0; level < programs[venue].length - 1; level++) {
    for (const side of [-1, 1])
      for (const end of [-1, 1])
        stairs.push({
          x: side * (gym ? 32 : 15),
          z: end * (gym ? 29 : 28),
          level,
          count: gym ? 30 : 28,
          length: 10,
          curve: 0,
        });
    if (!gym && (level === 1 || level === 2))
      for (const side of [-1, 1])
        stairs.push({ x: side * 6, z: -28, level, count: 28, length: 11, curve: side });
  }
  function center(s: Stair, t: number) {
    return s.x + s.curve * 3 * Math.sin(Math.PI * t);
  }
  function section(s: Stair, x: number, z: number) {
    const t = 0.5 + (s.z - z) / s.length;
    return { t, offset: Math.abs(x - center(s, t)) };
  }
  function step(x: number, z: number, h: number) {
    if (Math.abs(x) > width - 0.38 || Math.abs(z) > depth - 0.38) return null;
    const floor = Math.round(h / rise);
    let y = floor * rise;
    for (const s of stairs) {
      const { t, offset } = section(s, x, z);
      if (t < 0 || t >= 1 || offset > 1.85) continue;
      if (offset > 1.38 && h >= s.level * rise - 0.01 && h <= (s.level + 1) * rise + 0.01)
        return null;
      const sy = rise * (s.level + Math.floor(t * s.count + 0.5) / s.count);
      if (Math.abs(sy - h) < 0.36) return sy;
      if (floor === s.level + 1 || floor === s.level) y = Infinity;
    }
    if (Math.abs(y - h) > 0.36) return null;
    if (!gym && floor >= 2 && Math.hypot(x, z) < 14.3) return null;
    if (gym && floor === 1 && Math.abs(x) < 27.3 && Math.abs(z) < 34.3) return null;
    if (
      walls.some(
        (w) =>
          w.floor === floor &&
          Math.abs(x - w.x) < w.w / 2 + 0.27 &&
          Math.abs(z - w.z) < w.d / 2 + 0.27,
      )
    )
      return null;
    return y;
  }
  return { gym, venue, rise, width, depth, stairs, walls, step, center };
}

export function interior(venue: Venue) {
  const plan = layout(venue),
    { gym, rise, width, depth, stairs, walls, center } = plan;
  const scene = new T.Scene();
  scene.background = new T.Color(0xcbe0e7);
  scene.add(new T.HemisphereLight(0xfff9ea, 0xc6ccd7, 1.96));
  const sun = new T.DirectionalLight(0xfff2db, 1.5);
  sun.position.set(-5, 12, 4);
  scene.add(sun);
  const batches = new Map<number, T.Matrix4[]>();
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    angle = 0,
  ) {
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color)!.push(
      new T.Matrix4()
        .makeRotationY(angle)
        .scale(new T.Vector3(w, h, d))
        .setPosition(x, y + h / 2, z),
    );
  }
  const white = 0xeeeae0,
    wood = 0x946347,
    metal = 0x485969,
    blue = 0x255365;
  function sign(label: string, x: number, y: number, z: number, w = 4) {
    if (typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.width = 768;
    c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#153f46";
    ctx.fillRect(0, 0, 768, 128);
    ctx.fillStyle = "#fff7d8";
    ctx.font = "bold 64px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, 384, 87, 727);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const panel = new T.Mesh(
      new T.PlaneGeometry(w, w / 6),
      new T.MeshBasicMaterial({ map, side: T.DoubleSide }),
    );
    panel.position.set(x, y, z);
    scene.add(panel);
  }
  function block(
    floor: number,
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: number,
    label = "",
  ) {
    walls.push({ floor, x, z, w, d, label });
    box(x, floor * rise, z, w, h, d, color);
  }
  function room(f: number, x: number, z: number, w: number, d: number, label: string) {
    for (const k of [-1, 1]) {
      block(f, x + (k * w) / 2, z, 0.2, d, 3.6, white);
      block(f, x + (k * (w + 3)) / 4, z + d / 2, (w - 3) / 2, 0.2, 3.6, white);
    }
    block(f, x, z - d / 2, w, 0.2, 3.6, white);
    box(x, f * rise + 2.6, z + d / 2, 3, 1, 0.2, white);
    sign(label, x, f * rise + 3.08, z + d / 2 + 0.13, Math.min(w * 0.86, 5));
  }
  function table(f: number, x: number, z: number) {
    block(f, x, z, 3, 1, 0.72, wood, "阅览桌");
    for (const side of [-1, 1])
      for (const u of [-0.86, 0.86]) {
        block(f, x + u, z + side * 0.94, 0.55, 0.52, 0.46, blue, "座位");
        box(x + u, f * rise + 0.44, z + side * 1.18, 0.55, 0.5, 0.07, blue);
      }
  }
  const floors = programs[venue].length;
  for (let f = 0; f < floors; f++) {
    const y = f * rise;
    const area = gym ? "体育馆" : "德旺图书馆";
    sign(area + "  " + (f + 1) + "F", 0, y + 3.55, depth - 5, 6);
    sign(
      gym ? "← 楼梯   比赛大厅   楼梯 →" : "← 楼梯    中庭 / 北厅    楼梯 →",
      0,
      y + 2.88,
      depth - 5,
      6,
    );
    if (!gym)
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          const x = side * 22,
            z = end * 29;
          if (f === 4) continue;
          block(f, x, z, 3.9, 2.3, 4.7, 0xd3cbb9);
          for (const u of [-0.5, 0.5]) box(x + u, y, z + 1.17, 0.97, 2.45, 0.1, 0x7c8587);
          sign("电梯 · " + (f + 1) + "F", x, y + 2.9, z + 1.26, 2.7);
        }
    if (!gym && f >= 1) {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const x = 17 * Math.sin(a),
          z = 17 * Math.cos(a);
        block(f, x, z, 0.65, 0.65, rise, white);
        box(x, y + rise - 0.48, z, 1.15, 0.46, 1.15, 0xc8b89e);
      }
    }

    const shape = new T.Shape();
    shape.moveTo(-width, -depth);
    shape.lineTo(width, -depth);
    shape.lineTo(width, depth);
    shape.lineTo(-width, depth);
    shape.closePath();
    if (f >= 2) {
      const hole = new T.Path();
      hole.absarc(0, 0, 14, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      for (let i = 0; i < 96; i++) {
        const a = (i * Math.PI) / 48;
        box(Math.sin(a) * 14, y - 0.38, Math.cos(a) * 14, 0.94, 1.43, 0.19, white, a);
        box(Math.sin(a) * 14, y + 1.05, Math.cos(a) * 14, 0.94, 0.055, 0.23, wood, a);
      }
    }
    if (gym && f === 1) {
      const hole = new T.Path();
      hole.moveTo(-27, -34);
      hole.lineTo(27, -34);
      hole.lineTo(27, 34);
      hole.lineTo(-27, 34);
      hole.closePath();
      shape.holes.push(hole);
      for (const k of [-1, 1]) {
        for (const h of [0.48, 1]) {
          box(27 * k, y + h, 0, 0.065, 0.065, 68, metal);
          box(0, y + h, 34 * k, 54, 0.065, 0.065, metal);
        }
        for (let i = -26; i <= 26; i += 2) box(i, y, 34 * k, 0.05, 1, 0.05, metal);
        for (let i = -34; i <= 34; i += 2) box(27 * k, y, i, 0.05, 1, 0.05, metal);
      }
    }
    for (const s of stairs.filter((s) => s.level === f - 1)) {
      const hole = new T.Path();
      for (const k of [-1, 1])
        for (let j = 0; j <= s.count; j++) {
          const t = k === -1 ? j / s.count : 1 - j / s.count;
          const x = center(s, t) + k * 1.62,
            z = -s.z + s.length * (t - 0.5);
          if (k === -1 && !j) hole.moveTo(x, z);
          else hole.lineTo(x, z);
        }
      hole.closePath();
      shape.holes.push(hole);
    }
    const slab = new T.Mesh(
      new T.ShapeGeometry(shape, 48).rotateX(-Math.PI / 2),
      new T.MeshStandardMaterial({ color: gym ? 0xc8a57b : 0xe1d6bf, side: T.DoubleSide }),
    );
    if (typeof document !== "undefined") {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 512;
      const ctx = tile.getContext("2d")!;
      ctx.fillStyle = "#918777";
      ctx.fillRect(0, 0, 512, 512);
      const w = gym ? 32 : 128;
      for (let i = 0; i < 512; i += w)
        for (let j = 0; j < 512; j += 128) {
          ctx.fillStyle =
            "hsl(" +
            (gym ? 34 : 43) +
            ", " +
            (gym ? 35 : 12) +
            "%, " +
            (92 + 4 * Math.sin(i * 7 + j)) +
            "%)";
          ctx.fillRect(i + 1, j + 1, w - 1, 127);
        }
      const map = new T.CanvasTexture(tile);
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.repeat.set(0.25, 0.25);
      map.anisotropy = 4;
      map.colorSpace = T.SRGBColorSpace;
      slab.material.map = map;
    }
    slab.position.y = y;
    scene.add(slab);
    for (const k of [-1, 1]) {
      box(k * width, y, 0, 0.28, rise, depth * 2, white);
      box(0, y, k * depth, width * 2, rise, 0.28, white);
      for (let i = -36; i <= 36; i += 6) {
        box(k * (width - 0.17), y + 1, i, 0.09, 2.5, 4.6, 0x8fadb8);
        box(i, y + 1, k * (depth - 0.17), 4.6, 2.5, 0.09, 0x8fadb8);
      }
    }
    for (let x = -36; x <= 36; x += 6)
      for (let z = -36; z <= 36; z += 9) {
        if (
          (gym && f === 0 && Math.abs(x) < 28 && Math.abs(z) < 35) ||
          (!gym && f >= 1 && Math.hypot(x, z) < 16) ||
          stairs.some((s) => Math.hypot(s.x - x, s.z - z) < 7)
        )
          continue;
        box(x, y + rise - 0.12, z, 2.8, 0.09, 0.42, 0xfffffa);
      }
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        const x = side * (gym ? 32 : 15),
          z = end * (gym ? 29 : 28);
        sign("楼梯  " + (f + 1) + "F", x, y + 3.3, z + 5.8, 3);
      }
  }
  for (const s of stairs) {
    const h = rise / s.count,
      d = s.length / s.count;
    for (let i = 0; i <= s.count; i++) {
      const x = center(s, i / s.count),
        z = s.z + s.length / 2 - i * d,
        y = s.level * rise + i * h;
      box(x, y - 0.24, z, 3.32, 0.24, d + 0.005, 0xbdb6a9);
      box(x, y, z + d * 0.42, 3.26, 0.009, 0.045, metal);
      for (const k of [-1, 1]) {
        box(x + k * 1.55, y + 0.94, z, 0.1, 0.1, d + 0.12, wood);
        if (i % 3 === 0) box(x + k * 1.55, y, z, 0.065, 0.99, 0.065, metal);
      }
    }
  }
  const roof = new T.Mesh(
    new T.PlaneGeometry(width * 2, depth * 2).rotateX(Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0xf6f4ec }),
  );
  roof.position.y = floors * rise;
  scene.add(roof);

  if (!gym) {
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 2 + 1;
      block(1, x, 34, 0.48, 2.2, 1.08, metal, "入馆闸机");
      box(x, rise + 1.08, 34, 0.42, 0.04, 0.6, 0x57c499);
    }
    room(0, 31, 34, 18, 14, "资源加工中心");
    room(0, 0, -39, 18, 9, "消控室");
    for (const side of [-1, 1]) {
      block(0, side * 26, 0, 0.3, 45, 4, white);
      room(1, side * 29, -38, 22, 10, side < 0 ? "报告厅 2" : "报告厅 1");
      for (let i = 0; i < 4; i++)
        for (let j = -5; j <= 5; j++)
          block(1, side * 29 + j * 1.3, -41 + i * 1.75, 0.8, 0.65, 0.9, 0xa76b45, "报告厅座位");
      room(1, side * 34, 28, 14, 13, side < 0 ? "梦享屋" : "信息素养教室");
      room(1, side * 34, -10, 14, 12, side < 0 ? "光影坊" : "多媒体资源办公室");
      for (const end of [-1, 1])
        for (let j = 0; j < 2; j++) {
          const x = side * (24 + j * 11),
            z = end * 37;
          room(4, x, z, 10, 10, "研讨间");
          table(4, x, z);
        }
      for (let f = 2; f <= 5; f++)
        for (const x of [19, 25, 31, 37]) {
          if (f === 4) continue;
          for (const z of [-9, 8]) {
            block(f, x * side, z, 1, 11, 2.1, wood, "书架");
            for (let j = 0; j < 5; j++)
              for (let k = 0; k < 39; k++) {
                box(
                  x * side,
                  f * rise + 0.08 + j * 0.4,
                  z - 5.2 + k * 0.27,
                  1.04,
                  0.27 + 0.08 * Math.abs(Math.sin(k + j)),
                  0.24,
                  [0x4f6879, 0xac7959, 0x697c64, 0xdfcbac][(k + j) % 4],
                );
              }
          }
        }
      for (let f = 2; f <= 4; f++)
        for (const z of [-18, 19, 24]) for (const x of [22, 30, 38]) table(f, side * x, z);
    }
    block(1, -17, -16, 9, 1.6, 1.1, wood, "总服务台");
    sign("总服务台", -17, rise + 2.4, -16);
    for (let i = 0; i < 4; i++)
      room(2, -12 + i * 8, -40, 7.9, 8, ["创意工坊", "棋艺室", "演示练习室", "摄影棚"][i]);
    sign("艺术空间", 0, 2 * rise + 3, -21);
    sign("理工医 · 外文书", 0, 3 * rise + 3, -21);
    sign("香山书房 · 期刊", 0, 4 * rise + 3, -21);
    room(4, 0, 30, 9, 6, "读者协会");
    for (let j = 0; j < 3; j++) for (let i = -2; i <= 2; i++) table(4, i * 5, 18 + j * 3.5);
    for (let i = 0; i < 96; i++) {
      const a = (i * Math.PI) / 48;
      box(Math.sin(a) * 4, rise + 0.003, Math.cos(a) * 4, 0.27, 0.009, 0.12, blue, a);
    }
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12;
      box(Math.sin(a) * 7, 6 * rise - 0.4, Math.cos(a) * 7, 0.12, 0.24, 14, metal, a);
    }
    const light = new T.Mesh(
      new T.CircleGeometry(13.8, 96).rotateX(Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xdaf4ff }),
    );
    light.position.y = 6 * rise - 0.16;
    scene.add(light);
  } else {
    for (const side of [-1, 1]) {
      box(7.5 * side, 0.012, 0, 0.09, 0.015, 28, white);
      box(0, 0.012, 14 * side, 15, 0.015, 0.09, white);
      box(0, 0, side * 15, 0.25, 3.6, 0.25, blue);
      box(0, 2.9, side * 13.3, 1.8, 1.1, 0.07, white);
      for (let i = 0; i < 32; i++)
        box(
          0.23 * Math.cos((i * Math.PI) / 16),
          3.05,
          side * 12.75 + 0.23 * Math.sin((i * Math.PI) / 16),
          0.055,
          0.04,
          0.055,
          0xc94723,
        );
      for (let row = 0; row < 20; row++) {
        const x = side * (11 + row * 0.8),
          y = row * 0.25;
        block(0, x, 0, 0.8, 44, y + 0.22, 0xaba69f, "看台");
        const seats = row < 10 ? 60 : 71;
        for (let i = 0; i < seats; i++) {
          if (i === 0 && (row === 0 || (row >= 10 && row <= 13) || (row === 14 && side === 1)))
            continue;
          const z = (i - (seats - 1) / 2) * 0.6;
          box(x, y + 0.23, z, 0.48, 0.36, 0.49, row < 10 ? 0x375576 : 0x983c32);
          box(x + side * 0.24, y + 0.51, z, 0.07, 0.51, 0.49, row < 10 ? 0x375576 : 0x983c32);
        }
      }
      room(0, side * 34, 0, 10, 32, side < 0 ? "健身房" : "体育专用教室");
      room(1, side * 35, 0, 8, 16, side < 0 ? "服务用房" : "储藏间");
      for (let j = -5; j <= 5; j++) {
        block(0, side * 36, j * 2.5, 1.6, 1.4, 0.34, metal, side < 0 ? "跑步机" : "训练台");
        box(side * 36.6, 0.34, j * 2.5, 0.12, 1, 0.95, blue);
      }
    }
    box(0, 0.012, 0, 15, 0.015, 0.09, white);
    for (let j = 0; j < 72; j++)
      box(
        1.8 * Math.sin((j * Math.PI) / 36),
        0.012,
        1.8 * Math.cos((j * Math.PI) / 36),
        0.17,
        0.02,
        0.08,
        white,
        (j * Math.PI) / 36,
      );
    for (let j = -30; j <= 30; j += 6) box(0, 9.6, j, 64, 0.3, 0.23, metal);
  }
  // Join handrail sections and stagger vertical balusters.
  for (const s of stairs)
    for (const side of [-1, 1]) {
      for (let j = 0; j < s.count; j++) {
        const t = j / s.count,
          u = (j + 1) / s.count;
        const x = center(s, t) + side * 1.55,
          z = s.z + s.length * (0.5 - t);
        const dx = center(s, u) - center(s, t),
          dz = -s.length / s.count;
        box(
          x + dx / 2,
          (s.level + (t + u) / 2) * rise + 0.91,
          z + dz / 2,
          0.08,
          0.16,
          Math.hypot(dx, dz) + 0.03,
          wood,
          Math.atan2(dx, dz),
        );
      }
    }
  const ball = new T.Mesh(
    new T.SphereGeometry(0.12, 20, 14),
    new T.MeshStandardMaterial({ color: 0xd8712d }),
  );
  if (gym) {
    ball.position.set(0, 0.12, 5);
    scene.add(ball);
  }
  const cube = new T.BoxGeometry();
  for (const [color, matrices] of batches) {
    const mesh = new T.InstancedMesh(
      cube,
      new T.MeshStandardMaterial({ color, roughness: 0.72 }),
      matrices.length,
    );
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
    scene.add(mesh);
  }
  return { scene, ball, ...plan };
}

import type { Pose } from "./places";
import { byId, write } from "./ui";

const rooms = new Map<Venue, ReturnType<typeof interior>>();
export function visit(id: Venue, outside: Pose) {
  const room = rooms.get(id) ?? interior(id);
  rooms.set(id, room);
  const name = room.gym ? "爱秋体育馆" : "德旺图书馆";
  const north = !room.gym && outside.z < 24;
  const spawn: Pose = {
    mode: "walk",
    x: 0,
    z: (north ? -1 : 1) * (room.depth - 6.5),
    yaw: north ? Math.PI : 0,
    pitch: room.gym ? -0.2 : -0.04,
  };
  const titles = programs[id],
    panel = byId("floorGuide"),
    info = byId("roomInfo");
  let sitting = false,
    floor = 1,
    label: string | undefined;
  let shot: { time: number; x: number; z: number; yaw: number } | undefined;
  document.body.dataset.venue = id;
  byId("venue").hidden = false;
  byId("inside").hidden = true;
  if (room.gym) room.ball.position.set(0, 0.12, 5);

  function show(text: string) {
    panel.hidden = !panel.hidden && panel.textContent === text;
    if (!panel.hidden) write(panel, text);
    byId("levels").setAttribute("aria-expanded", String(!panel.hidden));
  }
  function guide() {
    const intro = room.gym
      ? "内梯位置为估算，沿看台两侧走向东西角楼梯。"
      : "楼层参考 2024 年示意图。南北厅各有东西两组楼梯，北厅弧梯连通 2–4 层。";
    show(
      name +
        " · 楼层导览\n" +
        titles.map((t, i) => i + 1 + "F  " + t).join("\n") +
        "\n\n" +
        intro +
        "从梯段南端向北上楼，反向下楼。",
    );
  }
  function interact(p: Pose) {
    if (sitting || label === "座位" || label === "报告厅座位") {
      sitting = !sitting;
    } else if (room.gym && !floor && Math.abs(p.x) < 10 && Math.abs(p.z) < 19) {
      shot = { time: performance.now(), x: p.x, z: p.z, yaw: p.yaw };
    } else if (label === "书架") {
      show(
        titles[floor] +
          "\n" +
          (p.x < 0 ? "西侧 C 区" : "东侧 A 区") +
          " · " +
          (floor === 2
            ? p.x < 0
              ? "G–I、K 类"
              : "A–F 类"
            : floor === 3
              ? p.x < 0
                ? "R4–Z 类"
                : "N–R3 类"
              : "储存书库"),
      );
    } else if (label === "总服务台") {
      show(
        "总服务台 · 二层北厅\n西侧为读者服务区，东侧为信息共享空间。沿北厅弧梯可前往三层艺术空间。",
      );
    } else {
      show(
        room.gym
          ? "到一层球场中央按 Q 运球。\n靠近看台座位可坐下。"
          : "走近书架或总服务台按 Q 查看资料。\n靠近座位按 Q 坐下，移动时自动起身。",
      );
    }
  }
  function frame(p: Pose, h: number, now: number) {
    floor = Math.round(h / room.rise);
    label = room.walls.find(
      (w) =>
        w.floor === floor &&
        w.label &&
        Math.abs(p.x - w.x) < w.w / 2 + 2 &&
        Math.abs(p.z - w.z) < w.d / 2 + 2,
    )?.label;
    write(info, name + " · " + (floor + 1) + "F  " + (label || titles[floor]));
    write(byId("interact"), sitting ? "起身 Q" : "互动 Q");
    if (shot) {
      const t = Math.max(0, Math.min(1, (now - shot.time) / 1150));
      room.ball.position.set(
        shot.x + (1 + 3 * t) * Math.sin(shot.yaw),
        0.12 + 1.45 * (1 - t) * Math.abs(Math.cos(2.5 * Math.PI * t)),
        shot.z - (1 + 3 * t) * Math.cos(shot.yaw),
      );
      if (t === 1) shot = undefined;
    }
    return !!shot;
  }
  function close() {
    panel.hidden = byId("venue").hidden = true;
    byId("levels").setAttribute("aria-expanded", "false");
    delete document.body.dataset.venue;
  }
  return {
    room,
    outside,
    spawn,
    guide,
    interact,
    frame,
    close,
    eye(moving: boolean) {
      if (moving) sitting = false;
      return sitting ? 1.12 : 1.65;
    },
  };
}
