import { expect, test } from "bun:test";
import {
  openPhysicsExercise,
  oscillatorAt,
  physicsAnswer,
} from "../src/pages/home/physics-exercise";
import { physicsRoom } from "../src/pages/home/physics-seat-plan";

test("the game 203 exercise reads the same cosine as the physics blackboard", () => {
  expect(physicsRoom).toMatchObject({ code: "203", course: "大学物理", formula: "x = A cos ωt" });
  expect(oscillatorAt(0).displacement).toBe(1);
  expect(oscillatorAt(1).displacement).toBeCloseTo(0, 12);
  expect(oscillatorAt(1).velocity).toBeCloseTo(-Math.PI / 2, 12);
  expect(oscillatorAt(2).displacement).toBe(-1);
  expect(oscillatorAt(3).velocity).toBeCloseTo(Math.PI / 2, 12);
  expect(oscillatorAt(4).displacement).toBe(1);
  expect(physicsAnswer("positive-extreme")?.feedback).toContain("第 0 秒");
  expect(physicsAnswer("positive-crossing")?.correct).toBe(false);
  expect(physicsAnswer("negative-crossing")?.correct).toBe(true);
  expect(physicsAnswer("negative-crossing")?.feedback).toContain("速度为负");
  expect(physicsAnswer("")).toBeUndefined();
});

test("checking, retrying and closing a seated exercise restore the prompt once", () => {
  let focused = "";
  let disposed = 0;
  let value = "";
  let hidden = true;
  const prompt = {
    isConnected: true,
    closest: () => (hidden ? {} : null),
    focus: () => (focused = "seat prompt"),
  };
  const feedback = { dataset: {} as Record<string, string>, textContent: "" };
  const button = { onclick: () => {} };
  const input = { focus: () => (focused = "first option") };
  const form = Object.assign(new EventTarget(), {
    querySelector: (selector: string) =>
      selector === "input:checked" ? (value ? { value } : null) : input,
  });
  let mounted: EventTarget | undefined;
  const dialog = Object.assign(new EventTarget(), {
    id: "",
    innerHTML: "",
    open: false,
    setAttribute() {},
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
      dialog.dispatchEvent(new Event("close"));
    },
    remove() {
      mounted = undefined;
    },
    querySelector: (selector: string) =>
      ({ form, ".physics-feedback": feedback, ".physics-close": button })[
        selector as "form" | ".physics-feedback" | ".physics-close"
      ],
  });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: {
      querySelector: () => (dialog.open ? mounted : null),
      createElement: () => dialog,
      body: { append: (item: EventTarget) => (mounted = item) },
    },
  });
  try {
    const trigger = prompt as unknown as HTMLElement;
    const first = openPhysicsExercise(trigger, () => {
      disposed++;
      hidden = false;
    });
    expect(first.id).toBe("physicsExercise");
    expect(first.open).toBe(true);
    expect(first.innerHTML).toContain("x = A cos ωt");
    expect(first.innerHTML).toContain("周期 T = 4 s");
    expect(first.innerHTML).toContain("第 1 秒时");
    expect(first.innerHTML).toContain('role="status"');
    expect(focused).toBe("first option");
    expect(openPhysicsExercise(trigger)).toBe(first);

    const submit = () => {
      const event = new Event("submit", { cancelable: true });
      form.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    };
    submit();
    expect(feedback.textContent).toBe("");
    value = "positive-crossing";
    submit();
    expect(feedback.dataset.result).toBe("retry");
    expect(feedback.textContent).toContain("位移读对了");
    form.dispatchEvent(new Event("change"));
    expect(feedback.dataset.result).toBeUndefined();
    expect(feedback.textContent).toBe("");
    value = "negative-crossing";
    submit();
    expect(feedback.dataset.result).toBe("correct");
    expect(feedback.textContent).toStartWith("答对了");

    button.onclick();
    expect(mounted).toBeUndefined();
    expect(first.open).toBe(false);
    expect(disposed).toBe(1);
    expect(focused).toBe("seat prompt");
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
