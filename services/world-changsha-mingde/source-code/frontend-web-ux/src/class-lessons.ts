import { topics, topicFor, type Topic } from "./class-topics";
import type { Room } from "./desk-plan";
import { seeded } from "./site";

type Board = readonly [string, string, string, string, string];
type Diagram =
  | "parabola"
  | "wave"
  | "motion"
  | "forces"
  | "contours"
  | "river"
  | "plant"
  | "water"
  | "timeline"
  | "series"
  | "autumn"
  | "reflection"
  | readonly [string, string, string];
interface Lesson {
  subject: string;
  title: string;
  question: string;
  left: Board;
  right: Board;
  diagram: Diagram;
  summary: string;
}

// Original exercises for the walk. A stable room key keeps the same lesson
// on both physical boards and in the reader, including after a saved visit.
const lessons: Record<Topic, Lesson> = {
  parabola: {
    ...topics.parabola,
    question: "抛物线在哪里穿过横轴？",
    left: [
      "配方法",
      "y = x² − 2x − 3",
      "   = x² − 2x + 1 − 4",
      "   = (x − 1)² − 4",
      "顶点 (1, −4)　对称轴 x = 1",
    ],
    right: [
      "令 y = 0",
      "(x − 1)² = 4",
      "x − 1 = ±2",
      "x₁ = −1　　x₂ = 3",
      "检验　两根的平均数为 1",
    ],
    diagram: "parabola",
    summary: "先找顶点，再用对称性核对两个交点。",
  },
  autumn: {
    ...topics.autumn,
    question: "哪两个字让画面有了方向？",
    left: [
      "杜甫《登高》",
      "无边落木萧萧下，",
      "不尽长江滚滚来。",
      "无边 / 不尽　空间与时间",
      "再读一遍，重读两个尾字。",
    ],
    right: [
      "一俯一望",
      "落木　萧萧　向下",
      "长江　滚滚　奔来",
      "叠词写声，也写气势。",
      "由秋景想到怎样的身世？",
    ],
    diagram: "autumn",
    summary: "一联写两种运动，眼前秋意便有了纵深。",
  },
  relativeClause: {
    ...topics.relativeClause,
    question: "把两句话合成一句，怎样避免重复？",
    left: [
      "Find the noun",
      "I met a girl.",
      "She drew this map.",
      "a girl  ↔  She",
      "先找出指向同一人的两个词。",
    ],
    right: [
      "Join the sentences",
      "I met a girl",
      "who drew this map.",
      "who 在从句中作主语",
      "这里的 who 可以省略吗？",
    ],
    diagram: ["a girl", "who", "drew this map"],
    summary: "关系词作从句主语时不能省略。",
  },
  motion: {
    ...topics.motion,
    question: "从静止开始，前 4 秒走了多远？",
    left: [
      "匀加速直线运动",
      "初速度 v₀ = 0",
      "4 s 末速度为 6 m/s",
      "a = Δv / Δt = 1.5 m/s²",
      "图线斜率表示加速度。",
    ],
    right: [
      "图象面积法",
      "底边　4 s",
      "高　　6 m/s",
      "Δx = ½ × 4 × 6 m",
      "位移为 12 m，方向为正。",
    ],
    diagram: "motion",
    summary: "速度与时间的乘积有长度单位。",
  },
  water: {
    ...topics.water,
    question: "为什么水分子有极性？",
    left: [
      "先判断键的极性",
      "氧的电负性大于氢。",
      "共用电子对偏向氧。",
      "O 带部分负电荷。",
      "两条 O—H 键都有极性。",
    ],
    right: [
      "再看空间构型",
      "氧原子有两对孤电子。",
      "H—O—H 键角约 104.5°",
      "两个键的偶极矩不相消。",
      "水是极性分子。",
    ],
    diagram: "water",
    summary: "判断分子极性还要看各个键的空间方向。",
  },
  plant: {
    ...topics.plant,
    question: "绿色叶肉细胞怎样利用光能？",
    left: [
      "观察叶肉细胞",
      "最外层　细胞壁",
      "中央　　大液泡",
      "靠近边缘的绿色颗粒",
      "辨认图中的叶绿体。",
    ],
    right: [
      "叶绿体",
      "光能　→　化学能",
      "原料　水和二氧化碳",
      "产物　有机物和氧气",
      "根尖细胞也有叶绿体吗？",
    ],
    diagram: "plant",
    summary: "叶绿体是绿色植物进行光合作用的场所。",
  },
  timeline: {
    ...topics.timeline,
    question: "怎样用时间轴梳理办学沿革？",
    left: [
      "查找时间节点",
      "976 年　岳麓书院始建",
      "1903 年　改为湖南高等学堂",
      "1926 年　定名湖南大学",
      "先核对名称，再排列年代。",
    ],
    right: [
      "提出问题",
      "从书院到学堂，",
      "所授课程怎样变化？",
      "查阅课表、章程与校史。",
      "时间先后能说明因果吗？",
    ],
    diagram: "timeline",
    summary: "节点按先后排列，图上间距不代表年数。",
  },
  contours: {
    ...topics.contours,
    question: "同一座山，东西哪一侧更陡？",
    left: [
      "读地形图",
      "上北下南　左西右东",
      "等高距为 50 米",
      "由外向内　100 → 200 米",
      "中心地势比外围高。",
    ],
    right: [
      "比较两侧坡度",
      "升高相同的高度，",
      "西侧的水平距离更短。",
      "西侧坡陡，东侧坡缓。",
      "向东下山会经过几条线？",
    ],
    diagram: "contours",
    summary: "比例尺和等高距相同时，线越密，坡越陡。",
  },
  discussion: {
    ...topics.discussion,
    question: "校门口的自行车停放区怎样划分？",
    left: [
      "找出相关各方",
      "同学　取车要方便",
      "行人　过街要安全",
      "居民　出入口要畅通",
      "哪些诉求可以同时满足？",
    ],
    right: [
      "设计一份方案",
      "记录高峰时段的车流。",
      "在草图上标出人行通道。",
      "试行后再次征求意见。",
      "怎样评价方案的效果？",
    ],
    diagram: ["了解诉求", "协商方案", "跟踪反馈"],
    summary: "把利益诉求转化为可以核实的具体问题。",
  },
  series: {
    ...topics.series,
    question: "在有序数组中，怎样快速找到 18？",
    left: [
      "从中间开始",
      "下标从 0 开始。",
      "左端 0　右端 6",
      "中点 (0 + 6) / 2 = 3",
      "第 1 次　12 < 18",
    ],
    right: [
      "缩小范围",
      "保留下标 4 到 6。",
      "中点 (4 + 6) / 2 = 5",
      "第 2 次　18 = 18",
      "结果　下标 5，第 6 个数",
    ],
    diagram: "series",
    summary: "每次排除一半左右，前提是数据已经有序。",
  },
  wave: {
    ...topics.wave,
    question: "怎样从图象读出一个完整周期？",
    left: [
      "五点法",
      "y = 2 sin x",
      "(0, 0)　 (π/2, 2)　 (π, 0)",
      "(3π/2, −2)　 (2π, 0)",
      "振幅为 2，值域 [−2, 2]。",
    ],
    right: [
      "相位相同的两点",
      "从原点向右，曲线上升。",
      "在 π 处向下穿过横轴。",
      "到 2π 时重新向上。",
      "最小正周期为 2π。",
    ],
    diagram: "wave",
    summary: "相邻两个零点的距离是半个周期。",
  },
  forces: {
    ...topics.forces,
    question: "静止的书受到哪一对平衡力？",
    left: [
      "选取研究对象",
      "一本静放在桌上的书",
      "质量 m = 0.5 kg",
      "取 g = 9.8 m/s²",
      "重力 G = mg = 4.9 N",
    ],
    right: [
      "竖直方向平衡",
      "向上为正方向。",
      "Fₙ − G = 0",
      "Fₙ = 4.9 N",
      "书对桌面的压力作用在哪？",
    ],
    diagram: "forces",
    summary: "这对平衡力都作用在书上，等大反向。",
  },
  reflection: {
    ...topics.reflection,
    question: "苏轼怎样从眼前的水月说到变化？",
    left: [
      "水与月",
      "逝者如斯，而未尝往也，",
      "盈虚者如彼，而卒莫消长也。",
      "斯　江水　　　彼　明月",
      "找出前后转折的词。",
    ],
    right: [
      "换个角度看",
      "水　流逝 / 长在",
      "月　盈虚 / 常存",
      "变与不变，取决于视角。",
      "这番话如何宽解客人的悲伤？",
    ],
    diagram: "reflection",
    summary: "从两组相对的词语出发，读懂主客问答。",
  },
  perfectTense: {
    ...topics.perfectTense,
    question: "怎样表达从过去持续到现在的状态？",
    left: [
      "A time line",
      "We moved here in 2020.",
      "We still live here.",
      "2020  →  now",
      "找到动作开始的时间。",
    ],
    right: [
      "Present perfect",
      "We have lived here",
      "since 2020.",
      "have / has + 过去分词",
      "since 后面接起始时间。",
    ],
    diagram: ["2020", "have lived", "now"],
    summary: "用 for 接一段时间，也可以表达持续。",
  },
  amount: {
    ...topics.amount,
    question: "36 克水约含多少摩尔水分子？",
    left: [
      "求摩尔质量",
      "相对原子质量取整数。",
      "H 取 1　 O 取 16",
      "M(H₂O) = (2 × 1 + 16) g/mol",
      "即 18 g/mol",
    ],
    right: [
      "由质量求物质的量",
      "n = m / M",
      "   = 36 g ÷ (18 g/mol)",
      "   = 2 mol",
      "其中氢原子有多少摩尔？",
    ],
    diagram: ["36 g", "÷ 18 g/mol", "2 mol"],
    summary: "每个水分子中有两个氢原子。",
  },
  foodChain: {
    ...topics.foodChain,
    question: "食物链中的箭头指向哪一方？",
    left: [
      "明确取食关系",
      "草　生产者",
      "蝗虫　初级消费者",
      "青蛙　次级消费者",
      "以食物为起点画箭头。",
    ],
    right: [
      "判断营养级",
      "第一营养级　草",
      "第二营养级　蝗虫",
      "第三营养级　青蛙",
      "能量沿食物链逐级递减。",
    ],
    diagram: ["草", "蝗虫", "青蛙"],
    summary: "箭头表示能量从食物传向取食者。",
  },
  transit: {
    ...topics.transit,
    question: "铁路开通后，沿线商贸怎样变化？",
    left: [
      "提出假设",
      "通车后，货运更便利。",
      "沿线货物流通量增加。",
      "哪些材料可以检验假设？",
      "先明确地点与比较时段。",
    ],
    right: [
      "交叉核对",
      "地图　车站与市集的位置",
      "账册　运量和运费的变化",
      "报纸　当地商人的说法",
      "物价变化还受什么影响？",
    ],
    diagram: ["提出假设", "搜集史料", "核对结论"],
    summary: "区分材料能证明的事实和仍待验证的推断。",
  },
  river: {
    ...topics.river,
    question: "沿湘江顺流而下，先到哪里？",
    left: [
      "在图中定位",
      "以长沙为起点。",
      "湘江干流大体向北流。",
      "流入洞庭湖，再汇入长江。",
      "图上方为北。",
    ],
    right: [
      "辨别左右岸",
      "面向下游，确定左右。",
      "在图示向北流的河段，",
      "西侧为左岸，东侧为右岸。",
      "河流转弯后怎样判断？",
    ],
    diagram: "river",
    summary: "示意图只表示水系联系和大致方向。",
  },
  prices: {
    ...topics.prices,
    question: "其他条件不变，雨天伞价为何可能上涨？",
    left: [
      "观察需求",
      "一场急雨，买伞的人增加。",
      "原价下，需求量上升。",
      "短期内到货数量有限。",
      "原价下可能供不应求。",
    ],
    right: [
      "跟踪变化",
      "价格上涨会影响购买意愿。",
      "商家也可能增加供给。",
      "雨停后，需求又会变化。",
      "举出一种可能的替代品。",
    ],
    diagram: ["需求增加", "供不应求", "价格可能上涨"],
    summary: "用供求解释价格变化时，要说明假定条件。",
  },
  binary: {
    ...topics.binary,
    question: "怎样把二进制 1011 写成十进制？",
    left: [
      "从最低位读起",
      "数码　1　0　1　1",
      "位权　8　4　2　1",
      "从右往左，位权依次翻倍。",
      "最高位代表 2³。",
    ],
    right: [
      "按权展开",
      "1×8 + 0×4 + 1×2 + 1×1",
      "= 8 + 2 + 1",
      "= 11",
      "试一试　把 1101 化为十进制。",
    ],
    diagram: ["1011₂", "8 + 2 + 1", "11₁₀"],
    summary: "零占据一个数位，该位对总和的贡献为零。",
  },
};

