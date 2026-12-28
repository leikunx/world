import { roomNumber } from "./room-numbers";
import { appendChengdeFloorNote } from "./chengde-floors";
import {
  beforeStand,
  earlyBend,
  originalPlan,
  edition,
  editionQuery,
  libraryEntryQuery,
  previousGround,
  revisedGround,
} from "./edition";
import type { State } from "./navigation";
import { classAt, schools, walkingWing } from "./school-plan";
import { defaultClass, floorNumber, floorRooms, visitSchool, wingIds } from "./school-walk";
import { topicFor, topics } from "./class-topics";
import { hallEntrances, indoorCourt } from "./hall-directory";
import {
  facultyHall,
  internationalName,
  staffDiningNote,
  studentHall,
  westDining,
} from "./dining-places";
import { platform, courtside } from "./field-plan";
import type { Place } from "./site";
import {
  academicians,
  chuci,
  taibai,
  poem,
  book,
  plaza,
  playground,
  bars,
  shuren,
  ringTrees,
  lions,
  mottoStone,
  historyStone,
  virtueStone,
} from "./cultural-stops";
import { clockPlaqueWalkHref, clockPlaqueLabel } from "./atlas/clock-plaque";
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
      [bars, originalPlan ? "初版场地" : "校友记忆 · 现状待核"],
      [ringTrees, originalPlan ? "原有树列" : earlyBend ? "南弯道两排树" : "沿墙四座树池"],
      [courtside, "参与投篮"],
      [platform, "上下台阶"],
      [hall("gym"), "北门及馆内"],
      [indoorCourt, "馆内投篮"],
      [hall("rostrum"), beforeStand ? "2012 年西直道" : "两侧楼梯"],
    ],
  ],
  ...(revisedGround
    ? [
        ["教学区", [[facultyHall, "学生发展中心一楼 · 楼外定位，入口待核"]]] as [
          string,
          [Place, string][],
        ],
      ]
    : []),
  [
    "生活区",
    [
      [studentHall, "一楼漫游 · 生日角示意"],
      [westDining, revisedGround ? "膳食堂西侧 · 可步行" : "一层餐区 · 推定"],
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
      [shuren, originalPlan ? "初版入口" : "四箴堂 · 游戏场景"],
      [hall("sizhen"), "模拟木刻展廊"],
      ...(edition ? [] : [[hall("arts-front"), "南门广场 · 弧形正门"] as [Place, string]]),
      [hall("arts"), edition ? "约 4 层 · 东西两厅" : "教学通道 · 东西两厅"],
    ],
  ],
];
export function directory(
  root: HTMLElement,
  go: (p: Place, walk: boolean) => void,
  canWalk: boolean,
  st: State,
  route?: string | null,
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
      const { routesFor, tourLabel } = await import("./trails");
      const label = document.createElement("label");
      label.append("场景版本");
      const period = document.createElement("select");
      period.setAttribute("aria-label", "选择路线版本");
      for (const [value, name] of [
        ["", "航拍复原 · 南弯树池"],
        ["ground8", "旧地面对照 · 北院和四箴堂"],
        ["2012", "2012 · 西侧树带与健身台"],
        ["memory", "2016 · 看台与南弯树列"],
        ["plan", "初版模型 · 原始布局"],
      ] as const)
        period.add(new Option(name, value));
      period.value = previousGround ? "ground8" : edition;
      label.append(period);
      let trails: ReturnType<typeof routesFor>;
      const select = document.createElement("select");
      select.setAttribute("aria-label", "选择校园路线");
      function fill(id: string) {
        trails = routesFor(period.value);
        select.replaceChildren(
          ...trails.map((trip) => new Option(trip.id + " · " + trip.title, trip.id)),
        );
        select.value = trails.some((t) => t.id === id) ? id : "R20";
      }
      fill(route ?? "R20");
      const forward = document.createElement("a");
      const reverse = document.createElement("a");
      forward.textContent = "从起点出发";
      reverse.textContent = "反向走";
      const northCourt = document.createElement("a");
      northCourt.textContent = "北院绕行";
      const crossing = "/?route=N014&view=first" + libraryEntryQuery;
      northCourt.href = crossing;
      const northCourtReverse = document.createElement("a");
      northCourtReverse.textContent = "北院返程";
      northCourtReverse.href = crossing + "&reverse=1";
      const description = document.createElement("p");
      const update = () => {
        const trip = trails[select.selectedIndex]!;
        const stops = [...new Set(trip.stops.map((s) => s[3].split(" · ")[0]))];
        const highlights = stops.filter((s): s is string => !!s && !trip.ends.includes(s));
        description.textContent = [trip.ends[0], ...highlights, trip.ends[1]]
          .map((name) => tourLabel(name, !period.value))
          .join(" → ");
        const aroundBeds = !period.value && ["R01", "R02", "R07"].includes(trip.id);
        if (aroundBeds) description.append(" · 沿花池外侧铺地走，在北翼外廊前停靠。");
        northCourt.hidden = northCourtReverse.hidden = Boolean(period.value);
        const query =
          period.value === "ground8" ? "&ground=8" : period.value ? "&edition=" + period.value : "";
        const path =
          "/?route=" +
          trip.id +
          "&view=first" +
          query +
          (!period.value || period.value === "ground8" ? libraryEntryQuery : "");
        forward.href = path;
        reverse.href = path + "&reverse=1";
      };
      period.onchange = () => {
        fill(select.value);
        update();
      };
      select.onchange = update;
      update();
      const hint = document.createElement("small");
      hint.textContent = "年份仅对应运动场。旧地面保留北院原停点和四箴堂八级台阶。各版本分别存档。";
      box.replaceChildren(
        label,
        select,
        forward,
        reverse,
        description,
        northCourt,
        northCourtReverse,
        hint,
      );
    } catch {
      box.textContent = "载入失败，收起后再试。";
      loading = false;
    }
  };
  const compare = document.createElement("section");
  compare.className = "visit-compare";
  compare.innerHTML = `<h3>校园对照</h3><div>
    <a href="/?study=track">田径场航拍</a>
    <a href="/?study=bars${editionQuery}">西南单双杠</a>
    <a href="/?study=bars&spot=film&edition=2012">2012 校庆镜头</a>
    <a href="/?study=track&edition=2012">2012 年西侧树带</a>
    <a href="/?study=track&edition=memory">早期南弯道</a>
    <a href="/?study=shuren${editionQuery}">四箴堂 · 模拟门廊</a>
    <a href="${clockPlaqueWalkHref}">${clockPlaqueLabel(edition)}</a>
    <a href="/?study=lake${editionQuery}">院士墙与湖畔</a>
    <a href="/?study=grove${editionQuery}">北池与书香路林带</a>
  </div><p>切换版本看同一地点的变化，点「走进画面」即可到达。</p>`;
  root.prepend(walks, compare);
  const building = root.querySelector<HTMLSelectElement>("#visit-wing")!;
  const floor = root.querySelector<HTMLSelectElement>("#visit-floor")!;
  schools.forEach((wing, i) => {
    const id = wingIds[i];
    building.add(new Option(id === "international" ? internationalName : wing.name, id));
  });
  const topic = root.querySelector<HTMLSelectElement>("#visit-topic")!;
  const levelNote = root.querySelector<HTMLParagraphElement>("#level-note")!;
  const here = st.flying ? undefined : walkingWing(st.x, st.z, st.rise);
  const visiting = here && classAt(here, st.x, st.z, st.rise);
  const showRoom = () => {
    const wing = schools[building.selectedIndex]!;
    const name = roomNumber(wing, +floor.value, topic.selectedIndex);
    if (wing.name.startsWith("成德楼")) {
      levelNote.textContent = name ? name + " · 门牌所属楼翼及同层位置为漫游推定。" : "";
      appendChengdeFloorNote(levelNote);
      return;
    }
    const posted = name ? name + " · 同层门序为漫游推定。" : "";
    levelNote.textContent = posted + "沿楼梯到半层平台后转身继续上楼。室内布局为漫游推定。";
    if (revisedGround && building.value === "international") levelNote.append(staffDiningNote);
  };
  topic.onchange = showRoom;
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
    showRoom();
  };
  const change = () => {
    const p = schools[building.selectedIndex]!;
    const level = floor.value || (here ? String(floorNumber(st.rise)) : "1");
    floor.replaceChildren();
    for (let i = 1; i <= p.n; i++) floor.add(new Option(i + " 层", String(i)));
    if (level && +level <= p.n) floor.value = level;
    setTopics();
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
