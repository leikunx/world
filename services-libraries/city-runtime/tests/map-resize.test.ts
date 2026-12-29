import { expect, test } from "bun:test";
import { observeMap } from "../src/map-selection";

function fixture(
  run: (
    dialog: HTMLDialogElement,
    field: HTMLElement,
    events: string[],
    notify: () => void,
  ) => void,
) {
  const saved = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  const events: string[] = [];
  const field = { clientWidth: 320, clientHeight: 556 } as HTMLElement;
  const listeners = new Set<() => void>();
  const dialog = {
    open: true,
    contains: (node: HTMLElement) => node === field,
    addEventListener(name: string, handler: () => void, options?: AddEventListenerOptions) {
      events.push((options?.once ? "once " : "add ") + name);
      listeners.add(handler);
    },
    removeEventListener(name: string, handler: () => void) {
      if (listeners.delete(handler)) events.push("remove " + name);
    },
    dispatchEvent(event: Event) {
      if (event.type === "close") for (const handler of listeners) handler();
    },
  };
  let notify: () => void;
  class Observer {
    constructor(callback: () => void) {
      notify = callback;
    }
    observe(node: HTMLElement) {
      events.push(node === field ? "observe" : "wrong field");
    }
    disconnect() {
      events.push("disconnect");
    }
  }
  try {
    Object.defineProperty(globalThis, "ResizeObserver", { configurable: true, value: Observer });
    run(dialog as unknown as HTMLDialogElement, field, events, () => notify());
    expect(listeners.size).toBe(0);
  } finally {
    if (saved) Object.defineProperty(globalThis, "ResizeObserver", saved);
    else Reflect.deleteProperty(globalThis, "ResizeObserver");
  }
}

test("a queued close leaves the reopened map responsive until its own dismissal", () => {
  fixture((dialog, field, events, notify) => {
    const stop = observeMap(
      dialog,
      field,
      () => events.push("cancel"),
      (w, h) => events.push(w + "x" + h),
    );
    dialog.dispatchEvent(new Event("close"));
    notify();
    Object.assign(field, { clientWidth: 612, clientHeight: 300 });
    notify();
    expect(events).toEqual(["observe", "add close", "320x556", "612x300"]);
    dialog.open = false;
    notify();
    dialog.dispatchEvent(new Event("close"));
    dialog.dispatchEvent(new Event("close"));
    dialog.open = true;
    notify();
    stop();
    expect(events.slice(4)).toEqual(["cancel", "disconnect", "remove close"]);
  });
});

test("ignore empty fields and retire a replaced map even when the dialog stays open", () => {
  fixture((dialog, field, events, notify) => {
    observeMap(
      dialog,
      field,
      () => events.push("cancel"),
      () => events.push("resize"),
    );
    Object.assign(field, { clientWidth: 0 });
    notify();
    Object.assign(field, { clientWidth: 640, clientHeight: 0 });
    notify();
    Object.assign(field, { clientHeight: 400 });
    dialog.contains = () => false;
    notify();
    dialog.dispatchEvent(new Event("close"));
    expect(events).toEqual(["observe", "add close", "cancel", "disconnect", "remove close"]);
  });
});

test("switching maps releases the observer once even if cancellation throws", () => {
  fixture((dialog, field, events, notify) => {
    const error = new Error("cancel");
    const stop = observeMap(
      dialog,
      field,
      () => {
        events.push("cancel");
        throw error;
      },
      () => events.push("resize"),
    );
    expect(stop).toThrow(error);
    expect(stop).not.toThrow();
    notify();
    dialog.open = false;
    dialog.dispatchEvent(new Event("close"));
    expect(events).toEqual(["observe", "add close", "cancel", "disconnect", "remove close"]);
  });
});