export function lessonFor(room: Room): Lesson {
  return lessons[topicFor(room)];
}

const series = [3, 6, 8, 12, 16, 18, 24] as const;

// Read the visual evidence in the same order as the slide, including
// information a student needs before attempting the written exercise.
export function explainDiagram({ diagram }: Lesson): string {
  switch (diagram) {
    case "parabola":
      return "抛物线开口向上，顶点在 (1, −4)，虚线是对称轴 x = 1。与横轴的交点是 (−1, 0) 和 (3, 0)。";
    case "wave":
      return "曲线从原点上升，在 π/2 处达到 2，在 π 处向下穿过横轴，在 3π/2 处达到 −2，再升至 (2π, 0)。";
    case "motion":
      return "横轴是时间，纵轴是速度。从原点到 4 秒、6 米每秒处的直线与横轴、竖虚线围成三角形，面积表示 12 米的位移。";
    case "forces":
      return "书平放在桌面上。向上的支持力和向下的重力画成了等长的箭头。";
    case "water":
      return "氧位于折线顶点，带部分负电荷。两个氢在两端，带部分正电荷。两条键的夹角约为 104.5°。";
    case "plant":
      return "叶肉细胞外有细胞壁，中央为大液泡，左侧是细胞核。靠近细胞壁的绿色椭圆是叶绿体。";
    case "contours":
      return "图上方是北。三条闭合等高线由外向内依次为 100、150、200 米。西侧三条线挨得更近。";
    case "river":
      return "图上方是北。湘江从长沙一带向北注入洞庭湖，湖水汇入向东流的长江。";
    case "timeline":
      return "从左到右依次是 976 年岳麓书院、1903 年湖南高等学堂和 1926 年湖南大学。";
    case "series":
      return `下标 0 至 ${series.length - 1} 对应的数依次是 ${series.join("、")}。先比较下标 3 的 ${series[3]}，再比较下标 5 的 ${series[5]}。`;
    case "autumn":
      return "登高远望，落木向下，江水迎面而来。两幅景象分别对应“下”和“来”。";
    case "reflection":
      return "江水流逝却长在，明月有盈亏却常存。从水与月两种意象看变与不变。";
    default:
      return diagram.join(" → ");
  }
}

