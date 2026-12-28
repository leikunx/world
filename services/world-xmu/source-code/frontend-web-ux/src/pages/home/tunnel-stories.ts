type TunnelStorySource = Readonly<
  {
    label: string;
    url: string;
    publishedOn: string;
  } & ({ kind: "照片"; photoId: string } | { kind: "文献" })
>;

type RepublicationPermission = "未核实" | "已获许可";

export type TunnelStory = Readonly<{
  muralNumber: number;
  title: string;
  description: string;
  /** Earliest source publication year listed here. */
  documentedYear: number;
  creationYear: number | null;
  author: string | null;
  muralPermission: RepublicationPermission;
  photoPermission: RepublicationPermission;
  sources: readonly TunnelStorySource[];
}>;

// Photo IDs and publication dates are indexed in dataset 287 / 01-真实资料 / 百幅墙绘补充资料.json.
const stories: readonly TunnelStory[] = [
  {
    muralNumber: 69,
    title: "厦大龙舟队",
    description:
      "红金龙头劈开蓝白浪花。船头的鼓手高举双槌，红衣划手在他身后一字排开。沿龙头右侧读下去，是「我们在一起」和「全力以赴」。",
    documentedYear: 2017,
    creationYear: null,
    author: null,
    muralPermission: "未核实",
    photoPermission: "未核实",
    sources: [
      {
        kind: "照片",
        photoId: "C54",
        label: "美篇《厦大芙蓉隧道：一个错误造就的中国涂鸦之最》· C54",
        url: "https://www.meipian.cn/xvmq6u4",
        publishedOn: "2017-11-24",
      },
      {
        kind: "照片",
        photoId: "D28",
        label: "美篇《厦门大学芙蓉隧道》· D28",
        url: "https://www.meipian.cn/z2rfawn",
        publishedOn: "2017-12-10",
      },
      {
        kind: "照片",
        photoId: "G13",
        label: "汽车之家《芙蓉隧道：所见过的璀璨美丽都想要与你分享》· G13",
        url: "https://club.autohome.com.cn/bbs/thread/726fce8c2a7814b1/87612529-1.html",
        publishedOn: "2020-05-13",
      },
    ],
  },
  {
    muralNumber: 5,
    title: "我爱你，再见",
    description:
      "2010 年春夏之交，厦大新闻传播学院广告系研究生伍静与三位同学做了一次广告传播实验。他们在墙上写下五个大字，配上彩虹、气球和不同语言的「我爱你，再见」。后来，这句话成了毕业生向厦大道别的方式。",
    documentedYear: 2017,
    creationYear: 2010,
    author: "伍静与三位同学",
    muralPermission: "未核实",
    photoPermission: "未核实",
    sources: [
      {
        kind: "文献",
        label: "厦大建土学院《聆听时空回声，感受厦大心跳｜以隧道之名，见证厦大岁月》",
        url: "https://archt.xmu.edu.cn/info/1161/12533.htm",
        publishedOn: "2024-06-18",
      },
      {
        kind: "照片",
        photoId: "C20",
        label: "美篇《厦大芙蓉隧道：一个错误造就的中国涂鸦之最》· C20",
        url: "https://www.meipian.cn/xvmq6u4",
        publishedOn: "2017-11-24",
      },
      {
        kind: "照片",
        photoId: "B15",
        label: "美篇《厦门大学一邂逅芙蓉隧道的青春涂鸦（上）》· B15",
        url: "https://www.meipian.cn/5o9elyzf",
        publishedOn: "2026-07-29",
      },
    ],
  },
  {
    muralNumber: 1,
    title: "厦大百年会计",
    description:
      "红字下的箭头串起算盘、计算器和电脑，画出会计工具的变化。校门和凤凰花下的「1924–2024」标记点明了厦大会计百年的主题。",
    documentedYear: 2026,
    creationYear: null,
    author: null,
    muralPermission: "未核实",
    photoPermission: "未核实",
    sources: [
      {
        kind: "照片",
        photoId: "A2",
        label: "美篇《厦大芙蓉隧道涂鸦墙》· A2",
        url: "https://www.meipian.cn/5k9oqzea",
        publishedOn: "2026-02-25",
      },
      {
        kind: "照片",
        photoId: "B13",
        label: "美篇《厦门大学一邂逅芙蓉隧道的青春涂鸦（上）》· B13",
        url: "https://www.meipian.cn/5o9elyzf",
        publishedOn: "2026-07-29",
      },
    ],
  },
  {
    muralNumber: 34,
    title: "法学之心",
    description:
      "「法学社」三个大字居中，「模拟法庭辩论赛」「学术沙龙」等活动名称围成一颗红心。墙绘下方的落款是「廈門大學法學社」。",
    documentedYear: 2026,
    creationYear: null,
    author: null,
    muralPermission: "未核实",
    photoPermission: "未核实",
    sources: [
      {
        kind: "照片",
        photoId: "B47",
        label: "美篇《厦门大学一邂逅芙蓉隧道的青春涂鸦（上）》· B47",
        url: "https://www.meipian.cn/5o9elyzf",
        publishedOn: "2026-07-29",
      },
    ],
  },
];

export function tunnelStoryFor(muralNumber: number): TunnelStory | undefined {
  return stories.find((story) => story.muralNumber === muralNumber);
}
