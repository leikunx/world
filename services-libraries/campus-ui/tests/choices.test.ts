import { expect, test } from "bun:test";
import { choiceRow } from "../src/choices";
import { withDOM } from "./dom";

class ElementStub {
  textContent = "";
  className = "";
  onclick?: () => void;
  children: ElementStub[] = [];
  constructor(readonly tag: string) {}
  append(child: ElementStub) {
    this.children.push(child);
  }
}
const node = (tag: string) => new ElementStub(tag);

test("build one row in order, read the selection per button and apply before refresh", () => {
  const sheet = node("section");
  const changes: string[] = [];
  let size: "small" | "large" = "large";
  withDOM({ document: { createElement: node } }, () => {
    function show() {
      const option = choiceRow(
        sheet as unknown as HTMLElement,
        () => {
          changes.push("refresh " + size);
          show();
        },
        () => {
          changes.push("read " + size);
          return size;
        },
        (value) => {
          changes.push("set " + value);
          size = value;
        },
      );
      option("small", "Compact");
      option("large", "Full");
    }
    show();
    expect(changes).toEqual(["read large", "read large"]);
    const first = sheet.children[0]!;
    expect([first.tag, first.className]).toEqual(["div", "row"]);
    expect(first.children.map((b) => [b.tag, b.textContent, b.className])).toEqual([
      ["button", "Compact", ""],
      ["button", "Full", "solid"],
    ]);
    first.children[0]!.onclick!();
    expect(changes.slice(2)).toEqual(["set small", "refresh small", "read small", "read small"]);
    expect(sheet.children[1]!.children.map((b) => b.className)).toEqual(["solid", ""]);
    sheet.children[1]!.children[0]!.onclick!();
    expect(changes.slice(6)).toEqual(["set small", "refresh small", "read small", "read small"]);
    expect(sheet.children).toHaveLength(3);
  });
});

test("keep numeric options distinct from their labels and propagate the original error", () => {
  const sheet = node("main");
  const failed = new Error("unavailable");
  const changes: number[] = [];
  let paints = 0;
  withDOM({ document: { createElement: node } }, () => {
    const option = choiceRow<1 | 2>(
      sheet as unknown as HTMLElement,
      () => paints++,
      () => 1,
      (value) => {
        changes.push(value);
        throw failed;
      },
    );
    option(1, "One");
    option(2, "Two");
    const choices = sheet.children[0]!.children;
    expect(choices.map((e) => e.className)).toEqual(["solid", ""]);
    let thrown: unknown;
    try {
      choices[1]!.onclick!();
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBe(failed);
    expect(changes).toEqual([2]);
    expect(paints).toBe(0);
  });
});

test("each row follows its own live selection and applies even a previously selected option", () => {
  const sheet = node("section");
  const changes: string[] = [];
  let value = "a";
  const parent = sheet as unknown as HTMLElement;
  withDOM({ document: { createElement: node } }, () => {
    const one = choiceRow(
      parent,
      () => changes.push("draw first"),
      () => value,
      (v) => changes.push(v),
    );
    const two = choiceRow<string>(
      parent,
      () => changes.push("draw second"),
      () => "x",
      (v) => changes.push(v),
    );
    one("a", "A");
    value = "b";
    two("y", "Y");
    one("b", "B");
    const [first, second] = sheet.children;
    expect(first!.children.map((b) => b.className)).toEqual(["solid", "solid"]);
    expect(second!.children[0]!.className).toBe("");
    second!.children[0]!.onclick!();
    first!.children[0]!.onclick!();
    expect(changes).toEqual(["y", "draw second", "a", "draw first"]);
  });
});
