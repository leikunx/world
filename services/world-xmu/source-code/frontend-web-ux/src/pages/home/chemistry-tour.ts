import { hallFrame, hallName, hallPoint } from "./chemistry-plan";
import { chemistryGroup } from "./chemistry-directory";
import type { CollegeScene } from "./college-scenes";
import { chemistryFronts } from "./chemistry-fronts";
import { luFrame, luName, luPoint, luStart } from "./lu-approach";
import { terrainHeight } from "./relief";

type View = CollegeScene["views"][number];

function archView(side: number, depth: number, height: number, look: number, lens: number): View {
  const eye = luPoint(side, depth);
  const target = luPoint(0, 3.2);
  const base = terrainHeight(luFrame[0], luFrame[1]);
  return [
    eye.x,
    terrainHeight(eye.x, eye.z) + height,
    eye.z,
    target.x,
    base + look,
    target.z,
    lens,
    0,
  ];
}

function porchView(front: (typeof chemistryFronts)[number]): View {
  const x = front.walk[0]!,
    z = front.walk[1]!;
  return [
    x,
    terrainHeight(x, z) + 1.74,
    z,
    front.look[0]!,
    front.base + 2.16,
    front.look[1]!,
    55,
    0,
  ];
}

function hallView(
  u: number,
  v: number,
  eye: number,
  a: number,
  b: number,
  focus: number,
  fov: number,
): View {
  const from = hallPoint(u, v);
  const to = hallPoint(a, b);
  return [from.x, hallFrame.top + eye, from.z, to.x, hallFrame.top + focus, to.z, fov, 0];
}

export const chemistryTour = {
  id: "chem",
  name: "化学化工学院",
  area: "思明校区 · " + chemistryGroup,
  building: "卢嘉锡楼、化学楼、化学报告厅",
  note: "选择一座楼，查看门前的步行位置。三处均可在楼外参观。",
  source: "https://chem.xmu.edu.cn/",
  views: [
    archView(0, 16.8, 1.88, 4.12, 47),
    archView(-7.8, 31, 4.4, 10.7, 56),
    porchView(chemistryFronts[0]!),
    // Stair toe, the end of the raised link, then the enclosed court.
    hallView(0, 17.4, -2.36, 0, 0, 1.89, 54),
    hallView(44, 1.46, 1.74, 1, 1.41, 1.6, 59),
    hallView(-18, 38, 48, 13, -8, -1, 59),
  ],
  chapters: [
    {
      name: luName,
      building: "双拱门与短阶",
      note: "顺着铺地走上两只石狮之间的短阶。可以走到玻璃门前，室内暂未开放。",
      walk: 0,
    },
    {
      name: luName,
      building: "从院子看双拱上方的楼身",
      note: "看红白相间的窗带和下方的双拱。步行从同一座门前的铺地出发。",
      walk: 0,
    },
    {
      name: "化学楼",
      building: "朝向雨棚的步行口",
      note: "沿墙找雨棚下的绿色导览牌。步行从门前出发，室内暂未开放。",
      walk: 2,
    },
    {
      name: hallName,
      building: "从棕榈之间登上长梯",
      note: "沿灰色石阶登上室外平台，转身看向同安二。玻璃门关闭，楼内仅可从外面看。",
      walk: 3,
    },
    {
      name: hallName,
      building: "从化学楼一侧回看连廊",
      note: "从长梯上到平台，右转走进连廊。可以沿原路返回，或下楼从连廊下穿过。",
      walk: 3,
    },
    {
      name: hallName,
      building: "从院路上方看报告厅红屋顶",
      note: "长梯通往独立的红顶报告厅。连廊沿院心伸到化学楼，卢嘉锡楼在院子另一侧。",
      walk: 3,
    },
  ],
} satisfies CollegeScene & {
  chapters: { name: string; building: string; note: string; walk: number }[];
};

// The two arch views share one walking start. A camera over a yard or
// above a landing must never become the directory's pedestrian target.
export function chemistryStart(angle: number) {
  const front = chemistryFronts[(chemistryTour.chapters[angle]?.walk ?? 0) - 2];
  if (!front) return [luStart, luStart.yaw, luStart.pitch] as const;
  return [{ x: front.walk[0]!, z: front.walk[1]! }, -front.yaw, front.pitch] as const;
}
