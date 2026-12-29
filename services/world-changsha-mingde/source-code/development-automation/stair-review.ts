// Run with Bun. This review creates its own walkers in memory and never reads user saves.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { landscapeRevision } from "../frontend-web-ux/src/edition";
import { gallery } from "../frontend-web-ux/src/gallery-plan";
import * as navigation from "../frontend-web-ux/src/navigation";
import { flight, levelY, schools, type School } from "../frontend-web-ux/src/school-plan";
import { wings } from "../frontend-web-ux/src/site";

const root = resolve(import.meta.dir, "../..");
const output = join(root, "test/楼梯复核.json");
type Motion = Pick<typeof navigation, "move" | "canStand" | "readSave">;
type XYZ = [x: number, y: number, z: number];
type WingRef = [place: string, shell: string | null, related?: string[]];

// The dataset owns the IDs. A null shell means there is no floor count in site.wings.
const buildings: [place: string, note: string, wings: WingRef[]][] = [
  [
    "003",
    "乐诚堂分北、中、南三翼。032 只指中翼折返梯，钟楼拱廊不另作梯间。",
    [
      ["044", "乐诚堂北翼"],
      ["053", "乐诚堂中翼", ["031"]],
      ["045", "乐诚堂南翼"],
    ],
  ],
  ["004", "黄兴图书馆首层有阅览区，尚无通往楼上的室内梯段。", [["004", "图书馆", ["033"]]]],
  [
    "005",
    "四箴堂有入口宽阶和首层展廊，入口台阶不能证明楼内如何换层。",
    [["005", "四箴堂", ["034"]]],
  ],
  [
    "011",
    "成德楼考室公告（报06）列出六楼考室，所属楼翼未定位。只复测模型已有楼层，临湖阶坡和两翼连廊不计作楼内梯段。",
    [
      ["054", "成德楼北翼", ["039"]],
      ["055", "成德楼南翼"],
    ],
  ],
  ["012", "达材楼按现有教学模型复测，实际梯间数量与位置待核。", [["012", "达材楼"]]],
  ["013", "国际部按现有教学模型复测，实际梯间数量与位置待核。", [["013", "国际部"]]],
  [
    "022",
    "怀求体育馆有室外宽阶和馆内球场，未定义整栋楼层数及室内楼梯。看台排数不代表楼层。",
    [["022", null, ["035"]]],
  ],
  [
    "023",
    "弼时艺术馆两厅分别登记。入口台阶和厅间通道不能确定室内换层位置。",
    [
      ["040", "弼时艺术馆西厅"],
      ["041", "弼时艺术馆东厅"],
    ],
  ],
  [
    "025",
    "膳食堂有用餐区域与楼体外壳，未建立通往其他楼层的楼梯。",
    [["025", "膳食堂", ["052", "036", "051", "037"]]],
  ],
  [
    "026",
    "学生宿舍北楼仅核公共门厅模型，尚无可通行的上楼梯段。",
    [["026", "学生宿舍北楼", ["064"]]],
  ],
  [
    "027",
    "学生宿舍中楼仅核公共门厅模型，架空通道不能确定梯间位置。",
    [["027", "学生宿舍中楼", ["065"]]],
  ],
  [
    "028",
    "学生宿舍南楼仅核公共门厅模型，尚无可通行的上楼梯段。",
    [["028", "学生宿舍南楼", ["066"]]],
  ],
  ["029", "教师公寓仅核公共门厅模型，尚无可通行的上楼梯段。", [["029", "教师公寓", ["063"]]]],
  [
    "080",
    "田径场南弯道附楼仅有外部体量和底部通道，不能从屋面高度或窗列推定层数及内部楼梯。",
    [["080", null]],
  ],
];

