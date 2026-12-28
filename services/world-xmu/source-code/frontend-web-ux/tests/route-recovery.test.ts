import { expect, test } from "bun:test";
import {
  closeRouteRecovery,
  openRouteRecovery,
  routeUnavailableLabel,
  walkRouteUnavailable,
} from "../src/pages/home/route-recovery";

function stub() {
  return { hidden: false, textContent: "", onclick: () => {}, focus: () => {} };
}

function recoveryDocument() {
  const destination = stub();
  const explanation = stub();
  const options = stub();
  const confirmation = { ...stub(), hidden: true, querySelector: () => explanation };
  const exitButton = stub();
  const returnButton = stub();
  const restartButton = stub();
  const confirm = stub();
  const back = stub();
  const cancel = stub();
  const elements = new Map([
    ["#routeRecoveryDestination", destination],
    [".route-recovery-options", options],
    [".route-recovery-confirmation", confirmation],
    ['[data-choice="exit"]', exitButton],
    ['[data-choice="return"]', returnButton],
    ['[data-choice="restart"]', restartButton],
    ["[data-confirm]", confirm],
    ["[data-back]", back],
    ["[data-cancel]", cancel],
  ]);
  let mounted = false;
  const dialog = Object.assign(new EventTarget(), {
    id: "",
    innerHTML: "",
    open: false,
    setAttribute() {},
    querySelector: (selector: string) => elements.get(selector) ?? null,
    showModal() {
      this.open = true;
    },
    close() {
      if (!this.open) return;
      this.open = false;
      dialog.dispatchEvent(new Event("close"));
    },
    remove() {
      mounted = false;
    },
  });
  const value = {
    createElement: () => dialog,
    getElementById: (id: string) => (mounted && id === dialog.id ? dialog : null),
    querySelector: (selector: string) =>
      mounted && dialog.open && selector === "#routeRecovery[open]" ? dialog : null,
    body: {
      append: () => {
        mounted = true;
      },
    },
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { configurable: true, value });
  return {
    dialog,
    destination,
    explanation,
    options,
    confirmation,
    exitButton,
    returnButton,
    restartButton,
    confirm,
    back,
    cancel,
    restore() {
      if (previous) Object.defineProperty(globalThis, "document", previous);
      else Reflect.deleteProperty(globalThis, "document");
    },
  };
}

const destination = "海韵学生公寓15号楼";

test("an exhausted or failed walk is unavailable while a planned or ready walk stays separate", () => {
  expect(walkRouteUnavailable(undefined)).toBe(false);
  expect(walkRouteUnavailable("planning")).toBe(false);
  expect(walkRouteUnavailable("ready")).toBe(false);
  expect(walkRouteUnavailable("direct")).toBe(true);
  expect(walkRouteUnavailable(undefined, true)).toBe(true);
  expect(routeUnavailableLabel).toBe("无法给出可走路线");
});

test("selecting a recovery action leaves the dialog open until a separate confirmation", async () => {
  const dom = recoveryDocument();
  try {
    const result = openRouteRecovery({ destination, canReturn: true, canRestart: true });
    expect(dom.destination.textContent).toBe(destination);
    expect(dom.dialog.innerHTML).toContain(routeUnavailableLabel);
    await expect(
      openRouteRecovery({ destination, canReturn: true, canRestart: true }),
    ).resolves.toBeUndefined();
    dom.returnButton.onclick();
    expect(dom.dialog.open).toBe(true);
    expect(dom.options.hidden).toBe(true);
    expect(dom.confirmation.hidden).toBe(false);
    expect(dom.confirm.textContent).toBe("确认返回");
    dom.back.onclick();
    dom.confirm.onclick();
    expect(dom.dialog.open).toBe(true);
    expect(dom.options.hidden).toBe(false);
    dom.restartButton.onclick();
    expect(dom.explanation.textContent).toContain(destination);
    expect(dom.confirm.textContent).toBe("确认在楼外开始");
    dom.confirm.onclick();
    expect(await result).toBe("restart");
    expect(dom.dialog.open).toBe(false);
  } finally {
    dom.restore();
  }
});

test("showing only a checked return anchor still requires confirmation", async () => {
  const dom = recoveryDocument();
  try {
    const result = openRouteRecovery({ destination, canReturn: true, canRestart: false });
    expect(dom.restartButton.hidden).toBe(true);
    dom.restartButton.onclick();
    expect(dom.options.hidden).toBe(false);
    dom.returnButton.onclick();
    dom.confirm.onclick();
    expect(await result).toBe("return");
  } finally {
    dom.restore();
  }
});

test("a verified field exit offers a confirmed walk toward basketball from the current position", async () => {
  const dom = recoveryDocument();
  try {
    const result = openRouteRecovery({
      destination,
      canReturn: false,
      canRestart: false,
      canExit: true,
    });
    expect(dom.options.hidden).toBe(false);
    expect(dom.exitButton.hidden).toBe(false);
    dom.exitButton.onclick();
    expect(dom.dialog.open).toBe(true);
    expect(dom.confirm.textContent).toBe("确认步行出场");
    expect(dom.explanation.textContent).toContain("从当前位置步行");
    expect(dom.explanation.textContent).toContain("按住前进键或向前推摇杆，经球场开口走向篮球场");
    expect(dom.explanation.textContent).toContain(`通往「${destination}」的步行路线仍未找到`);
    dom.confirm.onclick();
    expect(await result).toBe("exit");
  } finally {
    dom.restore();
  }
});

test("staying put or invalidating a pending route dismisses it without an action", async () => {
  const dom = recoveryDocument();
  try {
    const noAnchors = openRouteRecovery({ destination, canReturn: false, canRestart: false });
    expect(dom.options.hidden).toBe(true);
    expect(dom.exitButton.hidden).toBe(true);
    dom.exitButton.onclick();
    expect(dom.confirmation.hidden).toBe(true);
    expect(dom.confirm.textContent).toBe("");
    dom.cancel.onclick();
    expect(await noAnchors).toBeUndefined();

    const pending = openRouteRecovery({ destination, canReturn: false, canRestart: true });
    expect(dom.returnButton.hidden).toBe(true);
    dom.restartButton.onclick();
    closeRouteRecovery();
    dom.confirm.onclick();
    expect(await pending).toBeUndefined();
  } finally {
    dom.restore();
  }
});
