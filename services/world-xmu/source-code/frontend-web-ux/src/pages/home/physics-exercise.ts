import "./physics-exercise.css";
import { physicsRoom } from "./physics-seat-plan";

const period = 4;
const questionTime = 1;
const omega = (2 * Math.PI) / period;

// Both values are per unit amplitude, with time measured in seconds.
export function oscillatorAt(time: number) {
  return { displacement: Math.cos(omega * time), velocity: -omega * Math.sin(omega * time) };
}

const choices = [
  {
    id: "positive-extreme",
    label: "在正向最大位移处，暂时静止",
    correct: false,
    feedback: "曲线的最高点在第 0 秒。再找第 1 秒的虚线与曲线相交的位置。",
  },
  {
    id: "positive-crossing",
    label: "经过平衡位置，向正方向运动",
    correct: false,
    feedback: "位移读对了。看看交点右侧的曲线，随时间增加，位移是在增大还是减小？",
  },
  {
    id: "negative-crossing",
    label: "经过平衡位置，向负方向运动",
    correct: true,
    feedback:
      "答对了。第 1 秒是四分之一周期，x = A cos(π/2) = 0。曲线向下穿过横轴，位移正在减小，所以速度为负。",
  },
] as const;

export function physicsAnswer(id: string) {
  return choices.find((choice) => choice.id === id);
}

const plotX = (time: number) => 40 + time * 67;
const plotY = (displacement: number) => 66 - displacement * 42;
const curve = Array.from({ length: 65 }, (_, i) => {
  const time = (i * period) / 64;
  return `${i === 0 ? "M" : "L"}${plotX(time).toFixed(2)},${plotY(oscillatorAt(time).displacement).toFixed(2)}`;
}).join("");
const markedX = plotX(questionTime);
const markedY = plotY(oscillatorAt(questionTime).displacement);

export function openPhysicsExercise(trigger: HTMLElement, onClose?: () => void): HTMLDialogElement {
  const existing = document.querySelector<HTMLDialogElement>("#physicsExercise[open]");
  if (existing) return existing;

  const dialog = document.createElement("dialog");
  dialog.id = "physicsExercise";
  dialog.setAttribute("aria-labelledby", "physicsExerciseTitle");
  dialog.innerHTML = `
    <p class="physics-room">${physicsRoom.code} 教室 · ${physicsRoom.course} · 游戏练习</p>
    <h2 id="physicsExerciseTitle">${physicsRoom.topic}</h2>
    <figure class="physics-board">
      <figcaption><strong>${physicsRoom.formula}</strong><span>周期 T = ${period} s</span></figcaption>
      <svg viewBox="0 0 348 139" role="img" aria-labelledby="physicsGraphTitle physicsGraphDesc">
        <title id="physicsGraphTitle">振子的位移随时间变化</title>
        <desc id="physicsGraphDesc">位移从正向最大值开始，向下经过第 1 秒的横轴交点，到第 2 秒达到最低点。之后曲线上升，在第 4 秒回到起点。</desc>
        <path class="physics-grid" d="M40 24H308M40 108H308M174 17V113M241 17V113M308 17V113"/>
        <path class="physics-axes" d="M40 14V114M34 66H316"/>
        <path class="physics-mark" d="M${markedX} 17V115"/>
        <path class="physics-curve" d="${curve}"/>
        <circle class="physics-point" cx="${markedX}" cy="${markedY}" r="5"/>
        <text x="23" y="15">x</text><text x="13" y="29">+A</text><text x="14" y="112">−A</text>
        <g class="physics-ticks"><text x="40" y="131">0</text><text x="107" y="131">1</text><text x="174" y="131">2</text><text x="241" y="131">3</text><text x="308" y="131">4</text></g>
        <text x="318" y="71">t/s</text>
      </svg>
    </figure>
    <form>
      <fieldset>
        <legend>第 ${questionTime} 秒时，振子在哪里，往哪边运动？</legend>
        ${choices.map(({ id, label }) => `<label><input type="radio" name="physicsAnswer" value="${id}" required><span>${label}</span></label>`).join("")}
      </fieldset>
      <p class="physics-feedback" role="status" aria-atomic="true"></p>
      <div class="physics-actions">
        <button type="submit">检查答案</button>
        <button type="button" class="physics-close">合上练习册</button>
      </div>
    </form>`;

  const form = dialog.querySelector<HTMLFormElement>("form")!;
  const feedback = dialog.querySelector<HTMLParagraphElement>(".physics-feedback")!;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const choice = form.querySelector<HTMLInputElement>("input:checked");
    if (!choice) return;
    const result = physicsAnswer(choice.value);
    if (!result) return;
    feedback.dataset.result = result.correct ? "correct" : "retry";
    feedback.textContent = result.feedback;
  });
  form.addEventListener("change", () => {
    delete feedback.dataset.result;
    feedback.textContent = "";
  });
  dialog.querySelector<HTMLButtonElement>(".physics-close")!.onclick = () => dialog.close();
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      onClose?.();
      if (trigger.isConnected && !trigger.closest("[hidden]"))
        trigger.focus({ preventScroll: true });
    },
    { once: true },
  );

  document.body.append(dialog);
  dialog.showModal();
  form.querySelector<HTMLInputElement>("input")!.focus({ preventScroll: true });
  return dialog;
}
