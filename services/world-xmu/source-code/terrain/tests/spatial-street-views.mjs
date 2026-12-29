// Compare D-grade camera records with the existing map. No player placement or scene edits.
import { readFileSync } from "node:fs";
import data from "../../../data/survey/spatial/streets.json";
import { map, distanceToSegment } from "../../frontend-web-ux/src/pages/home/geography";
import { terrainHeight } from "../../frontend-web-ux/src/pages/home/relief";

const sheets = [
  ["136-群贤校门", "群贤至西村"],
  ["143-海韵学生公寓大门", "公寓外街门口"],
  ["291-厦大西村站", "西村至顶澳仔"],
  ["330-海韵学生公寓生活区", "公寓小吃街"],
];
const selected = new Set([...data.roads.map((r) => r.way), 300926349]);
const roads = map.roads.filter(([id]) => selected.has(id));
if (roads.length !== selected.size || new Set(roads.map((r) => r[0])).size !== selected.size)
  throw Error("Check street inventory");
const half = (n) => Math.round(n * 2) / 2;
const valid = (array, n) =>
  Array.isArray(array) && array.length === n && [...array].every(Number.isFinite);
function keys(rows, field) {
  const set = new Set(rows.map((r) => r[field]));
  if (
    !rows.length ||
    set.size !== rows.length ||
    [...set].some((k) => typeof k !== "string" || !k.trim())
  )
    throw Error("Missing or duplicate " + field);
  return set;
}

export function documents() {
  return sheets.map(([folder, subject]) => {
    function read(section) {
      const file = new URL(
        "../../../test/dataset/" + folder + "/" + section + "/" + subject + ".json",
        import.meta.url,
      );
      const d = JSON.parse(readFileSync(file, "utf8"));
      if (d.地点 !== folder.slice(0, 3) || d.专题 !== subject)
        throw Error("Wrong subject " + subject);
      return d;
    }
    return {
      sources: read("01-真实资料"),
      views: read("02-标准视图"),
      context: read("04-周边环境"),
      tests: read("07-测试用例"),
    };
  });
}

export function checkViews({ sources, views, context, tests }) {
  const ids = keys(views.机位, "机位键");
  const refs = keys(sources.来源, "键");
  keys(tests.用例, "编号");
  keys(context.道路, "编号");
  if (
    context.地点 !== views.地点 ||
    context.专题 !== views.专题 ||
    context.道路.some(
      (r) =>
        !selected.has(Number(r.编号)) ||
        String(Number(r.编号)) !== r.编号 ||
        r.链接 !== "https://www.openstreetmap.org/way/" + r.编号,
    )
  )
    throw Error("Check street references");
  if (
    views.地点 !== sources.地点 ||
    tests.地点 !== views.地点 ||
    views.专题 !== sources.专题 ||
    tests.专题 !== views.专题 ||
    !views.坐标系.startsWith("SIM-1") ||
    !views.等级.startsWith("D") ||
    sources.来源.some((s) => s.等级 !== "A")
  )
    throw Error("Check source and camera scope");
  for (const t of tests.用例)
    if (
      !Array.isArray(t.起止机位) ||
      t.起止机位.length !== 2 ||
      ![...t.起止机位].every((id) => ids.has(id))
    )
      throw Error("Invalid case " + t.编号);
  return views.机位.map((row) => {
    const { 机位键: id, 位置: xyz, 水平目标: target, 朝向弧度: yaw, 来源: source } = row;
    if (
      !id.startsWith("街区" + views.地点 + "-") ||
      !refs.has(source) ||
      !valid(xyz, 3) ||
      !valid(target, 2) ||
      !Number.isFinite(yaw)
    )
      throw Error("Invalid view " + id);
    const [x, y, z] = xyz,
      [a, b] = target;
    if (x === a && z === b) throw Error("No sight line " + id);
    const angle = Math.atan2(a - x, z - b) - yaw;
    const yawErrorRad = Math.atan2(Math.sin(angle), Math.cos(angle));
    const gridXZ = [half(x), half(z)];
    const gridY = terrainHeight(...gridXZ),
      groundY = terrainHeight(x, z);
    if (![gridY, groundY].every(Number.isFinite)) throw Error("Missing game height " + id);
    const near = roads
      .map(([way, width, layer, line]) => {
        const distanceM = Math.min(
          ...line.slice(1).map((q, i) => distanceToSegment(x, z, line[i], q)),
        );
        return { way, layer, distanceM, marginM: distanceM - width / 2 };
      })
      .sort((a, b) => a.marginM - b.marginM);
    return {
      id,
      source,
      xyz,
      target,
      yawErrorRad,
      gridXZ,
      gridY,
      groundY,
      gridErrorM: y - gridY - 1.64,
      pointErrorM: y - groundY - 1.64,
      minimumMargin: near[0],
      inside: near.filter((r) => r.marginM <= 0),
      cases: tests.用例.filter((t) => t.起止机位.includes(id)).map((t) => t.编号),
    };
  });
}

export function audit() {
  const pages = documents();
  const rows = pages.flatMap(checkViews);
  keys(rows, "id");
  const worst = (key) => rows.reduce((a, b) => (Math.abs(a[key]) >= Math.abs(b[key]) ? a : b));
  return {
    frame: "SIM-1",
    unit: "game m",
    cameraGrade: "D",
    fieldErrorM: null,
    fieldVerified: false,
    walkVerified: false,
    cases: pages.reduce((n, d) => n + d.tests.用例.length, 0),
    referencedWays: [...new Set(pages.flatMap((d) => d.context.道路.map((r) => Number(r.编号))))],
    points: rows.length,
    withinNominalWidth: rows.filter((r) => r.inside.length).length,
    multiple: rows.filter((r) => r.inside.length > 1).length,
    worst: Object.fromEntries(
      ["gridErrorM", "pointErrorM", "yawErrorRad"].map((k) => [k, [worst(k).id, worst(k)[k]]]),
    ),
    rows,
  };
}
if (import.meta.main) {
  const report = audit();
  console.log(JSON.stringify(report, null, 2));
  if (report.rows.some((r) => Math.abs(r.yawErrorRad) > 5.1e-7 || Math.abs(r.gridErrorM) > 0.00051))
    process.exitCode = 1;
}