type Pen = CanvasRenderingContext2D;
export function slate(p: Pen, w: number, h: number, seed: number) {
  const random = seeded(seed);
  const edge = p.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, "#193c37");
  edge.addColorStop(0.27, "#376661");
  edge.addColorStop(0.92, "#26554f");
  edge.addColorStop(1, "#1f453e");
  p.fillStyle = edge;
  p.fillRect(0, 0, w, h);
  p.lineCap = "round";
  // Slightly overlapping arcs left by a damp board eraser, then dispersed
  // chalk dust. No per-frame updates or external handwriting assets.
  for (let i = 0; i < w / 8; i++) {
    const x = random() * w,
      y = random() * h,
      dy = random() * 64 - 32;
    p.strokeStyle = random() > 0.46 ? "#d8e7c408" : "#091c180c";
    p.lineWidth = 8 + random() * 39;
    p.beginPath();
    p.moveTo(x, y);
    p.quadraticCurveTo(x + 38, y - 26, x + 127, y + dy);
    p.stroke();
  }
  p.fillStyle = "#e6f8cf20";
  for (let i = 0; i < w * 2; i++) p.fillRect(random() * w, random() * h, random() * 2.5, 1);
}
export const chalk = "#f6fae7",
  yellow = "#ffe594",
  rose = "#ffc8b4";
