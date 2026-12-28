import "./haiyun-meal.css";

const meals = [
  { id: "rice", label: "米饭套餐" },
  { id: "noodle", label: "面食套餐" },
] as const;

export type HaiyunMealId = (typeof meals)[number]["id"];

type MealOptions = {
  hasTray: boolean;
  onOrder: (meal: HaiyunMealId) => boolean;
  onClose?: () => void;
};

export function openHaiyunMeal(trigger: HTMLElement, options: MealOptions): HTMLDialogElement {
  const existing = document.querySelector<HTMLDialogElement>("#haiyunMeal[open]");
  if (existing) return existing;

  const dialog = document.createElement("dialog");
  dialog.id = "haiyunMeal";
  dialog.setAttribute("aria-labelledby", "haiyunMealTitle");
  dialog.setAttribute("aria-describedby", "haiyunMealContext");
  dialog.innerHTML = `
    <h2 id="haiyunMealTitle">海韵一期餐厅 · 游戏点餐</h2>
    <p id="haiyunMealContext">一楼窗口 · 模拟餐单，无需付款。</p>
    ${
      options.hasTray
        ? "<p>已取餐。沿过道前往窗边座位。</p>"
        : `<form id="haiyunMealOrder">
        <fieldset>
          <legend>选一份餐</legend>
          ${meals
            .map(
              ({ id, label }, index) => `
            <label><input type="radio" name="meal" value="${id}" required${index === 0 ? " autofocus" : ""}>
              <span>${label}</span>
            </label>`,
            )
            .join("")}
        </fieldset>
        <p class="haiyun-meal-status" role="status"></p>
      </form>`
    }
    <div class="haiyun-meal-actions">
      ${options.hasTray ? "" : '<button type="submit" form="haiyunMealOrder">选好，取餐</button>'}
      <button type="button" class="haiyun-meal-close"${options.hasTray ? " autofocus" : ""}>
        ${options.hasTray ? "关闭" : "取消"}
      </button>
    </div>`;

  const form = dialog.querySelector<HTMLFormElement>("form");
  if (form) {
    const status = form.querySelector<HTMLParagraphElement>(".haiyun-meal-status")!;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!dialog.open) return;
      const value = form.querySelector<HTMLInputElement>("input:checked")?.value;
      const meal = meals.find((choice) => choice.id === value);
      if (!meal) return;
      if (options.onOrder(meal.id)) dialog.close();
      else status.textContent = "这次点餐没有完成。请回到一楼窗口再试。";
    });
    form.addEventListener("change", () => {
      status.textContent = "";
    });
  }
  dialog.querySelector<HTMLButtonElement>(".haiyun-meal-close")!.onclick = () => dialog.close();
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      options.onClose?.();
      if (trigger.isConnected && !trigger.closest("[hidden]"))
        trigger.focus({ preventScroll: true });
    },
    { once: true },
  );

  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
