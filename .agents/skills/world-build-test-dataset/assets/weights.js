// Uses the same fully local, text-only rendering helpers as the image viewer.
const scoreLabels = { earned: "已证通过", missing: "缺实证", pending: "有据待核", failed: "已确认失败" };
const scoreText = (n, digits = 2) => n.toFixed(digits).replace(/\.?0+$/, "");
function weightFilters() {
  const plan = report.weights;
  if (!plan) return [];
  const items = plan.scopes.slice(1).map(s => [s.label + "地点", p => p.importance.tier === s.label]);
  if (plan.score) for (const key of ["missing", "pending", "failed"]) {
    items.push([scoreLabels[key], p => p.score[key] > 0]);
  }
  return items;
}

function weightSummary() {
  const plan = report.weights;
  if (!plan) return;
  sort.add(new Option("权重从高到低", "weight"));
  const block = el("section", "weights");
  block.id = "weights";
  block.setAttribute("aria-label", "地点权重与游戏验收");
  const score = plan.score;
  const head = el("div", "weight-head");
  head.append(el("h3", "", plan.draft ? "地点权重草案 · 尚未计分" : "地点加权 · 满分 100 分"));
  if (score) {
    sort.add(new Option("未得分从多到少", "gap"));
    head.append(el("strong", "", scoreText(score.earned) + " 分"),
      el("span", "", score.label + " · " + score.rubric + " · 原表 " + scoreText(score.original) + " 分"),
      el("span", "", "按新权重回算，未重新测游戏"));
  } else if (!plan.draft) head.append(el("span", "", "尚无完整游戏验收记录"));
  block.append(head);
  if (score) {
    const bar = el("div", "point-bar");
    bar.setAttribute("aria-hidden", "true");
    const keys = el("div", "score-keys");
    for (const [key, label] of Object.entries(scoreLabels)) {
      const part = el("span", "points-" + key);
      part.style.flexGrow = score[key];
      bar.append(part);
      const value = label + " " + scoreText(score[key]) + " 分";
      const tag = key === "earned" ? el("span", "points-" + key, value) :
        button(value, "points-" + key, () => {
          sort.value = "gap";
          direction = "";
          selected = {};
          current = "";
          applyFilter(filter.value === label ? "全部地点" : label);
          $("workspace").scrollIntoView({ block: "start" });
        });
      if (key !== "earned") filterButtons.set(label, tag);
      keys.append(tag);
    }
    block.append(bar, keys);
  }
  const groups = el("div", "pills");
  for (const s of plan.scopes.slice(1)) {
    const key = s.label + "地点";
    const label = s.label + " " + s.count + " 处 · " + scoreText(100 * s.total / plan.total) + " 分";
    const b = button(label, "pill", () => {
      applyFilter(filter.value === key ? "全部地点" : key);
      $("workspace").scrollIntoView({ block: "start" });
    });
    groups.append(b);
    filterButtons.set(key, b);
  }
  const more = details("计分依据与分档覆盖");
  more.append(el("p", "", plan.note), el("p", "", "版本 " + plan.version + " · 总权重 " + plan.total +
    " · 每处满分为 100 × 地点权重 ÷ 总权重。地点得分按原判据通过的计分单位占比折算。未验证项保留在分母内。"));
  if (score) {
    more.append(el("p", "", "本次按 " + score.checks + " 项复算，加权总分 " + scoreText(score.earned, 10) +
      "。缺实证需先找现场依据，有据待核需核对证据和观察条件，确认失败才表示已测出差异。分数不能代替通行、存档、性能与发布验收。"));
    if (score.disputes) more.append(el("p", "lack", "同一线上对照有 " + score.disputes +
      " 项历史判断不一致，暂不列线上差值。"));
    more.append(el("p", "", "候选客户端 " + score.client.slice(0, 12) + " · 验收表 " + score.lock.slice(0, 12) +
      " · 实测原件 " + score.source.slice(0, 12) + " · 权重 " + plan.digest.slice(0, 12)));
  }
  for (const s of plan.scopes) {
    const rate = n => scoreText(100 * n / s.total) + "%";
    more.append(el("p", "", s.label + " " + s.photoCount + " / " + s.count + " 处有实景。按权重统计，实景 " +
      rate(s.real) + "，即梦生成 " + rate(s.generated) + "，合格白模 " + rate(s.white) + "，合格五视图 " + rate(s.sheet) + "。"));
  }
  groups.append(more);
  block.append(groups);
  $("metrics").after(block);
}

function weightDetail(p) {
  const w = p.importance, score = p.score;
  const value = score ? "已证 " + scoreText(score.earned, 3) + " / " : "满分 ";
  const line = (report.weights.draft ? "草案 · " : "") + w.tier + " · 权重 " + w.weight + " · " +
    value + scoreText(100 * w.weight / report.weights.total, 3) + " 分";
  const box = details(line + (score ? "　查看 " + score.checks.length + " 项判据" : "　查看理由"));
  box.className = "weight-detail";
  box.append(el("p", "", w.reason));
  if (w.routes.length) box.append(el("p", "muted", "关联路线 " + w.routes.join("、") +
    (w.scenes.length ? "　·　日常场景 " + w.scenes.join("、") : "")));
  if (score) {
    const rows = [...score.checks].sort((a, b) =>
      (a.kind === "earned") - (b.kind === "earned") || b.units - a.units);
    for (const item of rows) {
      const row = el("div", "score-row");
      row.append(el("strong", "points-" + item.kind, scoreLabels[item.kind] + " · " +
        scoreText(score.limit * item.units / score.total, 3) + " 分"),
        el("span", "", item.id + " · " + item.dimension + " · " + item.grade + " 级　" + item.criterion));
      box.append(row);
    }
  }
  return box;
}
