import { expect, test } from "bun:test";
import { addPostcard, postcardGrid, postcardJPEG } from "../src/postcards";
import { withDOM } from "./dom";

test("postcards fit either orientation and encode the drawn canvas once", () => {
  for (const [width, height, w, h] of [
    [1920, 1200, 1120, 700],
    [1200, 1920, 700, 1120],
    [2240, 1121, 1120, 561],
    [1119, 2240, 560, 1120],
    [1120, 1120, 1120, 1120],
    [391, 844, 391, 844],
  ] as const) {
    const source = { width, height };
    const calls: unknown[] = [];
    const canvas = {
      width: 0,
      height: 0,
      getContext(kind: string) {
        calls.push([kind, this.width, this.height]);
        return {
          drawImage(image: unknown, ...bounds: number[]) {
            calls.push([image === source, ...bounds]);
          },
        };
      },
      toDataURL(...args: unknown[]) {
        calls.push(args);
        return "encoded";
      },
    };
    withDOM(
      {
        document: {
          createElement(name: string) {
            calls.push(name);
            return canvas;
          },
        },
      },
      () => {
        expect(postcardJPEG(source as HTMLCanvasElement)).toBe("encoded");
        expect(calls).toEqual(["canvas", ["2d", w, h], [true, 0, 0, w, h], ["image/jpeg", 0.82]]);
        expect(source).toEqual({ width, height });
      },
    );
  }
});

test("a drawing failure stops encoding and reaches the caller", () => {
  const failure = new Error("draw");
  let encoded = false;
  const canvas = {
    getContext: () => ({
      drawImage() {
        throw failure;
      },
    }),
    toDataURL() {
      encoded = true;
    },
  };
  withDOM({ document: { createElement: () => canvas } }, () => {
    expect(() => postcardJPEG({ width: 1, height: 1 } as HTMLCanvasElement)).toThrow(failure);
    expect(encoded).toBe(false);
  });
});

class Element {
  children: Element[] = [];
  textContent = "";
  className = "";
  alt = "";
  src = "";
  onclick?: () => void;
  constructor(readonly tag: string) {}
  append(child: Element) {
    this.children.push(child);
  }
}

test("the grid preserves order, selects the original card and labels both images", () => {
  const parent = new Element("section");
  const host = parent as unknown as HTMLElement;
  const cards = [
    { name: "<same>", image: "first" },
    { name: "<same>", image: "second" },
  ];
  const picked: unknown[] = [];
  withDOM({ document: { createElement: (tag: string) => new Element(tag) } }, () => {
    postcardGrid(host, [], () => {
      throw new Error("empty");
    });
    expect(parent.children[0]!.children).toHaveLength(0);
    postcardGrid(host, cards, (card) => picked.push(card));
    expect(picked).toHaveLength(0);
    const grid = parent.children[1]!;
    expect([grid.tag, grid.className, grid.children.length]).toEqual(["div", "album", 2]);
    for (const i of [1, 0, 1]) {
      const item = grid.children[i]!;
      const card = cards[i]!;
      const [photo, caption] = item.children;
      expect(item.tag).toBe("button");
      expect([photo!.tag, photo!.alt, photo!.src]).toEqual(["img", card.name, card.image]);
      expect([caption!.tag, caption!.textContent]).toEqual(["span", card.name]);
      item.onclick!();
      expect(picked.at(-1)).toBe(card);
      addPostcard(host, card);
      const detail = parent.children.at(-1)!;
      expect([detail.tag, detail.alt, detail.src]).toEqual(["img", card.name, card.image]);
    }
    expect(picked).toHaveLength(3);
  });
});
