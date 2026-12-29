import { expect, test } from "bun:test";
import { createCityPage } from "../src/page";

const labels = { failed: "Load failed", retry: "Try again", aerial: "Fly", ground: "Walk" };

class Control {
  hidden = true;
  title = "";
  children: Control[] = [];
  attrs: Record<string, string> = {};
  onclick?: () => void;
  text = "";
  set textContent(value: string) {
    this.children = [];
    this.text = value;
  }
  append(button: Control) {
    this.children.push(button);
  }
  setAttribute(key: string, value: string) {
    this.attrs[key] = value;
  }
}

function onPage(check: (view: ReturnType<typeof fixture>) => void) {
  const page = fixture();
  const saved = new Map(
    Object.keys(page.globals).map(
      (key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
    ),
  );
  try {
    for (const [key, value] of Object.entries(page.globals))
      Object.defineProperty(globalThis, key, { configurable: true, value });
    check(page);
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

function fixture() {
  const controls = { notice: new Control(), waiting: new Control(), aerial: new Control() };
  const dataset: Record<string, string> = {};
  const events: unknown[] = [];
  let next = 0;
  const timers = new Map<number, () => void>();
  const globals = {
    document: {
      getElementById(key: keyof typeof controls) {
        events.push(key);
        return controls[key];
      },
      documentElement: { dataset },
      createElement(tag: string) {
        events.push(tag);
        return new Control();
      },
    },
    console: { error: (err: unknown) => events.push(err) },
    location: {
      reload() {
        events.push("reload");
      },
    },
    window: {
      setTimeout(fn: () => void, ms: number) {
        events.push(ms);
        timers.set(++next, fn);
        return next;
      },
    },
    clearTimeout(id: number) {
      events.push(["clear", id]);
      timers.delete(id);
    },
  };
  return { controls, dataset, events, globals, timers };
}

test("the page waits for a scene and reads its actual view after each toggle", () => {
  onPage(({ controls, dataset, events }) => {
    let ready = false;
    const scene = {
      high: false,
      blocked: false,
      toggle() {
        events.push("toggle");
        if (!this.blocked) this.high = !this.high;
      },
      aerial() {
        events.push("read");
        return this.high;
      },
    };
    const { fly } = createCityPage(() => (ready ? scene : undefined), labels);
    fly();
    expect(events).toEqual([]);
    ready = true;
    for (const [blocked, flag, text] of [
      [false, true, "Walk"],
      [false, false, "Fly"],
      [true, false, "Fly"],
    ] as const) {
      scene.blocked = blocked;
      fly();
      expect(dataset.aerial).toBe(String(flag));
      expect(controls.aerial.attrs).toEqual({ "aria-pressed": String(flag), "aria-label": text });
      expect(controls.aerial.title).toBe(text + " (V)");
      expect(events.splice(0)).toEqual(["toggle", "read", "aerial"]);
    }
  });
});

test("each failure replaces the retry action and reloads only on click", () => {
  onPage(({ controls: { waiting }, events }) => {
    const { failure } = createCityPage(() => undefined, labels);
    const error = new Error("network");
    for (const reason of [error, null]) {
      failure(reason);
      expect(waiting.hidden).toBe(false);
      expect(waiting.text).toBe("Load failed");
      expect(waiting.children).toHaveLength(1);
      const button = waiting.children[0]!;
      expect(button.text).toBe("Try again");
      expect(events.shift()).toBe(reason);
      expect(events.splice(0)).toEqual(["waiting", "button"]);
      button.onclick!();
      expect(events.splice(0)).toEqual(["reload"]);
    }
  });
});

test("replacing a notice restarts only that page's timer", () => {
  onPage(({ controls: { notice }, events, timers }) => {
    const a = createCityPage(() => undefined, labels);
    const b = createCityPage(() => undefined, labels);
    a.notice("one");
    b.notice("two");
    a.notice("<three>");
    expect(events).toEqual([
      "notice",
      ["clear", 0],
      3200,
      "notice",
      ["clear", 0],
      3200,
      "notice",
      ["clear", 1],
      3200,
    ]);
    expect([...timers.keys()]).toEqual([2, 3]);
    expect(notice.text).toBe("<three>");
    expect(notice.hidden).toBe(false);
    timers.get(3)!();
    expect(notice.hidden).toBe(true);
  });
});
