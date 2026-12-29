import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { collectReport } from "./catalog.mjs";

const asset = name => readFileSync(new URL("../assets/" + name, import.meta.url), "utf8");

export function renderReport(report) {
  const data = JSON.stringify(report).replaceAll("<", "\\u003c");
  return asset("status.html")
    .replace("/* STYLE */", () => asset("status.css") + "\n" + asset("stairs.css") + "\n" + asset("reality.css") + "\n" + asset("weights.css"))
    .replace("/* SCRIPT */", () => asset("stairs.js") + "\n" + asset("reality.js") + "\n" + asset("weights.js") + "\n" + asset("status.js"))
    .replace("/* DATA */", () => data);
}

export async function generate(service, { checkOnly = false } = {}) {
  const root = realpathSync(service);
  const test = join(root, "test");
  if (!statSync(root).isDirectory() || (!existsSync(test) && !existsSync(join(root, "package.json")))) {
    throw Error("请指定服务根目录，需包含 test/ 或 package.json");
  }
  if (existsSync(test) && (!statSync(test).isDirectory() || realpathSync(test) !== test)) {
    throw Error("test/ 必须是服务内的实际目录");
  }
  const report = await collectReport(root);
  if (checkOnly) return { report };
  const output = join(test, "dataset-status.html");
  const html = renderReport(report);
  mkdirSync(test, { recursive: true });
  const temp = join(test, `.dataset-status-${crypto.randomUUID()}.tmp`);
  try {
    writeFileSync(temp, html, { flag: "wx", mode: 0o600 });
    renameSync(temp, output);
  } finally {
    rmSync(temp, { force: true });
  }
  return { report, output };
}

if (import.meta.main) {
  const [service, mode, ...extra] = process.argv.slice(2);
  if (!service || service.startsWith("-") || (mode && mode !== "--check") || extra.length) {
    throw Error("用法：bun report.mjs <服务根目录> [--check]");
  }
  const { report, output } = await generate(service, { checkOnly: mode === "--check" });
  const { places, indexed, errors, totals, unlisted } = report;
  console.log(JSON.stringify({
    服务: report.service, 报告: output, 已建立索引: indexed, 汇总: totals,
    地点权重: report.weights, 楼梯: report.stairs?.totals, 待核影像组: report.pending.length,
    未登记目录: unlisted, 未关联图板: report.unassigned, 索引问题: errors,
    地点问题: places.filter(p => p.errors.length).map(p => ({ 地点: p.id, 问题: p.errors })),
  }, null, 2));
  if (totals.错误) process.exitCode = 1;
}