// Include the local dependencies that affect collisions and loaded positions, as well as
// the rendered staircase. Fingerprint source inputs, never generated client bundles.
function modelSources() {
  const scan = new Bun.Transpiler({ loader: "ts" });
  const paths = new Set(
    ["navigation", "progress", "school-stairs"].map(
      (name) => "source-code/frontend-web-ux/src/" + name + ".ts",
    ),
  );
  const sources = [];
  for (const path of paths) {
    const bytes = readFileSync(join(root, path));
    sources.push({ 路径: path, SHA256: createHash("sha256").update(bytes).digest("hex") });
    if (!path.endsWith(".ts")) continue;
    for (const { path: specifier } of scan.scanImports(bytes.toString("utf8"))) {
      if (!specifier.startsWith(".")) continue;
      const file = join(dirname(path), specifier + (extname(specifier) ? "" : ".ts"));
      if (file.startsWith("../")) throw Error("模型来源越出服务目录 " + file);
      paths.add(file);
    }
  }
  return sources;
}

function floor(p: School, i: number) {
  const s = p.stair;
  const y = levelY(i);
  const corridor: XYZ = [s.x, y, p.face + gallery.recess / 2];
  const up: XYZ | null = i < p.n - 1 ? [s.up, y, s.start] : null;
  const down: XYZ | null = i > 0 ? [s.down, y, s.start] : null;
  // From a north gallery looking south, west (+viewer right) is the upward run.
  const turn = s.up < s.down ? ["右", "左"] : ["左", "右"];
  const instructions = [
    up && turn[0] + "侧上楼，走到半层平台后向" + turn[1] + "转，再折回北侧走廊。",
    down && turn[1] + "侧下楼，走到半层平台后向" + turn[0] + "转，再折回北侧走廊。",
  ]
    .filter(Boolean)
    .join("");
  return {
    层: i + 1,
    走廊: corridor,
    上行口: up,
    下行口: down,
    朝向: "从北侧走廊面向南侧楼梯。" + instructions,
  };
}

function routes(p: School, floors: ReturnType<typeof floor>[]) {
  return floors.slice(1).map((next, i) => {
    const lower = floors[i]!;
    const a = lower.上行口!,
      b = next.下行口!;
    const mid: XYZ = [p.stair.x, (a[1] + b[1]) / 2, p.stair.landing];
    // Go around the divider, turning in the corridor and at the half landing.
    const path: XYZ[] = [
      lower.走廊,
      [a[0], a[1], lower.走廊[2]],
      a,
      [a[0], mid[1], mid[2]],
      mid,
      [b[0], mid[1], mid[2]],
      b,
      [b[0], b[1], next.走廊[2]],
      next.走廊,
    ];
    return { mid, path };
  });
}

const tolerance = 1e-6;
function advance(st: navigation.State, [x, y, z]: XYZ, run: boolean, nav: Motion) {
  // Shorten the frame near a turn, without ever setting the walker to the target.
  for (let frame = 0; frame < 600; frame++) {
    if (st.flying || st.altitude !== 0 || !nav.canStand(st.x, st.z, st.rise)) return false;
    const distance = Math.hypot(x - st.x, z - st.z);
    if (distance < tolerance)
      return Math.abs(navigation.surface(st.x, st.z) + st.rise - y) < tolerance;
    const { x: oldX, z: oldZ, rise } = st;
    st.yaw = Math.atan2(x - st.x, st.z - z);
    nav.move(st, Math.min(1 / 30, distance / 10), 1, 0, 0, run);
    const step = Math.hypot(oldX - st.x, oldZ - st.z);
    if (!step || Math.abs(st.rise - rise) > (step * flight.riser) / flight.tread + tolerance)
      return false;
  }
  return false;
}

function roundTrip(paths: ReturnType<typeof routes>, run: boolean, nav: Motion) {
  const result = paths.map(() => ({ up: false, down: false, restored: 0 }));
  const [x, , z] = paths[0]!.path[0]!;
  let walker = { ...navigation.initial(), x, z };
  for (const upward of [true, false]) {
    for (let step = 0; step < paths.length; step++) {
      const i = upward ? step : paths.length - step - 1;
      const { path, mid } = paths[i]!;
      const check = result[i]!;
      for (const point of upward ? path : [...path].reverse()) {
        if (!advance(walker, point, run, nav)) return result;
        if (point !== mid) continue;
        const raw = JSON.stringify({ v: 1, layout: 6, landscape: landscapeRevision, ...walker });
        const restored = nav.readSave(raw);
        if (restored && isDeepStrictEqual(restored, walker)) {
          walker = restored;
          check.restored++;
        }
      }
      check[upward ? "up" : "down"] = true;
    }
  }
  return result;
}

