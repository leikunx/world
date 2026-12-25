// Offline reading copy of the frozen production assessment. No game or reference pixels.
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { format } from "prettier";
import { loadCampus, summarize } from "./score.mjs";
import { restore } from "./replay.mjs";

import { revisionFor } from "./revisions.mjs";
const report = process.argv.find((a) => a.startsWith("--run="))?.slice(6) ?? "首测";
const initial = report === "首测";
const online = /^线上-[a-f0-9]{12}$/.test(report);
assert(initial || online || /^\d{2}-[\p{Script=Han}a-zA-Z0-9]+$/u.test(report), "验收目录名无效");
const folder = join(fileURLToPath(new URL("../../../../not-code/验收/", import.meta.url)), report);
const read = (file) => readFileSync(join(folder, file), "utf8");
const snapshot = JSON.parse(read("观测.json"));
const correction = JSON.parse(read("../01-球场与导向/线上同条件复核.json"));
const campus = loadCampus({ verifyMedia: false });
const live = revisionFor(campus, snapshot.dataset);
const compute = (run) => {
  const branch = revisionFor(campus, run.dataset);
  return summarize(branch.cases, restore(run, branch).observations);
};
const { summary: s, rows, details } = compute(snapshot);
const revised = compute(correction).summary;
const n = s.现实;
if (initial) {
  assert.equal(snapshot.version, correction.version);
  assert.equal(snapshot.html, correction.html);
  assert.equal(snapshot.version, "e87827ce0e7e3e1a7900f09af0abc2865b90c09d");
  assert.equal(s.正式综合分, null);
} else if (online) {
  assert(/^[a-f0-9]{40}$/.test(snapshot.version) && report.endsWith(snapshot.version.slice(0, 12)));
} else {
  assert(
    snapshot.version.startsWith("本机 ") && snapshot.version.endsWith(snapshot.html.slice(0, 16)),
  );
}
assert.equal(s.地点数, 242);
const escape = Bun.escapeHTML;
const md = (fn) =>
  Bun.markdown
    .html(read(fn + ".md"))
    .replace(/<h1>.*?<\/h1>/, "")
    .replaceAll('href="逐地点.md"', 'href="#places"')
    .replaceAll('href="逐路段.md"', 'href="#routes"')
    .replaceAll("<table>", '<div tabindex="0" class="scroll"><table>')
    .replaceAll("</table>", "</table></div>");
const dims = ["结构", "材质", "环境", "交互", "空间"];
const individual = details
  .map((d, i) => {
    const p = live.index.地点[i];
    assert.equal(p.编号, d.地点);
    const group = rows.filter((row) => row.地点 === p.编号);
    const label = snapshot.reviews[p.编号]?.说明 ?? "没有可复核的游戏实测记录。";
    const evidenceNote = (it) => snapshot.supplement?.ratings[p.编号]?.[it.编号]?.[1];
    const ratio = (item) => item.通过 + "/" + item.适用;
    const id = p.编号;
    const issues = group.filter((o) => o.等级 !== "C" && o.状态 === "失败");
    const search = [p.目录, ...p.别名, p.代码].join(" ");
    return `<tr data-place="${id}" data-query="${escape(search)}" data-type="${p.类型}" data-failed="${issues.length}" data-left="${d.现实.未验证}">
 <td><button class="show" aria-expanded="false" aria-controls="facts-${id}"><span>${id}</span> ${escape(p.名称)}</button></td>
 <td class="num">${d.已证实分.toFixed(2)}</td><td>${d.现实.覆盖率.toFixed(1)}%</td>
 ${dims.map((dim) => "<td>" + ratio(d.维度[dim]) + "</td>").join("")}
 <td class="${issues.length ? "warn" : ""}">${issues.length}</td>
 <td>${d.现实.未验证}</td></tr>
 <tr class="facts" id="facts-${id}" hidden><td colspan="10">
 <p>${escape(label)}</p>
 <p>${p.优先级}　·　${p.类型}　·　模型 ${d.模型.适用 ? ratio(d.模型) : "无"}　·　<a href="../../../test/dataset/${encodeURIComponent(p.目录)}/07-测试用例/回归测试.json">查看用例</a></p>
 <ul>${group.map((it) => `<li><b class="${it.状态 === "失败" ? "warn" : it.状态 === "通过" ? "ok" : ""}">${it.状态}</b>　${escape(it.编号)} · ${it.维度} · ${it.等级} / ${escape(it.来源)}　${escape(it.预期)}${evidenceNote(it) ? `<br>实测　${escape(evidenceNote(it))}` : ""}</li>`).join("")}</ul></td></tr>`;
  })
  .join("");
