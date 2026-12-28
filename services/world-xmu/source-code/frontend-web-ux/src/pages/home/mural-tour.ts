import type { PerspectiveCamera } from "three";
import type { GuidedScene } from "./scene-guide";
import { dragonBoat, murals, type Mural } from "./mural-catalog";
import { boreLength, borePoint, boreRadius, boreStation, muralY, wallPoint } from "./mural-space";
import { muralPhotoFrame, type MuralFrameBounds } from "./mural-photo-frame";
import { tunnelStoryFor } from "./tunnel-stories";

const area = "芙蓉隧道";
const detail = (work: Mural) => {
  const distance = 4.65;
  const fov = (360 / Math.PI) * Math.atan(Math.max(3.63, work.width * 0.87) / (distance * 2));
  return [
    ...borePoint(work.station, work.side * (4 - distance), muralY),
    ...borePoint(work.station, work.side * 4, muralY),
    fov,
    0,
  ] as const;
};

const along = (station: number, look: number, right: number) =>
  [
    ...borePoint(station, -right * 0.34, 1.61),
    ...borePoint(station + look, right, 1.42),
    68,
    0,
  ] as const;

const middle = boreLength / 2;
const route = [
  {
    name: "往海韵园",
    building: "中段 · 右手边",
    note: "从芙蓉餐厅往海韵园走，鼓手和一队红衣划手就在右侧。",
    lens: along(middle - 7.4, 8.4, 1.5),
  },
  {
    name: "回芙蓉餐厅",
    building: "中段 · 左手边",
    note: "背对海韵园，龙舟在左边。画里的龙头仍然朝向芙蓉餐厅。",
    lens: along(middle + 7.4, -8.4, 1.5),
  },
  {
    name: "芙蓉餐厅一端",
    building: "西口 · 往海韵园",
    note: "看左侧拱肋后的黑色大门。校报曾记下它与西口相距约 30 米。",
    lens: along(22.2, 9, -1.2),
  },
  {
    name: "海韵园一端",
    building: "东口 · 往芙蓉餐厅",
    note: "从东口回看整条隧道。地面有双向标线，顶部有照明和管线。",
    lens: along(boreLength - 4, -18, 0),
  },
];
const works = [dragonBoat, ...murals.filter((m) => m !== dragonBoat)];
const frontViews = works.map(detail);
export const muralFocus = (angle: number) => works[angle]?.number ?? 0;
export const muralStory = (angle: number) => tunnelStoryFor(muralFocus(angle));

export type MuralOffset = -1 | 0 | 1;
export const muralOffset = (value?: string): MuralOffset =>
  value === "-1" ? -1 : value === "1" ? 1 : 0;

function viewingStation(work: Mural, offset: MuralOffset) {
  // When facing a wall, screen right is toward the canteen on the right wall.
  return Math.min(
    boreLength - 1.5,
    Math.max(1.5, work.station - offset * work.side * (work.width / 2 + 0.65)),
  );
}

export function muralWalkPose(angle: number, offset: MuralOffset = 0) {
  const work = works[angle];
  if (!work) return;
  const [x, y, z] = borePoint(viewingStation(work, offset), -work.side * 2.4, 1.7);
  const [tx, ty, tz] = wallPoint(work, 0.5, muralY);
  const yaw = Math.atan2(tx - x, z - tz);
  const pitch = Math.atan2(y - ty, Math.hypot(tx - x, tz - z));
  return [{ x, z }, yaw, pitch] as const;
}

export function nearbyMuralAngle(x: number, z: number, yaw?: number) {
  const station = boreStation(x, z);
  if (station < 0 || station > boreLength) return;
  const [cx, , cz] = borePoint(station, 0, 0);
  const right = Math.sign(z - cz) * Math.hypot(x - cx, z - cz);
  if (Math.abs(right) >= 4) return;
  let angle: number | undefined;
  let facingAngle: number | undefined;
  let closest = 9 ** 2;
  let facingDistance = closest;
  const forwardX = yaw === undefined ? 0 : Math.sin(yaw);
  const forwardZ = yaw === undefined ? 0 : -Math.cos(yaw);
  for (const [index, work] of works.entries()) {
    const distance = (work.station - station) ** 2 + (work.side * 4 - right) ** 2;
    if (distance < facingDistance && yaw !== undefined) {
      const [tx, , tz] = borePoint(work.station, work.side * 4, 0);
      if ((tx - x) * forwardX + (tz - z) * forwardZ > 0.5 * Math.sqrt(distance)) {
        facingDistance = distance;
        facingAngle = index;
      }
    }
    if (distance < closest) {
      closest = distance;
      angle = index;
    }
  }
  return facingAngle ?? angle;
}

export function frameMural(
  camera: PerspectiveCamera,
  angle: number,
  bounds: MuralFrameBounds,
  offset: MuralOffset = 0,
) {
  const work = works[angle];
  if (!work) return false;
  const aspect = Math.max(1, bounds.width) / Math.max(1, bounds.height);
  const inset = 4 - boreRadius(muralY + work.height / 2) + 0.013;
  const minimumDistance = work.width / (2 * 0.94 * Math.tan((49 * Math.PI) / 180) * aspect) + inset;
  const distance = Math.min(6.55, Math.max(4.65, minimumDistance));
  muralPhotoFrame(
    camera,
    work,
    borePoint(viewingStation(work, offset), work.side * (4 - distance), muralY),
    frontViews[angle]![6],
    bounds,
  );
  return true;
}

export const muralTour: GuidedScene = {
  id: "furong-murals",
  name: "芙蓉隧道 · 百幅墙绘",
  area,
  aliases: ["厦大龙舟队", "芙蓉隧道墙绘"],
  fitPortrait: true,
  note: "历年实拍复原，画作里程为估算。",
  views: [...frontViews, ...route.map((stop) => stop.lens)],
  chapters: [
    ...works.map((work, walk) => ({
      name: work.title,
      building:
        work === dragonBoat
          ? "隧道中段 · 往海韵园右侧"
          : "往海韵园" +
            (work.side > 0 ? "右侧" : "左侧") +
            " · 约 " +
            Math.round(work.station) +
            " 米",
      note:
        work === dragonBoat
          ? "鼓槌扬起，红金色龙头冲出浪花。沿右侧读下去，“我们在一起，全力以赴”。"
          : "芙蓉隧道历年墙绘 · 依据实拍复原，位置为估算。",
      span: work.width * 1.16,
      walk,
    })),
    ...route.map(({ name, building, note }, i) => ({
      name,
      building,
      note,
      walk: works.length + i,
    })),
  ],
};

// The four direction checks are reachable directly, without 100 button presses.
export function muralPicker(panel: HTMLElement, select: (index: number) => void) {
  const picker = document.createElement("select");
  picker.id = "muralPicker";
  picker.setAttribute("aria-label", "选墙绘或行进方向");
  const group = (label: string) => {
    const section = document.createElement("optgroup");
    section.label = label;
    picker.append(section);
    return section;
  };
  const stops = group("隧道两端与中段");
  route.forEach(({ name }, i) => stops.append(new Option(name, String(i + works.length))));
  const paintings = group("历年墙绘 · 100 幅 · 位置估算");
  works.forEach(({ title }, i) =>
    paintings.append(new Option(String(i + 1).padStart(3, "0") + "　" + title, String(i))),
  );
  picker.onchange = () => select(Number(picker.value));
  panel.append(picker);
  return picker;
}
