import { editionQuery } from "../edition";
import { drop, riseCount } from "../field-plan";
import { gym, threshold } from "../gym-plan";
import evidence from "../../../../data/survey/field-measurements.json";

function median(rows: number[][]) {
  const items = rows.map((v) => v[2]!).sort((a, b) => a - b);
  return (items[items.length / 2 - 1]! + items[items.length / 2]!) / 2;
}

export function section(canvas: HTMLCanvasElement, report: HTMLElement, notes: HTMLElement) {
  const ctx = canvas.getContext("2d")!;
  const { track, court } = evidence.surfaceSamples;
  const lower = median(track),
    upper = median(court);
  const podium = threshold - gym.base;
  const base = 417,
    m = 46,
    deck = base - drop * m,
    door = deck - m * podium;
  ctx.resetTransform();
  ctx.fillStyle = "#e6eee7";
  ctx.fillRect(0, 0, 840, 564);
  ctx.strokeStyle = "#8ca7a3";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 7]);
  for (const y of [base, deck, door]) {
    ctx.beginPath();
    ctx.moveTo(27, y);
    ctx.lineTo(814, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(35, base);
  ctx.lineTo(181, base);
  function climb(x: number, y: number, w: number, h: number, count: number, rest: number) {
    const depth = (w - rest) / count;
    for (let i = 1; i <= count; i++) {
      ctx.lineTo(x, y - (h * i) / count);
      x += depth + (i === count / 2 ? rest : 0);
      ctx.lineTo(x, y - (h * i) / count);
    }
  }
  climb(181, base, 171, drop * m, riseCount, 22);
  ctx.lineTo(490, deck);
  climb(490, deck, 177, podium * m, 2 * gym.perFlight, 21);
  ctx.lineTo(807, door);
  ctx.lineTo(807, 445);
  ctx.lineTo(35, 445);
  ctx.closePath();
  ctx.fillStyle = "#c8d4c5";
  ctx.strokeStyle = "#436860";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#b95e45";
  ctx.fillRect(35, base, 145, 14);
  ctx.fillStyle = "#608e76";
  ctx.fillRect(352, deck, 138, 13);
  ctx.fillStyle = "#884734";
  ctx.fillRect(667, door, 140, 13);
  ctx.font = "bold 29px system-ui";
  ctx.fillStyle = "#193e4e";
  ctx.textAlign = "center";
  ctx.fillText("田径场", 104, base - 22);
  ctx.fillText("馆前平台", 420, deck - 22);
  ctx.fillText("体育馆门厅", 734, door - 22);
  ctx.fillText("约 " + drop.toFixed(1) + " 米", 330, 388);
  ctx.fillText("约 " + podium.toFixed(1) + " 米", 645, 248);
  ctx.textAlign = "left";
  ctx.fillStyle = "#395d5b";
  ctx.font = "25px system-ui";
  ctx.fillText("踏步示意 · 横向未按比例", 34, 55);
  ctx.fillText("篮球场与馆前平台同高", 34, 98);
  ctx.fillText("跑道", 35, 516);
  ctx.textAlign = "right";
  ctx.fillText("馆内", 805, 516);
  ctx.strokeStyle = "#526d6b";
  ctx.beginPath();
  ctx.moveTo(122, 507);
  ctx.lineTo(720, 507);
  ctx.lineTo(699, 498);
  ctx.moveTo(720, 507);
  ctx.lineTo(699, 516);
  ctx.stroke();
  canvas.setAttribute(
    "aria-label",
    "从田径场上行约 3 米到馆前平台，再沿北阶上行约 3.1 米到体育馆门厅。均为场景估算。",
  );
  report.innerHTML =
    "<strong>跑道比馆前平台低约 " +
    drop.toFixed(1) +
    ' 米</strong><span>按照片估算，馆前另有两段台阶。<a href="/?place=terrace' +
    editionQuery +
    '">去跑道看石阶 ↗</a></span>';
  notes.innerHTML =
    "GEDTM30 地面样本中位数为田径场 " +
    lower.toFixed(1) +
    " 米（" +
    track.length +
    " 点）、篮球场 " +
    upper.toFixed(1) +
    " 米（" +
    court.length +
    ' 点）。约 30 米的栅格会平滑挡墙。模型按<a href="https://www.icswb.com/h/107279/20260628/983745.html" target="_blank" rel="noreferrer">现场照片</a>估算了高差，不能用于实测。';
}