const scale = 100 / n.适用;
const pct = (x) => x.toFixed(2) + "%";
const original = readFileSync(join(import.meta.dir, "baseline.template.html"), "utf8");
// Keep the archived six-column route tables reproducible. The newer paired
// report combines the segment and its endpoints, and compares both directions.
const template = snapshot.supplement
  ? original
      .replace(
        "</body>",
        `<script>
      for (const table of document.querySelectorAll("#summary table")) {
        const fields = [...table.querySelectorAll("thead th")].map(th => th.textContent.trim());
        for (const row of table.querySelectorAll("tbody tr")) {
          [...row.cells].forEach((cell,i) => { cell.dataset.field = fields[i]; });
        }
      }
    </script></body>`,
      )
      .replace(
        "</style>",
        readFileSync(join(import.meta.dir, "paired-report.css"), "utf8") + "</style>",
      )
  : original;
const parts = {
  version: initial || online ? snapshot.version.slice(0, 12) : snapshot.html.slice(0, 16),
  date: initial
    ? live.index.日期
    : new Date(snapshot.day).toLocaleDateString("sv-SE", { timeZone: "Asia/Shanghai" }) +
      " 北京时间",
  title: initial ? "线上首测总分报告" : online ? "线上复测总分报告" : "本机复测总分报告",
  caption: initial || online ? "线上版本总分报告" : "本机候选总分报告",
  scoreLabel: initial ? "首次已证实分" : "本次已证实分",
  compareLabel: initial ? "原版本补测及勘误后" : "首测版本补测及勘误后",
  status:
    (s.正式综合分 === null
      ? "正式综合分仍待核。"
      : "正式综合分 " + s.正式综合分.toFixed(4) + "。") +
    "未验证项留在分母，模型回归单列。" +
    (initial ? "首测只记录基线，未触发发布。" : ""),
  coverageLabel: initial ? "首测覆盖率" : "本次覆盖率",
  versionLabel: initial ? "首测快照" : online ? "线上快照" : "本机快照",
  note: initial
    ? '两次都使用同一份线上快照。补测了球场折返，纠正了网带可见性记录。下文保留首测原值。<a href="../01-球场与导向/线上同条件复核.json">查看补测记录</a>'
    : (online
        ? "本页记录复测时玩家可访问的版本，后续上线不会改写此快照。"
        : "本页记录本机测试。发布结果另行核验。") + '<a href="../首测/index.html">查看线上首测</a>',
  dataset: live.index.版本,
  first: s.已证实分.toFixed(4),
  corrected: revised.已证实分.toFixed(4),
  coverage: pct(n.覆盖率),
  passed: n.通过,
  failed: n.失败,
  pending: n.未验证,
  widthPass: pct(n.通过 * scale),
  widthFail: pct(n.失败 * scale),
  locationCount: s.地点数,
  items: n.适用.toLocaleString("en-US"),
  home: initial
    ? md("README")
    : md("README")
        .replaceAll("<pre>", '<pre style="white-space:pre-wrap;overflow-wrap:anywhere">')
        .replaceAll("<code>", '<code style="overflow-wrap:anywhere">'),
  individual,
  routes: md("逐路段"),
};
const html = await format(
  template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    assert(key in parts, key);
    return String(parts[key]);
  }),
  { parser: "html", printWidth: 100, htmlWhitespaceSensitivity: "css" },
);
const target = join(folder, "index.html");
if (process.argv.includes("--check"))
  assert.equal(read("index.html"), html, "请按观测数据重新生成报告");
else {
  const temp = target + ".new";
  writeFileSync(temp, html, { flag: "wx" });
  renameSync(temp, target);
}
console.log("Verified score report", target, s.已证实分, revised.已证实分, rows.length);
