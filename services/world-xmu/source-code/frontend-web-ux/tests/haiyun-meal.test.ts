import { expect, test } from "bun:test";
import { openHaiyunMeal, type HaiyunMealId } from "../src/pages/home/haiyun-meal";

function withMealDocument(
  run: (dom: {
    trigger: HTMLElement;
    choice: string;
    triggerHidden: boolean;
    focused: boolean;
    mounted: { open: boolean } | undefined;
    status: { textContent: string };
    submit: () => boolean;
    change: () => void;
    cancel: () => void;
  }) => void,
) {
  const status = { textContent: "" };
  const closeButton = { onclick: () => {} };
  const state = {
    choice: "",
    triggerHidden: true,
    focused: false,
    mounted: undefined as { open: boolean } | undefined,
    status,
    trigger: {
      isConnected: true,
      closest: () => (state.triggerHidden ? {} : null),
      focus: () => {
        state.focused = true;
      },
    } as unknown as HTMLElement,
    submit() {
      const event = new Event("submit", { cancelable: true });
      form.dispatchEvent(event);
      return event.defaultPrevented;
    },
    change: () => form.dispatchEvent(new Event("change")),
    cancel: () => closeButton.onclick(),
  };
  const form = Object.assign(new EventTarget(), {
    querySelector: (selector: string) =>
      selector === "input:checked" ? (state.choice ? { value: state.choice } : null) : status,
  });
  const dialog = Object.assign(new EventTarget(), {
    id: "",
    innerHTML: "",
    open: false,
    attributes: new Map<string, string>(),
    setAttribute(name: string, value: string) {
      this.attributes.set(name, value);
    },
    getAttribute(name: string) {
      return this.attributes.get(name) ?? null;
    },
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
      dialog.dispatchEvent(new Event("close"));
    },
    remove() {
      state.mounted = undefined;
    },
    querySelector(selector: string) {
      if (selector === "form") return this.innerHTML.includes("<form") ? form : null;
      if (selector === ".haiyun-meal-close") return closeButton;
      return null;
    },
  });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: () => (dialog.open ? state.mounted : null),
      createElement: () => dialog,
      body: { append: (item: { open: boolean }) => (state.mounted = item) },
    },
  });
  try {
    run(state);
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}

test("the first-floor game menu validates and submits one order to the current counter", () => {
  withMealDocument((dom) => {
    const orders: HaiyunMealId[] = [];
    let accepted = false;
    let closed = 0;
    const options = {
      hasTray: false,
      onOrder: (meal: HaiyunMealId) => {
        orders.push(meal);
        return accepted;
      },
      onClose: () => {
        closed++;
        dom.triggerHidden = false;
      },
    };
    const dialog = openHaiyunMeal(dom.trigger, options);
    expect(dialog.id).toBe("haiyunMeal");
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute("aria-describedby")).toBe("haiyunMealContext");
    expect(dialog.innerHTML).toContain("海韵一期餐厅 · 游戏点餐");
    expect(dialog.innerHTML).toContain('id="haiyunMealContext">一楼窗口 · 模拟餐单，无需付款。');
    expect(dialog.innerHTML).toContain("米饭套餐");
    expect(dialog.innerHTML).toContain("面食套餐");
    expect(dialog.innerHTML).toContain('value="rice" required autofocus');
    expect(openHaiyunMeal(dom.trigger, options)).toBe(dialog);

    expect(dom.submit()).toBe(true);
    dom.choice = "invalid";
    dom.submit();
    expect(orders).toEqual([]);
    dom.choice = "rice";
    dom.submit();
    expect(orders).toEqual(["rice"]);
    expect(dialog.open).toBe(true);
    expect(dom.status.textContent).toContain("请回到一楼窗口");
    expect(closed).toBe(0);
    dom.choice = "noodle";
    dom.change();
    expect(dom.status.textContent).toBe("");

    accepted = true;
    dom.submit();
    dom.submit();
    expect(orders).toEqual(["rice", "noodle"]);
    expect(dialog.open).toBe(false);
    expect(dom.mounted).toBeUndefined();
    expect(closed).toBe(1);
    expect(dom.focused).toBe(true);
  });
});

test("closing before confirmation leaves the order untouched", () => {
  withMealDocument((dom) => {
    let orders = 0;
    const dialog = openHaiyunMeal(dom.trigger, {
      hasTray: false,
      onOrder: () => {
        orders++;
        return true;
      },
    });
    dom.choice = "rice";
    dom.cancel();
    expect(orders).toBe(0);
    expect(dialog.open).toBe(false);
    expect(dom.focused).toBe(false);
  });
});

test("a visitor with a tray gets directions without another order form", () => {
  withMealDocument((dom) => {
    let orders = 0;
    const dialog = openHaiyunMeal(dom.trigger, {
      hasTray: true,
      onOrder: () => {
        orders++;
        return true;
      },
    });
    expect(dialog.innerHTML).toContain("沿过道前往窗边座位");
    expect(dialog.innerHTML).not.toContain("<form");
    expect(dialog.innerHTML).not.toContain("选好，取餐");
    expect(dialog.innerHTML).toContain('class="haiyun-meal-close" autofocus');
    expect(dom.submit()).toBe(false);
    dom.cancel();
    expect(orders).toBe(0);
    expect(dialog.open).toBe(false);
  });
});
