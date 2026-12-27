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
    ...chemistryFronts.map(porchView),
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
    ...chemistryFronts.map(({ name }, index) => ({
      name,
      building: index ? "花池之间的短阶" : "朝向雨棚的步行口",
      note: index
        ? "从花池之间上短阶，在玻璃门前看绿色导览牌。室内暂未开放。"
        : "沿墙找雨棚下的绿色导览牌。步行从门前出发，室内暂未开放。",
      walk: index + 2,
    })),
  ],
} satisfies CollegeScene & {
  chapters: { name: string; building: string; note: string; walk: number }[];
};

// The two arch views share one walking start. A camera over a yard or
// above a landing must never become the directory's pedestrian target.
export function chemistryStart(angle: number) {
  const front = chemistryFronts[angle - 2];
  if (!front) return [luStart, luStart.yaw, luStart.pitch] as const;
  return [{ x: front.walk[0]!, z: front.walk[1]! }, -front.yaw, front.pitch] as const;
}