const verdict = (ok: boolean) => (ok ? "通过" : "失败");
function modelPlan(p: School) {
  if (!(p.left < p.right && p.face < p.rear) || p.sections.some((s) => !(s.a < s.b)))
    throw Error("楼翼平面范围无效 " + p.name);
  return {
    左: p.left,
    右: p.right,
    前: p.face,
    后: p.rear,
    开间: p.sections.map((s) => ({ 左: s.a, 右: s.b, 用途: s.type })),
  };
}

function reviewWing([id, name, related = []]: WingRef, nav: Motion) {
  const shell = wings.find((w) => w[0] === name);
  if (name && !shell) throw Error("找不到楼翼 " + name);
  const base = { 地点: id, 关联地点: related, 模型层数: shell?.[5] ?? null };
  if (!shell || shell[6] !== "class")
    return {
      ...base,
      说明:
        (shell ? "层数取自模型外壳，非实测。" : "模型未定义楼层数。") +
        "楼内梯间待核，未进行跨层复测。",
      梯间: [],
    };
  const school = schools.find((p) => p.name === name);
  if (!school || school.n < 2 || school.sections.filter((s) => s.type === "stair").length !== 1)
    throw Error("教学楼梯间结构已变化，请重新核对 " + name);
  const floors = Array.from({ length: school.n }, (_, i) => floor(school, i));
  const paths = routes(school, floors);
  const results = [false, true].map((run) => roundTrip(paths, run, nav));
  const links = paths.map(({ mid }, i) => ({
    从: floors[i]!.层,
    至: floors[i + 1]!.层,
    平台: mid,
    上行: verdict(results.every((r) => r[i]!.up)),
    下行: verdict(results.every((r) => r[i]!.down)),
    半层恢复: verdict(results.every((r) => r[i]!.restored === 2)),
  }));
  return {
    ...base,
    模型平面: modelPlan(school),
    说明: "层数与折返梯均来自当前模型，非实测。",
    梯间: [
      {
        编号: id + "-A",
        名称: school.name.replace(/^(乐诚堂|成德楼)/, "") + "折返梯",
        地点: id === "053" ? "032" : null,
        楼层: floors,
        跨层: links,
      },
    ],
  };
}

export function reviewStairs(nav: Motion = navigation) {
  return {
    版本: 1,
    坐标系: "MD-XZ-1",
    单位: "米",
    核验方式:
      "仅核模型。坐标依次为向东、脚下绝对标高、向南。每个教学翼分别步行、跑步，从首层走廊连续上至顶层并原路下楼。逐步调用 move 和 canStand，在每个半层平台用 readSave 恢复位置再继续。两种速度均抵达才算该方向通过，双向恢复均一致才算半层恢复通过。受阻后未到达的后续段也记失败。所有坐标与层数均非实测。",
    模型来源: modelSources(),
    楼栋: buildings.map(([地点, 说明, refs]) => ({
      地点,
      说明,
      楼翼: refs.map((ref) => reviewWing(ref, nav)),
    })),
  };
}

if (import.meta.main) {
  const review = reviewStairs();
  writeFileSync(output, JSON.stringify(review, null, 2) + "\n");
  const stairs = review.楼栋.flatMap((b) => b.楼翼.flatMap((w) => w.梯间));
  const links = stairs.flatMap((s) => s.跨层);
  const failed = links.filter((c) => [c.上行, c.下行, c.半层恢复].includes("失败"));
  console.log(
    `复测 ${review.楼栋.length} 栋楼、${stairs.length} 处模型梯间、${links.length} 段跨层，${failed.length} 段失败。`,
  );
  if (failed.length) process.exitCode = 1;
}
