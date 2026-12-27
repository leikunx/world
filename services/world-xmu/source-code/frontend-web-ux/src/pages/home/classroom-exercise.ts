import "./classroom-exercise.css";

const prices = [8, 12, 16];
const baseline = 12;
const quantity = (price: number) => 132 - 6 * price;
const graphX = (quantity: number) => 50 + quantity * 2.65;
const graphY = (price: number) => 158 - price * 6.28;

export function openClassroomExercise(prompt: HTMLButtonElement) {
  const dialog = document.createElement("dialog");
  dialog.id = "demandExercise";
  dialog.setAttribute("aria-labelledby", "demandTitle");
  dialog.setAttribute("aria-describedby", "demandDirections");
  dialog.innerHTML = `
    <p class="demand-room">钟铭选楼 202 · 经济学原理</p>
    <h2 id="demandTitle">给食堂套餐试调价</h2>
    <p id="demandDirections">试两个价格，看看一天的需求量怎么变。价格和份数均为课堂示例。</p>
    <figure class="demand-board" aria-labelledby="demandCurve">
      <figcaption id="demandCurve">需求曲线</figcaption>
      <svg viewBox="0 0 350 207" aria-hidden="true">
        <path class="demand-grid" d="M50 32H315M50 95H315M117 32V158M183 32V158M249 32V158M315 32V158"/>
        <path class="demand-axes" d="M50 29V158H316M46 32H50M46 95H50M183 158V162M315 158V162"/>
        <text x="50" y="19">价格 P</text>
        <text x="246" y="197">数量 Q（份）</text>
        <g class="demand-ticks">
          <text x="30" y="36">20</text><text x="30" y="99">10</text>
          <text x="36" y="163">0</text><text x="176" y="176">50</text><text x="304" y="176">100</text>
        </g>
        <path class="demand-line" d="M${graphX(quantity(20))} ${graphY(20)}L${graphX(100)} ${graphY((132 - 100) / 6)}"/>
        <circle id="demandPoint" cx="0" cy="0" r="6"/>
      </svg>
    </figure>
    <fieldset>
      <legend>套餐价格（模拟单位）</legend>
      <div class="demand-prices">
        ${prices.map((price) => `<button type="button" aria-pressed="false">${price}</button>`).join("")}
      </div>
    </fieldset>
    <p id="demandResult" role="status" aria-atomic="true"></p>
    <button type="button" class="demand-close">继续参观</button>`;

  const point = dialog.querySelector<SVGCircleElement>("#demandPoint")!;
  const result = dialog.querySelector<HTMLParagraphElement>("#demandResult")!;
  const choices = dialog.querySelectorAll<HTMLButtonElement>(".demand-prices button");
  let selected = baseline;
  function show(price: number) {
    const orders = quantity(price);
    const change = orders - quantity(selected);
    choices.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(price === prices[i])),
    );
    point.style.transform = `translate(${graphX(orders)}px, ${graphY(price)}px)`;
    const summary = `${price} 模拟单位 · 预计 ${orders} 份/天`;
    if (price !== selected)
      result.textContent = `${summary}，比 ${selected} 单位时${change > 0 ? "多" : "少"} ${Math.abs(change)} 份。`;
    else if (!result.textContent) result.textContent = `${summary}。`;
    selected = price;
  }
  choices.forEach((button, i) => {
    button.onclick = () => show(prices[i]!);
  });
  dialog.querySelector<HTMLButtonElement>(".demand-close")!.onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    dialog.remove();
    if (!prompt.hidden) prompt.focus({ preventScroll: true });
  });
  show(baseline);
  document.body.append(dialog);
  dialog.showModal();
  choices[1]!.focus({ preventScroll: true });
}