export function hand(
  p: Pen,
  text: string,
  x: number,
  y: number,
  size = 29,
  color = chalk,
  max = Infinity,
) {
  p.save();
  p.translate(x, y);
  p.rotate(-0.013);
  p.font = size + "px STKaiti, Kaiti SC, KaiTi, serif";
  p.fillStyle = color;
  const ratio = Math.min(1, max / (p.measureText(text).width + text.length));
  p.scale(ratio, ratio);
  [...text].forEach((c, i) => {
    const width = p.measureText(c).width;
    p.fillText(c, 0, 1.7 * Math.sin(2.1 * i + x));
    p.translate(width + 1, 0);
  });
  p.restore();
}

type Part = "left" | "right" | "screen";

function board(p: Pen, lines: Board, left: boolean, seed: number) {
  slate(p, 960, 584, seed);
  const accent = left ? yellow : rose;
  hand(p, lines[0], 63, 100, 66, accent, 836);
  p.strokeStyle = accent;
  p.lineWidth = 4;
  p.beginPath();
  p.moveTo(58, 123);
  p.quadraticCurveTo(180, 119, Math.min(703, 63 + lines[0].length * 62), 115);
  p.stroke();
  for (const i of [1, 2, 3]) {
    hand(p, lines[i]!, 89 + 6 * i, 121 + 93 * i, 58, chalk, 796);
  }
  // A final point on its own line, with space between proof and conclusion.
  p.strokeStyle = left ? rose : yellow;
  p.lineWidth = 6;
  p.beginPath();
  p.moveTo(55, 495);
  p.lineTo(69, 510);
  p.lineTo(88, 474);
  p.stroke();
  hand(p, lines[4], 112, 511, 48, left ? rose : yellow, 800);
}

