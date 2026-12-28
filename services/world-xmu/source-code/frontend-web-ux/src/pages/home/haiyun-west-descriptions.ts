type FacadeReference = readonly [
  id: `${"N" | "W"}${number}`,
  code: `P${number}`,
  displayName: string,
  direction: string,
  viewpoint?: true,
  legacyAliases?: readonly string[],
];

// N01 and N06 describe two sides of the same hall. The west-row names
// describe the game model, whose survey IDs carry no real building names.
const facades = [
  [
    "N01",
    "P482",
    "综合文体中心 · 东侧外观",
    "从东侧铺面回看白色竖板和基座红带。同一栋楼的南面另有台阶会合点。",
    true,
  ],
  [
    "N02",
    "P483",
    "电影学院西翼 · 北侧红框外",
    "在北侧围墙与楼之间找红色深框，沿框下台阶走到外平台。",
  ],
  [
    "N03",
    "P484",
    "电影学院东翼 · 玻璃筒外",
    "从东南侧铺面回看玻璃圆筒、砖红弧墙和上方挑廊。",
    true,
    ["海韵北侧围栏内 · 网格窗楼外", "海韵网格窗楼外"],
  ],
  [
    "N04",
    "P485",
    "德旺商学院 B 栋 · 北侧台阶",
    "从电影学院南侧走到两栋楼之间，朝南看 B 栋红色横带下的玻璃和浅阶。",
  ],
  [
    "N05",
    "P486",
    "德旺商学院 A 栋 · 东侧红廊外",
    "沿 A 栋外侧绕向东面，找红格栅和两侧双柱之间的台阶。",
  ],
  [
    "N06",
    "P487",
    "综合文体中心 · 南侧台阶",
    "从南边道路走向红色基座，沿两侧石墙之间的台阶到三处玻璃门外的平台。",
  ],
  ["W07", "P494", "围栏南侧北排 · 西侧坡顶楼外", "在围栏南边朝北看，找北排最西边坡顶楼的宽石阶。"],
  ["W08", "P495", "围栏南侧北排 · 东侧平顶楼外", "从围栏南边绕向北排平顶楼的南面，红檐下是短阶。"],
  [
    "W09",
    "P496",
    "北排之后 · 朝西坡顶楼外",
    "从西边草地靠近北排后方的坡顶楼，沿西墙找朝西的石阶。",
  ],
  [
    "W10",
    "P497",
    "中段并排 · 西侧平顶楼外",
    "站到两栋并排小楼的南边，西侧平顶楼的南墙下有红檐台阶。",
  ],
  [
    "W11",
    "P498",
    "中段并排 · 东侧坡顶楼外",
    "从并排小楼南边向东，找靠围栏的坡顶楼，短阶面对草地。",
  ],
  [
    "W12",
    "P499",
    "围栏内侧 · 东排坡顶楼外",
    "沿东边围栏内侧往南绕过上一排坡顶楼，转向下一栋的南面找台阶。",
  ],
  [
    "W13",
    "P500",
    "草地中段 · 西侧平顶楼外",
    "从靠围栏的坡顶楼往西南走，找略靠南的平顶楼南面红檐。",
  ],
  [
    "W14",
    "P501",
    "中段以南 · 东侧红檐楼外",
    "从上一栋靠栏的坡顶楼沿围栏内侧往南，转到下一栋坡顶楼南墙下的红檐。",
  ],
  [
    "W15",
    "P502",
    "南坡北排 · 西侧平顶楼外",
    "从中段红檐楼往南下坡，走到并排小楼南边，找西侧平顶楼的台阶。",
  ],
  [
    "W16",
    "P503",
    "南坡北排 · 东侧坡顶楼外",
    "在南坡这排小楼的南侧向东走，靠围栏的坡顶楼有红檐短阶。",
  ],
  ["W17", "P504", "南坡下一排 · 西侧平顶楼外", "沿草坡再往南一排，在西侧平顶楼的南面找台阶。"],
  ["W18", "P505", "南坡下一排 · 东侧坡顶楼外", "沿草坡再往南一排，在东侧坡顶楼的南面找台阶。"],
] as const satisfies readonly FacadeReference[];

type ExteriorDescription = {
  readonly key: `seaside-${(typeof facades)[number][0]}`;
  readonly id: (typeof facades)[number][0];
  readonly code: (typeof facades)[number][1];
  readonly displayName: string;
  readonly aliases: readonly string[];
  readonly access: { label: string; hint: string };
};

const descriptions = new Map<string, ExteriorDescription>(
  facades.map(([id, code, displayName, direction, viewpoint, legacyAliases]) => {
    const key = `seaside-${id}` as const;
    const note = id.startsWith("W")
      ? "游戏楼外参照，实地楼名与通行待核。"
      : "游戏楼外参照，实地通行待核。";
    return [
      key,
      {
        key,
        id,
        code,
        displayName,
        aliases: [id, code, `海韵街区 · ${id}`, `海韵街区${id}`, ...(legacyAliases ?? [])],
        access: {
          label: viewpoint ? "楼外观景" : "台阶外 · 楼外会合",
          hint: `${direction} 参照编号 ${id} / ${code}。${note}`,
        },
      },
    ] as const;
  }),
);

export function haiyunWestDescription(key?: string) {
  return key ? descriptions.get(key) : undefined;
}

export const haiyunWestArchiveReference = {
  key: "b510670",
  legacyKey: "seaside-W01",
  name: "海滨东区25东端 · 旧参照",
  aliases: ["184", "W01", "P493", "海韵街区 · W01", "海韵街区W01"],
  hint: "W01 / P493 是海滨东区25东端的旧模型参照，实地入口待核。",
} as const;
