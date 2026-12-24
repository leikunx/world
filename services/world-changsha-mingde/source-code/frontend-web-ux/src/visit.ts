import type { State } from "./navigation";
import { classAt, schools, walkingWing } from "./school-plan";
import { defaultClass, floorNumber, floorRooms, visitSchool, wingIds } from "./school-walk";
import { topicFor, topics } from "./class-topics";
import { hallEntrances, indoorCourt } from "./hall-directory";
import { studentHall, facultyHall } from "./dining-places";
import { platform, courtside } from "./field-plan";
import { diningLevels, type Place } from "./site";
import {
  academicians,
  chuci,
  taibai,
  poem,
  book,
  plaza,
  playground,
  lions,
  mottoStone,
  historyStone,
  virtueStone,
} from "./cultural-stops";
import "./visit.css";

const hall = (id: string) => hallEntrances.find((p) => p.id === "hall-" + id)!;

// Floor labels describe the reconstruction. Evidence on an individual room
// is not evidence for a complete storey or the position of the stairwell.
const groups: [string, [Place, string][]][] = [
  [
    "校园风景",
    [
      [academicians, "院士摇篮 · 题石"],
      [chuci, "双檐 · 楹联"],
      [taibai, "过桥看湖"],
      [plaza, "广场中轴"],
      [lions, "东门两侧"],
      [book, "毛笔与开卷"],
      [poem, "宿舍东墙"],
      [playground, "田径场南侧"],
    ],
  ],
  [
    "前坪题石 · 位置推定",
    [
      [mottoStone, "坚苦真诚"],
      [historyStone, "钟楼右侧"],
      [virtueStone, "钟楼左侧"],
    ],
  ],
  [
    "运动区",
    [
      [courtside, "参与投篮"],
      [platform, "上下台阶"],
      [hall("gym"), "北门及馆内"],
      [indoorCourt, "馆内投篮"],
      [hall("rostrum"), "两侧楼梯"],
    ],
  ],
  [
    "生活区",
    [
      [studentHall, `${diningLevels} 层 · 首层生日角`],
      [facultyHall, "一层餐区 · 推定"],
      ...["north", "middle", "south"].map(
        (id) => [hall("dorm-" + id), "6 层 · 首层走廊"] as [Place, string],
      ),
      [hall("faculty"), "按 6 层建模 · 首层走廊"],
    ],
  ],
  [
    "东广场和艺术馆",
    [
      [hall("library"), "5 层 · 首层阅览区"],
      [hall("sizhen"), "约 5 层 · 展廊"],
      [hall("arts"), "约 4 层 · 东西两厅"],
    ],
  ],
];
export function directory(
  root: HTMLElement,
  go: (p: Place, walk: boolean) => void,
  canWalk: boolean,
  st: State,
) {
  root.innerHTML =
    '<section><h3>教学楼</h3><div class="visit-rows"><select id="visit-wing" aria-label="教学楼翼"></select><select id="visit-floor" aria-label="选择楼层"></select><select id="visit-topic" aria-label="选择本层课题"></select><button id="visit-stairs">楼梯口</button><button id="visit-room">进教室</button></div><p id="level-note"></p></section>';
  const modes = document.createElement("div");
  modes.className = "visit-modes";
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", "到达方式");
  modes.innerHTML =
    '<button type="button" aria-pressed="true">直接前往</button><button type="button" aria-pressed="false">步行带路</button>';
  const [jump, guide] = modes.querySelectorAll("button");
  let walk = false;
  function choose(onFoot: boolean) {
    walk = onFoot;
    jump!.setAttribute("aria-pressed", String(!walk));
    guide!.setAttribute("aria-pressed", String(walk));
  }
  jump!.onclick = () => choose(false);
  guide!.onclick = () => choose(true);
  if (canWalk) root.prepend(modes);
  const walks = document.createElement("details");
  walks.className = "visit-trails";
  walks.innerHTML = "<summary>校园路线 · 选择起点与方向</summary>";
  let loading = false;
  walks.ontoggle = async () => {
    if (!walks.open || loading) return;
    loading = true;
    walks.querySelector("div")?.remove();
    const box = document.createElement("div");
    box.textContent = "正在展开路线…";
    walks.append(box);
    try {
      const { trails } = await import("./trails");
      const select = document.createElement("select");
      select.setAttribute("aria-label", "选择校园路线");
      for (const trip of trails) select.add(new Option(trip.id + " · " + trip.title, trip.id));
      select.value = "R20";
      const forward = document.createElement("a");
      const reverse = document.createElement("a");
      forward.textContent = "从起点出发";
      reverse.textContent = "反向走";
      const description = document.createElement("p");
      const update = () => {
        const trip = trails[select.selectedIndex]!;
        const stops = [...new Set(trip.stops.map((s) => s[3].split(" · ")[0]))];
        const highlights = stops.filter((s) => s && !trip.ends.includes(s));
        description.textContent = [trip.ends[0], ...highlights, trip.ends[1]].join(" → ");
        forward.href = "/?route=" + trip.id + "&view=first";
        reverse.href = forward.href + "&reverse=1";
      };
      select.onchange = update;
      update();
      box.replaceChildren(select, forward, reverse, description);
    } catch {
      box.textContent = "载入失败，收起后再试。";
      loading = false;
    }
  };
  root.prepend(walks);
  const building = root.querySelector<HTMLSelectElement>("#visit-wing")!;
  const floor = root.querySelector<HTMLSelectElement>("#visit-floor")!;
  schools.forEach((wing, i) => building.add(new Option(wing.name, wingIds[i])));
  const topic = root.querySelector<HTMLSelectElement>("#visit-topic")!;
  const here = st.flying ? undefined : walkingWing(st.x, st.z, st.rise);
  const visiting = here && classAt(here, st.x, st.z, st.rise);
  const setTopics = () => {
    const wing = schools[building.selectedIndex]!;
    const rooms = floorRooms(wing, +floor.value);
    const chosen =
      visiting && rooms.includes(visiting) ? visiting : defaultClass(wing, +floor.value);
    topic.replaceChildren();
    for (const [i, room] of rooms.entries()) {
      const { subject, title } = topics[topicFor(room)];
      topic.add(new Option(subject + " · " + title, String(i + 1), false, room === chosen));
    }
  };
  const change = () => {
    const p = schools[building.selectedIndex]!;
    const level = floor.value || (here ? String(floorNumber(st.rise)) : "1");
    floor.replaceChildren();
    for (let i = 1; i <= p.n; i++) floor.add(new Option(i + " 层", String(i)));
    if (level && +level <= p.n) floor.value = level;
    setTopics();
    root.querySelector("#level-note")!.textContent = p.name.startsWith("成德")
      ? "考场公告另列六楼 C602、C603。所属楼翼和楼梯位置待核，目前可漫游五层。"
      : "沿楼梯走到半层平台，转身后上另一段。室内梯间位置和房间布置为漫游推定。";
  };
  building.value = here ? wingIds[here.index]! : "lecheng-middle";
  floor.onchange = setTopics;
  building.onchange = change;
  change();
  for (const [button, id] of [
    ["#visit-stairs", "stairs"],
    ["#visit-room", "classroom"],
  ] as const)
    root.querySelector<HTMLButtonElement>(button)!.onclick = () => {
      const place = visitSchool(id, +floor.value, building.value, +topic.value)!;
      if (walk) place.name = floor.value + " 层" + place.name;
      go(place, walk);
    };
  for (const [title, entries] of groups) {
    const group = document.createElement("section");
    const header = document.createElement("h3");
    header.textContent = title;
    const tiles = document.createElement("div");
    tiles.className = "visit-tiles";
    for (const [place, caption] of entries) {
      const button = document.createElement("button");
      button.dataset.entry = place.id;
      button.textContent = place.name;
      const info = document.createElement("small");
      info.textContent = caption;
      button.append(info);
      button.title = place.note;
      button.onclick = () => go(place, walk);
      tiles.append(button);
    }
    group.append(header, tiles);
    root.append(group);
  }
  const note = document.createElement("p");
  note.textContent =
    "三栋学生宿舍均有六层记录。教师公寓按六层设计说明建模，另有四层教职工休息楼的记录，是否同楼待核。生活区与场馆内未核实的楼梯暂未开放。";
  root.append(note);
}
