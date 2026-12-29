import { expect, test } from "bun:test";
import { createOverlay, keyTarget } from "../src/overlay";

function withDOM(globals: Record<string, unknown>, run: () => void) {
  const saved = new Map(
    Object.keys(globals).map(
      (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
    ),
  );
  try {
    for (const [key, value] of Object.entries(globals))
      Object.defineProperty(globalThis, key, { configurable: true, value });
    run();
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

test("opening a different sheet replaces its contents without resuming the walk", () => {
  const calls: string[] = [];
  const sheet = Object.assign(new EventTarget(), {
    open: false,
    scrollTop: 28,
    offsetLeft: 12,
    offsetWidth: 75,
    offsetTop: 20,
    offsetHeight: 48,
    showModal() {
      calls.push("open");
      this.open = true;
    },
    close() {
      calls.push("close");
      this.open = false;
    },
  });
  const close = { onclick: () => {} };
  const content = { replaceChildren: () => calls.push("reset") };
  const sheetTitle = { textContent: "" };
  const elements: Record<string, unknown> = { sheet, close, content, sheetTitle };
  const document = {
    getElementById: (id: string) => elements[id],
    querySelectorAll: () => [],
    exitPointerLock: () => calls.push("release"),
  };
  const window = { dispatchEvent: (e: Event) => calls.push(e.type) };
  const overlay = createOverlay({ icon() {}, pause: "suspend", resume: "play" });
  withDOM({ document, window }, () => {
    overlay.initUI();
    expect(Object.is(overlay.openSheet("one"), content)).toBe(true);
    expect(calls).toEqual(["reset", "release", "suspend", "open"]);
    sheet.scrollTop = 42;
    overlay.openSheet("two");
    expect(sheet.scrollTop).toBe(0);
    expect(sheetTitle.textContent).toBe("two");
    expect(keyTarget({} as KeyboardEvent)).toBe(true);
    const click = (clientX: number, clientY: number) =>
      sheet.dispatchEvent(Object.assign(new Event("click"), { clientX, clientY }));
    click(12, 20);
    click(87, 68);
    expect(sheet.open).toBe(true);
    click(88, 68);
    expect(sheet.open).toBe(false);
    close.onclick();
    expect(calls.slice(4)).toEqual(["reset", "close", "play"]);
    overlay.openSheet("three");
    const cancel = new Event("cancel", { cancelable: true });
    sheet.dispatchEvent(cancel);
    expect(cancel.defaultPrevented).toBe(true);
    expect(calls.slice(-2)).toEqual(["close", "play"]);
    expect(sheet.open).toBe(false);
  });
});

test("a toast only cancels the previous timer of its own overlay", () => {
  const a = createOverlay({ icon() {}, pause: "a-stop", resume: "a-play" });
  const b = createOverlay({ icon() {}, pause: "b-stop", resume: "b-play" });
  const timers = new Map<number, () => void>();
  let id = 0;
  const delays: number[] = [];
  const window = {
    setTimeout(fn: () => void, ms: number) {
      delays.push(ms);
      timers.set(++id, fn);
      return id;
    },
  };
  const clearTimeout = (key: number) => timers.delete(key);
  const one = { hidden: true, textContent: "" };
  const two = { hidden: true, textContent: "" };
  let current = one;
  const document = { getElementById: () => current };
  withDOM({ document, window, clearTimeout }, () => {
    a.toast("first");
    current = two;
    b.toast("second", 400);
    current = one;
    a.toast("updated", 0);
    expect(delays).toEqual([2500, 400, 0]);
    expect([...timers.keys()]).toEqual([2, 3]);
    timers.get(2)!();
    expect(two.hidden).toBe(true);
    expect(one).toEqual({ hidden: false, textContent: "updated" });
    timers.get(3)!();
    expect(one.hidden).toBe(true);
  });
});