const blue = "#246662",
  ink = "#233e40",
  red = "#a93d26";

function label(p: Pen, text: string, x: number, y: number, size = 34, color = ink, max = 856) {
  p.font = "600 " + size + "px PingFang SC, Microsoft YaHei, sans-serif";
  p.textAlign = "center";
  p.textBaseline = "middle";
  p.fillStyle = color;
  p.fillText(text, x, y, max);
}

// Illustrations use a shared 960 × 540 slide. Leave clear margins for
// the question above the drawing and a single takeaway beneath it.
function diagram(p: Pen, style: Diagram) {
  p.lineCap = p.lineJoin = "round";
  function path(color: string, ...pts: number[]) {
    p.strokeStyle = color;
    p.lineWidth = color === ink ? 4 : 6;
    p.beginPath();
    for (let i = 0; i < pts.length; i += 2) p.lineTo(pts[i]!, pts[i + 1]!);
    p.stroke();
  }
  function arrow(a: number, b: number, c: number, d: number, color = ink) {
    path(color, a, b, c, d);
    const t = Math.atan2(d - b, c - a);
    path(
      color,
      c - 16 * Math.cos(t - 0.54),
      d - 16 * Math.sin(t - 0.54),
      c,
      d,
      c - 16 * Math.cos(t + 0.54),
      d - 16 * Math.sin(t + 0.54),
    );
  }
  function oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    color: string,
    fill?: string,
    angle = 0,
  ) {
    p.beginPath();
    p.ellipse(x, y, rx, ry, angle, 0, 2 * Math.PI);
    if (fill) {
      p.fillStyle = fill;
      p.fill();
    }
    p.strokeStyle = color;
    p.lineWidth = 4;
    p.stroke();
  }
  function point(x: number, y: number, color = red) {
    oval(x, y, 6, 6, color, color);
  }
  switch (style) {
    case "parabola":
    case "wave": {
      const quad = style === "parabola";
      const ox = quad ? 390 : 200,
        oy = quad ? 284 : 315;
      arrow(145, oy, 821, oy);
      arrow(ox, 418, ox, 207);
      label(p, "x", 848, oy);
      label(p, "y", ox - 32, 218);
      const pts: number[] = [];
      for (let i = 0; i <= 112; i++) {
        const u = i / 112;
        if (quad) pts.push(480 + 486 * (u - 0.5), oy - 21 * ((5.4 * u - 2.7) ** 2 - 4));
        else pts.push(ox + 560 * u, oy - 83 * Math.sin(2 * Math.PI * u));
      }
      path(blue, ...pts);
      if (quad) {
        p.setLineDash([8, 10]);
        path(red, 480, 220, 480, 384);
        p.setLineDash([]);
        point(300, oy);
        point(660, oy);
        point(480, 368);
        label(p, "−1", 269, 325);
        label(p, "3", 694, 325);
        label(p, "(1, −4)", 557, 397, 32, red);
      } else {
        label(p, "0", 178, 351);
        label(p, "π", 454, 348);
        label(p, "2π", 753, 276);
        label(p, "2", 353, 201, 30, red);
        label(p, "−2", 627, 428, 30, red);
        point(340, 232);
        point(620, 398);
      }
      break;
    }
    case "motion":
      p.fillStyle = "#c0ded0";
      p.beginPath();
      p.moveTo(280, 387);
      p.lineTo(656, 231);
      p.lineTo(656, 387);
      p.fill();
      arrow(280, 387, 777, 387);
      arrow(280, 387, 280, 200);
      path(blue, 280, 387, 656, 231);
      p.setLineDash([7, 8]);
      path(ink, 280, 231, 656, 231, 656, 387);
      point(656, 231);
      label(p, "0", 256, 410);
      label(p, "4", 656, 418);
      label(p, "6", 249, 231);
      label(p, "t / s", 824, 387);
      label(p, "v / (m/s)", 135, 230);
      label(p, "12 m", 554, 348, 37, blue);
      break;
    case "forces":
      p.fillStyle = "#ad8766";
      p.fillRect(240, 333, 480, 13);
      p.fillStyle = "#598a80";
      p.fillRect(356, 293, 248, 40);
      p.fillStyle = "#fff6dc";
      p.fillRect(369, 301, 235, 21);
      arrow(480, 313, 480, 206, blue);
      arrow(480, 313, 480, 420, red);
      point(480, 313, ink);
      label(p, "Fₙ", 535, 224, 38, blue);
      label(p, "G", 535, 401, 38, red);
      break;
    case "water":
      for (const side of [-1, 1]) {
        // 52.25 degrees from the bisector on each side.
        const x = 480 + side * 158;
        path(ink, 480, 250, x, 372);
        oval(x, 372, 43, 43, blue, "#d4eade");
        label(p, "H", x, 374, 41, blue);
        label(p, "δ+", x + side * 79, 375, 34, blue);
      }
      oval(480, 250, 49, 49, red, "#f8ddc8");
      label(p, "O", 480, 252, 44, red);
      label(p, "δ−", 567, 237, 34, red);
      label(p, "104.5°", 480, 383, 34);
      p.beginPath();
      p.arc(480, 250, 87, 0.66, Math.PI - 0.66);
      p.strokeStyle = ink;
      p.stroke();
      break;
    case "plant":
      p.beginPath();
      p.roundRect(280, 215, 380, 198, 40);
      p.fillStyle = "#dceaaa";
      p.fill();
      p.strokeStyle = "#728c47";
      p.lineWidth = 10;
      p.stroke();
      oval(498, 306, 126, 63, blue, "#d7eef1");
      oval(338, 312, 31, 33, "#805878", "#e1bfca");
      for (const [x, y] of [
        [347, 248],
        [333, 378],
        [428, 386],
        [544, 388],
        [621, 369],
        [580, 248],
        [443, 236],
      ] as const)
        oval(x, y, 22, 10, "#4b8047", "#77a85a", Math.sin(x) * 0.42);
      label(p, "液泡", 498, 305);
      path(ink, 209, 312, 303, 312);
      label(p, "细胞核", 136, 312);
      path(ink, 603, 244, 717, 244);
      label(p, "叶绿体", 790, 244);
      path(ink, 663, 353, 717, 353);
      label(p, "细胞壁", 790, 353);
      break;
    case "contours":
      for (let i = 0; i < 3; i++) {
        oval(480 - 65 * i, 315, 260 - i * 92, 106 - i * 33, blue, "#d9e8c4");
        label(p, String(100 + 50 * i), 677 - 151 * i, 315, 35, ink);
      }
      label(p, "西", 159, 315);
      label(p, "东", 795, 315);
      arrow(860, 318, 860, 232);
      label(p, "北", 860, 207, 29);
      label(p, "米", 805, 397, 29);
      break;
    case "river":
      path(blue, 204, 230, 298, 244, 429, 211, 620, 240, 757, 230);
      arrow(757, 230, 840, 222, blue);
      path(blue, 440, 421, 477, 377, 451, 324, 508, 300, 521, 224);
      oval(508, 283, 58, 32, blue, "#b6e0df", -0.25);
      arrow(427, 400, 417, 349);
      label(p, "湘江", 364, 387);
      point(473, 367);
      label(p, "长沙", 553, 369);
      label(p, "洞庭湖", 643, 293);
      label(p, "长江", 138, 228);
      arrow(812, 380, 812, 313);
      label(p, "北", 812, 288, 29);
      break;
    case "timeline":
      arrow(110, 308, 860, 308);
      ["976 年", "1903 年", "1926 年"].forEach((text, i) => {
        const x = 195 + 284 * i;
        point(x, 308);
        label(p, text, x, 251, 39, red);
        label(p, ["岳麓书院", "湖南高等学堂", "湖南大学"][i]!, x, 369, 37, ink);
      });
      break;
    case "series":
      series.forEach((n, i) => {
        const x = 480 + (i - 3) * 109;
        p.fillStyle = i === 5 ? blue : i === 3 ? "#efd0b5" : "#dfe5db";
        p.fillRect(x - 50, 258, 100, 91);
        label(p, String(n), x, 304, 45, i === 5 ? chalk : ink);
        label(p, String(i), x, 388, 31, blue);
      });
      break;
    case "autumn":
    case "reflection": {
      // Both images of the poem lead to one theme.
      const words =
        style === "autumn"
          ? (["落木", "萧萧下", "登高远望", "江水", "滚滚来"] as const)
          : (["江水", "流逝与长在", "变与不变", "明月", "盈虚与常存"] as const);
      for (const [x, a, b] of [
        [174, words[0], words[1]],
        [786, words[3], words[4]],
      ] as const) {
        label(p, a, x, 266, 47, blue);
        path(blue, x - 78, 311, x + 78, 311);
        label(p, b, x, 361, 38, ink, 228);
      }
      arrow(278, 311, 353, 311);
      arrow(682, 311, 607, 311);
      label(p, words[2], 480, 312, 48, red, 222);
      break;
    }
    default:
      for (let i = 0; i < 3; i++) {
        const x = 166 + 314 * i;
        const color = i === 1 ? red : blue;
        if (i) arrow(x - 180, 317, x - 134, 317);
        label(p, style[i]!, x, 315, 43, color, 244);
        path(color, x - 73, 367, x + 73, 367);
      }
  }
}

