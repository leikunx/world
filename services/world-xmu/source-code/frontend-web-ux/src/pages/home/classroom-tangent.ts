import "./classroom-tangent.css";
import { stampDate } from "./stamp-book";
import {
  angleText,
  curvePoint,
  graphEnd,
  graphStart,
  tangentAt,
  tangentSegment,
  tangentSteps,
} from "./classroom-tangent-graph";

type WindowView = () => Promise<Blob>;
const windowCaption = "二楼楼梯平台望向思明校区图书馆总馆";
const path = Array.from({ length: tangentSteps + 1 }, (_, i) => {
  const { x, y } = curvePoint(i);
  return `${i === 0 ? "M" : "L"}${x},${y.toFixed(2)}`;
}).join("");

async function cardImage(image: HTMLImageElement, date: string, equation: string) {
  const paper = document.createElement("canvas");
  paper.width = 672;
  paper.height = 530;
  const ink = paper.getContext("2d")!;
  ink.fillStyle = "#f8f1df";
  ink.fillRect(0, 0, paper.width, paper.height);
  ink.drawImage(image, 16, 16, 640, 360);
  ink.fillStyle = "#213b31";
  ink.font = "bold 25px system-ui";
  ink.fillText("庄汉水楼 203 · 高等数学课程卡", 20, 419);
  ink.font = "18px system-ui";
  ink.fillText(equation, 20, 453);
  ink.fillText(date + " · 厦门大学思明校区", 20, 486);
  ink.font = "15px system-ui";
  ink.fillText(windowCaption + " · 游戏窗景", 20, 511);
  return new Promise<Blob | null>((resolve) => paper.toBlob(resolve, "image/jpeg", 0.87));
}

