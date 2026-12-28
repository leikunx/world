import type { Game, WalkTarget } from "./game";
import { haiyunEastStop, haiyunEastStops, type HaiyunEastId } from "./haiyun-east-stops";

type Facade = readonly [code: string, displayName: string, hint: string];

// Titles use visible neighbors and relative position within the game scene.
// The old survey IDs remain available in search and reference details.
const facades = {
  E01: [
    "P576",
    "街区北端 · 南侧平檐楼外",
    "在街区北端绕过横楼西端，向南走到平雨棚和台阶所在的一侧。",
  ],
  E02: [
    "P577",
    "北段内侧 · 深玻璃横楼外",
    "沿北端横楼继续向南，绕过下一栋横楼西端，看南侧深玻璃和短阶。",
  ],
  E03: ["P578", "窄草地北侧 · 低台阶楼外", "站到两栋横楼之间的窄草地，朝北看低台阶与深色挑檐。"],
  E04: ["P579", "围合院北边 · 长楼外", "从围合院朝北看临院台阶。东端的细缝连向东边短楼。"],
  E05: ["P580", "围合院东转角 · 短楼外", "从院边向东绕过短楼西端，转向南侧台阶。"],
  E06: ["P581", "窄巷北口 · 横楼外", "从横楼西端绕到南侧台阶。背向门阶可辨两栋长楼之间的窄巷。"],
  E07: ["P582", "窄巷南口 · 西侧长楼外", "沿两栋长楼之间的窄巷向南走到头，转向西边长楼的短阶。"],
  E08: [
    "P583",
    "窄巷南口 · 东侧长楼外",
    "沿两栋长楼之间的窄巷向南走到头，再绕到东边长楼短阶。外侧是开阔地。",
  ],
  E09: ["P584", "三角院北沿 · 低阶楼外", "从西侧两楼间隙进入三角院，朝北边横楼的低阶走。"],
  E10: ["P585", "三角院西沿 · 长楼南端外", "在三角院西边沿窄长楼走到南端，台阶在短边。"],
  E11: [
    "P586",
    "三角院东尖角外 · 斜楼台阶",
    "从三角院的东尖角穿到外侧，再沿斜楼绕向南面的深色门厅。",
  ],
  E12: [
    "P587",
    "斜巷北侧 · 长楼外",
    "从三角院外沿往南，给短边转角留些距离，再从斜巷外侧走到北边长楼的台阶。",
  ],
  E13: [
    "P588",
    "斜巷南侧 · 暗檐楼外",
    "从平行楼之间向西南绕出，沿南边楼外侧回转，找暗色玻璃上方的挑檐。",
  ],
  E14: ["P589", "南段长楼 · 西南侧台阶", "从南排小楼向北折回，沿斜长楼的西南外侧找台阶。"],
  E15: ["P590", "东南岔路 · 短楼台阶外", "沿东南的岔路走近短楼，可看见面向岔路的短阶和灰玻璃。"],
  E31: ["P606", "南排西端 · 红檐楼外", "从西边弯路沿草地绕到南排西端的红褐雨棚下。"],
  E32: [
    "P607",
    "南排偏西 · 平顶楼外",
    "从西端沿南边往东到下一栋。由北侧辨认时，墙上近看有四跨窗。",
  ],
  E33: ["P608", "南排偏东 · 坡顶楼外", "沿南排靠东一侧找有坡顶的楼，台阶在南侧红褐雨棚下。"],
  E34: [
    "P609",
    "南排东端 · 坡脚楼外",
    "沿南侧走到小楼一排的东端，楼脚旁有草坡。由北侧回来可见石质墙脚。",
  ],
} satisfies Record<HaiyunEastId, Facade>;

const descriptions = new Map(
  haiyunEastStops.map(({ id, key }) => {
    const [code, displayName, hint] = facades[id];
    return [
      key,
      {
        key,
        id,
        code,
        displayName,
        aliases: [id, code, `海韵街区 · ${id}`, `海韵街区${id}`],
        access: { label: "台阶外 · 楼外会合", hint: hint + " 游戏楼外参照，实地楼名与通行待核。" },
      },
    ] as const;
  }),
);

export function haiyunEastDescription(key?: string) {
  const stop = key && haiyunEastStop(key);
  return stop ? descriptions.get(stop.key) : undefined;
}

export function haiyunEastApproach(key: string) {
  const stop = haiyunEastStop(key);
  if (!stop) return;
  return {
    walk: [stop.walk.x, stop.walk.z] as [number, number],
    look: [stop.door.x, stop.door.z] as [number, number],
    pitch: stop.pitch,
  };
}

export function haiyunEastTarget(key: string): WalkTarget | undefined {
  const description = haiyunEastDescription(key);
  const stop = haiyunEastStop(key);
  if (!description || !stop) return;
  return {
    ...stop.walk,
    key,
    name: description.displayName,
    lookAt: stop.door,
    pitch: stop.pitch,
    surface: "ground",
    reference: { label: description.displayName, hint: description.access.hint },
  };
}

export function haiyunEastLocationAt(game: Game) {
  const { x, z } = game.player;
  if (x < 1135 || x > 1360 || z < 310 || z > 545) return;
  if (!game.walkingOnGround || game.underground || game.footSupport?.floor) return;
  if (game.loadedAt && !game.loadedAt(game.player)) return;
  for (const { key, door, walk, yaw, width } of haiyunEastStops) {
    const dx = x - door.x;
    const dz = z - door.z;
    if (Math.abs(dx) > 8 || Math.abs(dz) > 8) continue;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const outward = dx * sin + dz * cos;
    const across = dx * cos - dz * sin;
    if (outward < 0.35 || outward > 6.5 || Math.abs(across) > width / 2 + 0.55) continue;
    if (game.loadedAt && !game.loadedAt(walk)) continue;
    const gap = Math.hypot(walk.x - x, walk.z - z);
    const steps = Math.max(1, Math.ceil(gap / 0.4));
    let clear = true;
    for (let i = 0; i <= steps; i++) {
      const u = x + ((walk.x - x) * i) / steps;
      const v = z + ((walk.z - z) * i) / steps;
      if (game.solid(u, v, 0.34) || game.touchesCar(u, v)) {
        clear = false;
        break;
      }
    }
    if (clear) {
      const description = descriptions.get(key)!;
      return { key, name: description.displayName, hint: description.access.hint };
    }
  }
}

export function haiyunEastDirectionNote(key: string) {
  if (key === "osm-693346278")
    return "从游戏弯道往东南走，西侧楼外可辨砖红墙、灰横梁与窗下矮灌木。楼名及入口待核。";
  if (key === "osm-693346279")
    return "在游戏弯道东南侧，沿砖红墙往南走，可在浅色面砖与深色墙脚的折角外观察。楼名及入口待核。";
}