function slide(p: Pen, lesson: Lesson) {
  p.fillStyle = "#fff7df";
  p.fillRect(0, 0, 960, 540);
  p.fillStyle = red;
  p.fillRect(0, 0, 17, 99);
  label(p, lesson.title, 428, 58, 52, ink, 755);
  label(p, lesson.subject, 862, 59, 34, red, 143);
  p.fillStyle = "#c7bb9b";
  p.fillRect(47, 106, 866, 3);
  label(p, lesson.question, 480, 151, 40, red, 880);
  p.save();
  diagram(p, lesson.diagram);
  p.restore();
  p.fillStyle = "#e1ebdd";
  p.fillRect(0, 454, 960, 86);
  label(p, lesson.summary, 480, 496, 34, blue, 878);
}

export function paintLesson(p: Pen, room: Room, part: Part) {
  const lesson = lessonFor(room);
  p.save();
  p.scale(p.canvas.width / 960, p.canvas.height / (part === "screen" ? 540 : 584));
  if (part === "screen") slide(p, lesson);
  else board(p, lesson[part], part === "left", room.variant * 2 + (part === "left" ? 1 : 2));
  p.restore();
}

// The reader owns the canvas it requests. Neither it nor the textures for
// other rooms accumulate in a per-lesson cache.
export function lessonCanvas(room: Room, part: Part | "all" = "all"): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  const p = canvas.getContext("2d")!;
  const lesson = lessonFor(room);
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    [
      lesson.subject,
      lesson.title,
      lesson.question,
      ...(part === "all" || part === "left" ? lesson.left : []),
      ...(part === "all" || part === "screen" ? [explainDiagram(lesson), lesson.summary] : []),
      ...(part === "all" || part === "right" ? lesson.right : []),
    ].join("　"),
  );
  if (part !== "all") {
    canvas.width = 1440;
    canvas.height = part === "screen" ? 810 : 876;
    paintLesson(p, room, part);
    return canvas;
  }
  canvas.width = 2936;
  canvas.height = 608;
  p.fillStyle = "#999886";
  p.fillRect(0, 0, canvas.width, canvas.height);
  p.fillStyle = "#232d2b";
  p.fillRect(978, 8, 980, 592);
  for (const [i, id] of (["left", "screen", "right"] as const).entries()) {
    const x = 12 + i * 976;
    p.save();
    p.translate(x, id === "screen" ? 34 : 12);
    p.beginPath();
    p.rect(0, 0, 960, id === "screen" ? 540 : 584);
    p.clip();
    if (id === "screen") slide(p, lesson);
    else board(p, lesson[id], id === "left", room.variant * 2 + i / 2 + 1);
    p.restore();
  }
  return canvas;
}