export function openClassroomTangent(prompt: HTMLButtonElement, captureWindow?: WindowView) {
  const dialog = document.createElement("dialog");
  dialog.id = "classroomTangent";
  dialog.setAttribute("aria-labelledby", "tangentTitle");
  dialog.innerHTML = `
    <p class="tangent-room">庄汉水楼 203 · 高等数学</p>
    <h2 id="tangentTitle">找一条水平切线</h2>
    <div class="tangent-challenge">
      <p id="tangentDirections">拖动粉笔沿余弦曲线找水平切线，松手看斜率。也可用方向键移动、回车确认。</p>
      <figure class="tangent-board">
        <figcaption>y = cos x</figcaption>
        <div class="tangent-plot">
          <input type="range" min="0" max="${tangentSteps}" step="1" value="16"
            aria-label="粉笔位置" aria-describedby="tangentDirections">
          <svg viewBox="0 0 376 185" aria-hidden="true">
            <path class="tangent-grid" d="M34 45H342M34 147H342M111 28V154M188 28V154M265 28V154M342 28V154"/>
            <path class="tangent-axes" d="M34 28V154M27 96H348M30 45H34M30 147H34"/>
            <text x="26" y="24">y</text><text x="354" y="101">x</text>
            <text x="15" y="50">1</text><text x="7" y="152">−1</text>
            <g class="tangent-ticks">
              <text x="34" y="173">0</text><text x="111" y="173">π/2</text>
              <text x="188" y="173">π</text><text x="265" y="173">3π/2</text>
              <text x="342" y="173">2π</text>
            </g>
            <path class="tangent-curve" d="${path}"/>
            <path class="tangent-line"/>
            <circle class="tangent-chalk" r="6"/>
          </svg>
        </div>
      </figure>
      <button type="button" class="tangent-confirm">查看斜率</button>
    </div>
    <p id="tangentResult" role="status" aria-atomic="true"></p>
    <figure class="tangent-card" aria-labelledby="tangentCardTitle" hidden>
      <img alt="从庄汉水楼二楼楼梯平台的窗户望向思明校区图书馆总馆" width="640" height="360" hidden>
      <figcaption>
        <h3 id="tangentCardTitle" tabindex="-1">高等数学课程卡</h3>
        <time></time>
        <p class="tangent-equation"></p>
        <p>${windowCaption} · 游戏窗景</p>
        <p class="tangent-card-status" role="status"></p>
        <a class="tangent-save" hidden>下载课程卡</a>
      </figcaption>
    </figure>
    <button type="button" class="tangent-close">继续参观</button>`;

  const challenge = dialog.querySelector<HTMLElement>(".tangent-challenge")!;
  const card = dialog.querySelector<HTMLElement>(".tangent-card")!;
  const cardTitle = card.querySelector<HTMLElement>("#tangentCardTitle")!;
  const cardStatus = card.querySelector<HTMLElement>(".tangent-card-status")!;
  const save = card.querySelector<HTMLAnchorElement>(".tangent-save")!;
  const image = card.querySelector<HTMLImageElement>("img")!;
  const slider = dialog.querySelector<HTMLInputElement>("input")!;
  const graph = dialog.querySelector<SVGSVGElement>("svg")!;
  const chalk = graph.querySelector<SVGCircleElement>(".tangent-chalk")!;
  const line = graph.querySelector<SVGPathElement>(".tangent-line")!;
  const result = dialog.querySelector<HTMLParagraphElement>("#tangentResult")!;
  const close = dialog.querySelector<HTMLButtonElement>(".tangent-close")!;
  let drag: { id: number; start: number } | undefined;
  let windowUrl = "";
  let downloadUrl = "";

  function showPoint(step: number) {
    const { x, y } = curvePoint(step);
    chalk.setAttribute("cx", String(x));
    chalk.setAttribute("cy", String(y));
    line.setAttribute("d", tangentSegment(step));
    slider.setAttribute("aria-valuetext", `x = ${angleText(step)}`);
  }

  async function earnCard(equation: string) {
    const date = stampDate(Date.now()).slice(0, 10);
    const time = card.querySelector("time")!;
    time.dateTime = time.textContent = date;
    card.querySelector(".tangent-equation")!.textContent = equation;
    challenge.hidden = true;
    card.hidden = false;
    cardTitle.focus({ preventScroll: true });
    cardStatus.textContent = "正在生成窗景…";
    try {
      const blob = await captureWindow?.();
      if (!dialog.open) return;
      if (!blob) throw new Error("Window view unavailable");
      windowUrl = URL.createObjectURL(blob);
      image.src = windowUrl;
      await image.decode();
      if (!dialog.open) return;
      image.hidden = false;
      cardStatus.textContent = "";
      const download = await cardImage(image, date, equation);
      if (!dialog.open || !download) return;
      downloadUrl = URL.createObjectURL(download);
      save.href = downloadUrl;
      save.download = `庄汉水楼203-高等数学-${date}.jpg`;
      save.hidden = false;
    } catch {
      if (dialog.open)
        cardStatus.textContent = "窗景暂不可用。出教室回到楼梯平台，就能从大窗看到总馆。";
    }
  }

  function check() {
    if (!card.hidden) return;
    const { position, horizontal, slope } = tangentAt(slider.valueAsNumber);
    const angle = angleText(position);
    if (horizontal) {
      slider.valueAsNumber = position;
      showPoint(position);
      result.textContent = "斜率 = 0，找到水平切线了。";
      void earnCard(`x = ${angle} 时，y′ = −sin x = 0`);
      return;
    }
    result.textContent = `斜率 ≈ ${slope.toFixed(2).replace("-", "−")}，切线向右${slope > 0 ? "上升" : "下降"}。再试试。`;
  }

  function pointUnder(event: PointerEvent) {
    const matrix = graph.getScreenCTM();
    if (!matrix) return;
    const { x } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const progress = Math.min(1, Math.max(0, (x - graphStart) / (graphEnd - graphStart)));
    slider.valueAsNumber = Math.round(progress * tangentSteps);
    showPoint(slider.valueAsNumber);
  }

  graph.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    graph.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, start: slider.valueAsNumber };
    slider.focus({ preventScroll: true });
    pointUnder(event);
  };
  graph.onpointermove = (event) => {
    if (drag?.id === event.pointerId) pointUnder(event);
  };
  graph.onpointerup = (event) => {
    if (drag?.id !== event.pointerId) return;
    pointUnder(event);
    drag = undefined;
    check();
  };
  graph.onpointercancel = graph.onlostpointercapture = (event) => {
    if (drag?.id !== event.pointerId) return;
    slider.valueAsNumber = drag.start;
    drag = undefined;
    showPoint(slider.valueAsNumber);
  };
  slider.oninput = () => showPoint(slider.valueAsNumber);
  slider.onkeydown = (event) => {
    if (event.key !== "Enter" || event.repeat) return;
    event.preventDefault();
    check();
  };
  dialog.querySelector<HTMLButtonElement>(".tangent-confirm")!.onclick = check;
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    if (windowUrl) URL.revokeObjectURL(windowUrl);
    // Allow the browser to finish a download started just before dismissal.
    if (downloadUrl) setTimeout(() => URL.revokeObjectURL(downloadUrl), 10000);
    dialog.remove();
    if (!prompt.hidden) prompt.focus({ preventScroll: true });
  };
  document.body.append(dialog);
  showPoint(slider.valueAsNumber);
  dialog.showModal();
  slider.focus({ preventScroll: true });
}
