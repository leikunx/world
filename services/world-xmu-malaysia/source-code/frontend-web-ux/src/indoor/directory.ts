// Public floor directory and the library's three schematic plans. Room numbers
// identify services, not coordinates. Source versions are in not-code/楼层导览.md.
export type Building = "A3" | "A2" | "B1";
export type Stop = {
  building: Building;
  floor: string;
  code: string;
  name: string;
  en: string;
  note: string;
  mark?: string;
};

export const buildings = { A3: "百姓大楼", B1: "学生活动中心", A2: "李深静楼" };
export const destination = (building: Building) => (building === "B1" ? "activity" : building);

// Each library mark refers only to its own floor's key. A physical
// room number is left blank where the university lists only a level.
function floor(
  building: Building,
  level: string,
  entries: [string, string, string, string, string?][],
): Stop[] {
  return entries.map(([code, name, en, note, mark]) => ({
    building,
    floor: level,
    code,
    name,
    en,
    note,
    mark,
  }));
}
export const directory: Stop[] = [
  ...floor("A3", "G", [
    ["G01", "招生办公室", "Student Recruitment", "同层有 ZUS Coffee。学生活动中心另设 B1-G10。"],
    ["", "ZUS Coffee", "Coffee shop", "在百姓大楼地面层，与招生办公室同层。"],
  ]),
  ...floor("A3", "1", [
    ["103", "信息技术办公室", "IT Office", "位于服务台一侧。B1-G09 另设 IT 办公室。", "A"],
    [
      "",
      "图书馆信息技术服务台",
      "IT Helpdesk",
      "在平面图入口右侧，位于入口和 IT 办公室之间，旁边可打印。",
      "B",
    ],
    ["", "自助服务区", "Self Service Commons", "入口另一侧，靠近通往二层的侧梯。", "D"],
    ["", "创新空间卫生间入口", "Restroom", "在培训室与创客空间之间。", "J"],
  ]),
  ...floor("A3", "2", [
    ["", "借还服务台", "Circulation Counter", "中央圆梯一侧，斜对面是新书区。", "D"],
    ["", "新书区", "Current Books", "在中央圆梯旁，斜对借还服务台。", "C"],
    ["", "艺术藏书区", "Art Books", "圆形开口两侧各有一处书架。", "E"],
    ["", "杂志区", "Magazines", "右侧阅览长廊和楼梯附近。", "J"],
    ["", "共享区卫生间入口", "Restroom", "艺术藏书区旁，位于右侧走廊内侧。", "I"],
    ["", "图书馆电梯厅", "Lift to G, 2F", "靠近新书区。校方平面图标注通往 G 层及二层。", "N"],
    ["", "电话间", "Phone Room", "在平面图的四个角，紧邻自习室。", "O"],
  ]),
  ...floor("A3", "3", [
    ["", "共享区卫生间入口", "Restroom", "在医学藏书区同侧，邻近阅览长廊。", "G"],
    ["", "东阅览长廊", "East Reading Corridor", "沿医学藏书区外侧延伸，与西廊隔中庭相望。", "B"],
  ]),
  ...floor("A3", "7", [
    ["702", "本科教务办公室", "Degree Academic Affairs", "与科研、录取和财务部门同层。"],
    ["706", "科研及研究生中心", "Research and Postgraduate Centre", "与创新创业中心同在 706。"],
    ["706", "创新创业中心", "Innovation and Entrepreneurship", "与科研及研究生中心共用 706。"],
    ["709", "录取办公室", "Admissions Office", "与国际合作办公室同在 709。招生咨询另见 G01。"],
    ["709", "国际合作办公室", "Global Engagement and Partnerships", "与录取办公室共用 709。"],
    ["711", "财务处", "Finance Office", "在百姓大楼七层办公区。"],
  ]),
  ...floor("B1", "G", [
    ["G03", "英语学习角", "The English Lounge", "位于学生活动中心地面层。"],
    ["G09", "信息技术办公室", "IT Office", "百姓大楼另设 A3-103。"],
    ["G10", "招生办公室", "Student Recruitment", "另一个办公点在百姓大楼 A3-G01。"],
    ["G11", "校内医务室", "On-campus Medical Clinic", "学生活动中心地面层。"],
    ["G13", "运行维护办公室", "Operation & Maintenance", "设施报修与维护。"],
    ["G16", "预科教师办公室", "Foundation Academic Staff", "一层另设 108B 和 108D。"],
    ["", "银行取款区", "ATM", "Maybank 和 Public Bank 的取款机位于地面层。"],
  ]),
  ...floor("B1", "1", [
    [
      "103",
      "课外活动办公室",
      "Extra-Curricular Activities",
      "校方楼层目录写 103，学生手册写 B1#B103。门号待核，请以现场指示为准。",
    ],
    ["107", "学生服务处", "Student Affairs", "学生活动中心一层。"],
    [
      "108B / 108D",
      "预科教师办公室",
      "Foundation Academic Staff",
      "同层 108C 为英语中心教师办公室。地面层另设 G16。",
    ],
    [
      "108C",
      "英语中心教师办公室",
      "English Centre Academic Staff",
      "与预科教师办公室 108B、108D 同层。",
    ],
    ["109", "包裹领取室", "Parcel Room", "同层 110 和 111 为心理咨询中心。"],
    ["110 / 111", "心理咨询中心", "Counselling Centre", "与包裹领取室同层。"],
  ]),
  ...floor("B1", "2", [
    ["217B", "预科事务办公室", "Foundation Studies Office", "与部分教室同在二层。"],
  ]),
  ...floor("B1", "3", [
    ["", "祈祷室", "Prayer Room", "与泳池和室内运动中心同层。"],
    ["", "泳池更衣区", "Changing Rooms", "从泳池后侧可见男女更衣区的入口指示。"],
    ["", "游泳培训室", "Swimming Training Room", "在泳池后侧，邻近更衣区。"],
    ["", "泳池救生员室", "Lifeguard Room", "位于游泳池旁。"],
  ]),
  ...floor("A2", "4", [["427", "工商管理硕士中心", "MBA Centre", "办公地点在 A2 四层。"]]),
];

export function levelName(s: Stop) {
  return s.building + " · " + (s.floor === "G" ? "G 地面层" : s.floor + " 层");
}
export function address(s: Stop) {
  return s.code ? s.building + "-" + s.code : levelName(s);
}
const normalize = (q: string) =>
  q
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s·/#-]/g, "");
export function lookup(q: string) {
  const term = normalize(q);
  return directory.filter((s) => {
    const names = [
      s.name,
      s.en,
      buildings[s.building],
      levelName(s),
      ...s.code.split(" / ").map((c) => s.building + "-" + c),
    ];
    if (s.name === "ZUS Coffee") names.push("主楼咖啡店", "咖啡厅");
    if (s.name === "课外活动办公室") names.push("B1#B103");
    if (s.name === "银行取款区") names.push("Maybank", "Public Bank", "取款机");
    if (s.mark) names.push("图书馆" + s.name, "图" + s.mark);
    return names.some((n) => normalize(n).includes(term));
  });
}
