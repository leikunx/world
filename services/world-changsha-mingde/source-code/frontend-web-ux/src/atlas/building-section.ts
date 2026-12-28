import { edition as comparisonEdition, editionQuery, revisedGround } from "../edition";
import {
  birthdayEvidenceNote,
  birthdayWalkNote,
  staffDiningNote,
  westDining,
} from "../dining-places";
import { appendChengdeFloorNote, chengdeFloorNote } from "../chengde-floors";
import {
  diningLevels,
  boundary,
  inside,
  libraryFloors,
  pond,
  survey,
  theta,
  type Footprint,
} from "../site";
import { buildings, type Landmark } from "./catalog";
import { sizhenExhibitNote } from "../hall-interpretation";
import measurements from "../../../../data/survey/field-measurements.json";

type FloorGuide = {
  storeys: number;
  opened: number;
  note: string;
  entries: [label: string, place: string][];
};
const classroom = (wing: string) => "stairs&wing=" + wing;

// The count in the drawing describes the explorable model. Equipment lofts,
// roofs and stands do not imply a walkable floor or an identified stairwell.
export const floorGuides: Record<string, FloorGuide> = {
  clock: {
    storeys: 5,
    opened: 5,
    note: "考场公告列到五楼。三翼都可沿模拟折返楼梯上下，梯间位置待核。",
    entries: [
      ["北翼", classroom("lecheng-north")],
      ["中翼", classroom("lecheng-middle")],
      ["南翼", classroom("lecheng-south")],
    ],
  },
  chengde: {
    storeys: 5,
    opened: 5,
    note: chengdeFloorNote,
    entries: [
      ["北翼", classroom("chengde-north")],
      ["南翼", classroom("chengde-south")],
    ],
  },
  dacai: {
    storeys: 5,
    opened: 5,
    note: "考点图在此标科学馆。五层都有教室，室内梯间按漫游需要布置。",
    entries: [["楼梯口", classroom("dacai")]],
  },
  international: {
    storeys: 5,
    opened: 5,
    note: revisedGround
      ? staffDiningNote + "现有教学空间与梯间为漫游示意。"
      : "楼名沿用地图。室内梯间为模拟，楼南地图阶道位于室外。",
    entries: [
      ["楼梯口", classroom("international")],
      ...(revisedGround ? [["教师食堂 · 楼外定位", "staff-dining"] as [string, string]] : []),
    ],
  },
  library: {
    storeys: 5,
    opened: 1,
    note:
      "校方资料记载，" +
      libraryFloors.map(([, floor, rooms]) => floor + "有" + rooms).join("，") +
      "。2026 年教学开放日，一楼南阅览室曾举办 VR 体验活动。游戏仅开放首层模拟阅览区。北阅览室的现状入口、南阅览室的常设布置和馆内动线待核。",
    entries: [["首层模拟阅览区", "hall-library"]],
  },
  sizhen: {
    storeys: 5,
    opened: 1,
    note: "四箴堂设有一楼会议室，楼层数按设计估算。" + sizhenExhibitNote,
    entries: [["模拟木刻展廊", "hall-sizhen"]],
  },
  arts: {
    storeys: 4,
    opened: 1,
    note: "设计资料列四层。弧形石阶和侧坡通向同一门厅，连通东西两厅。",
    entries: comparisonEdition
      ? [["艺术馆入口", "hall-arts"]]
      : [
          ["广场正门", "hall-arts-front"],
          ["教学侧入口", "hall-arts"],
        ],
  },
  gym: {
    storeys: 0,
    opened: 1,
    note: "设计资料合计三层，含体育场看台。馆内独立层数待核。北阶通向门厅和运动场地。",
    entries: [
      ["体育馆北门", "hall-gym"],
      ["馆内投篮", "gym-court"],
      ["室外石阶", "terrace"],
    ],
  },
  podium: {
    storeys: 0,
    opened: 1,
    note: "西看台两侧台阶可到主席台。白模表示台座，遥感像元可能包含上方雨篷。",
    entries: [["主席台双梯", "hall-rostrum"]],
  },
  dorm: {
    storeys: 6,
    opened: 1,
    note: "施工资料与地图均支持三栋各六层。可走首层公共过道，楼梯位置待核。",
    entries: [
      ["北楼", "hall-dorm-north"],
      ["中楼", "hall-dorm-middle"],
      ["南楼", "hall-dorm-south"],
    ],
  },
  staff: {
    storeys: 6,
    opened: 1,
    note: "设计说明写教师公寓六层，工程资料另列教职工休息楼四层。是否同楼待核，可走首层。",
    entries: [["公寓门厅", "hall-faculty"]],
  },
  dining: {
    storeys: diningLevels,
    opened: 1,
    note:
      "一楼大众套餐，二楼粉面、包点和盖码饭，三楼称重自助。" +
      birthdayWalkNote +
      birthdayEvidenceNote +
      (revisedGround ? "西侧餐区为漫游示意。" : "教师餐区位置为推定。"),
    entries: [
      ["学生食堂", "student-dining"],
      [westDining.name, westDining.id],
      ["窗边生日角", "birthday"],
      ["沿廊去食堂", "covered-walk"],
    ],
  },
};
export function inspectBuilding(
  canvas: HTMLCanvasElement,
  report: HTMLElement,
  notes: HTMLElement,
  selector: HTMLSelectElement,
  selected?: Landmark,
) {
  const ctx = canvas.getContext("2d")!;
  const records = measurements.buildings;
  selector.replaceChildren(...buildings.map((b) => new Option(b.place.name, b.place.id)));
  selector.value = selected && floorGuides[selected.place.id] ? selected.place.id : "clock";
  const render = () => {
    const b = buildings[selector.selectedIndex]!;
    const data = records[b.osm as keyof typeof records];
    const guide = floorGuides[b.place.id]!;
    const median = data.cnQuartiles[1]!;
    const label = guide.storeys
      ? "模型 " + guide.storeys + " 层"
      : b.place.id === "gym"
        ? "大跨场馆"
        : "看台平台";
    ctx.resetTransform();
    ctx.fillStyle = "#e6eee7";
    ctx.fillRect(0, 0, 840, 564);
    ctx.save();
    ctx.translate(278, 283);
    ctx.rotate(theta);
    ctx.scale(1.38, 1.38);
    function paint(p: Footprint, color: string) {
      ctx.beginPath();
      for (const [x, z] of p) ctx.lineTo(x, z);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = "#3358586b";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    paint(boundary, "#fcfaf1");
    paint(pond, "#8bbac7");
    for (const f of survey) if (f.id === "470178157" || f.id === "470178155") paint(f.p, "#d1e2cc");
    for (const v of buildings) if (v !== b) paint(v.outline!, "#98b5af");
    paint(b.outline!, "#bc563b");
    const inverse = ctx.getTransform().inverse();
    ctx.restore();
    ctx.textAlign = "left";
    ctx.font = "bold 25px system-ui";
    ctx.fillStyle = "#254e51";
    ctx.fillText("↑ 北", 26, 45);
    ctx.fillStyle = "#f9faf3";
    ctx.beginPath();
    ctx.roundRect(554, 25, 262, 514, 22);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#1c3e49";
    ctx.font = "bold 31px system-ui";
    ctx.fillText(b.place.name, 685, 84, 238);
    ctx.font = "26px system-ui";
    ctx.fillText(label, 685, 126);
    // Storeys show access only. The height estimate is an independent raster statistic.
    const count = guide.storeys || 1,
      step = Math.min(45, 246 / count);
    // Draw and hit-test the same shape, including its rounded corners. The
    // four-pixel gutter between storeys must never select the floor above.
    const rows = Array.from({ length: count }, (_, i) => {
      const y = 396 - (i + 1) * step;
      const shape = new Path2D();
      shape.roundRect(586, y, 197, step - 4, 6);
      return { y, shape };
    });
    const drawFloor = (i: number, selected: boolean) => {
      const { y, shape } = rows[i]!;
      ctx.fillStyle = selected ? "#a3422e" : i < guide.opened ? "#21675d" : "#dfe7df";
      ctx.fill(shape);
      ctx.fillStyle = i < guide.opened ? "#fff" : "#455c60";
      ctx.font = "bold 23px system-ui";
      ctx.fillText(
        guide.storeys
          ? i + 1 + "F     " + (selected ? "已选择" : i < guide.opened ? "可漫游" : "外观")
          : b.place.id === "gym"
            ? "球场可进"
            : "平台可达",
        685,
        y + 29,
      );
    };
    ctx.fillStyle = "#37555a";
    ctx.font = "25px system-ui";
    ctx.fillText("遥感估高", 685, 446);
    ctx.font = "bold 34px system-ui";
    ctx.fillText("约 " + median.toFixed(1) + " 米", 685, 496);
    canvas.setAttribute("aria-label", b.place.name + "，" + label + "。" + guide.note);
    report.replaceChildren();
    const title = document.createElement("strong"),
      note = document.createElement("span"),
      links = document.createElement("span");
    title.textContent = b.place.name + " · " + label;
    if (b.place.id === "chengde") appendChengdeFloorNote(note);
    else note.textContent = guide.note;
    if (b.place.id === "dining") note.id = "dining-floor-note";
    links.className = "floor-links";
    report.append(title);
    if (b.place.id !== "chengde") report.append(note);
    const choices: HTMLButtonElement[] = [];
    const multipleStairs =
      guide.entries.filter(([, query]) => query.startsWith("stairs&")).length > 1;
    // Only the teaching wings have simulated cross-floor routes. Do not
    // turn known storey counts into unverified upper-storey entrances.
    const chooseFloor = (level: number) => {
      for (let i = 0; i < count; i++) {
        const current = choices.length > 0 && i + 1 === level;
        choices[i]?.setAttribute("aria-pressed", String(current));
        drawFloor(i, current);
      }
      links.replaceChildren();
      for (const [caption, query] of guide.entries) {
        const stairs = query.startsWith("stairs&");
        if (!stairs && level !== 1) continue;
        const wing = stairs && multipleStairs;
        const a = document.createElement("a");
        a.href = "/?place=" + query + (level === 1 ? "" : "&floor=" + level) + editionQuery;
        a.textContent = caption + (wing ? "楼梯" : "") + " ↗";
        if (query === "birthday" || query === "covered-walk")
          a.setAttribute("aria-describedby", note.id);
        if (stairs && choices.length)
          a.setAttribute(
            "aria-label",
            b.place.name + (wing ? caption : "") + " " + level + " 层楼梯口",
          );
        links.append(a);
      }
    };
    if (guide.opened > 1) {
      const levels = document.createElement("span");
      levels.className = "floor-choices";
      levels.setAttribute("role", "group");
      levels.setAttribute("aria-label", "选择漫游楼层");
      for (let n = 1; n <= guide.opened; n++) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = n + " 层";
        button.onclick = () => chooseFloor(n);
        choices.push(button);
        levels.append(button);
      }
      report.append(levels);
    }
    report.append(links);
    // Present in-world destinations before links to the published exam notices.
    if (b.place.id === "chengde") report.append(note);
    chooseFloor(1);
    notes.innerHTML =
      '点图中楼块或选择楼名。楼高为 <a href="https://doi.org/10.5281/zenodo.7923866" target="_blank" rel="noreferrer">CNBH 2020</a> 在楼座内 ' +
      data.cnCount +
      " 个像元的中位数。楼层另按资料建模，未核实的室内楼梯不作实地指引。© OpenStreetMap 贡献者 · Wu / CC BY 4.0";
    canvas.onclick = (e) => {
      const rect = canvas.getBoundingClientRect();
      const pixel = new DOMPoint(
        ((e.clientX - rect.left) * 840) / rect.width,
        ((e.clientY - rect.top) * 564) / rect.height,
      );
      if (pixel.x >= 554) {
        const i = rows.findIndex(({ shape }) => ctx.isPointInPath(shape, pixel.x, pixel.y));
        choices[i]?.click();
        return;
      }
      const point = pixel.matrixTransform(inverse);
      const match = buildings.find((v) => inside(point.x, point.y, v.outline!));
      if (match) {
        selector.value = match.place.id;
        render();
      }
    };
  };
  selector.onchange = render;
  render();
}
