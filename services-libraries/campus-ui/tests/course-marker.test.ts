import { expect, test } from "bun:test";
import { courseMarker } from "../src/radar";
import { withDOM } from "./dom";

function setup() {
  let hidden = true;
  let left = "",
    top = "",
    content = "";
  const writes: string[] = [];
  const span = {
    get textContent() {
      return content;
    },
    set textContent(s: string) {
      writes.push("text");
      content = s;
    },
  };
  const marker = {
    get hidden() {
      return hidden;
    },
    set hidden(h: boolean) {
      writes.push("visibility");
      hidden = h;
    },
    style: {
      get left() {
        return left;
      },
      set left(s: string) {
        writes.push("left");
        left = s;
      },
      get top() {
        return top;
      },
      set top(s: string) {
        writes.push("top");
        top = s;
      },
    },
    querySelector: (name: string) => (name === "span" ? span : null),
  };
  const point = { x: 0, y: 0, z: 0 };
  const heights: number[] = [];
  const names: number[] = [];
  let label = "Turn";
  const update = courseMarker(
    marker as unknown as HTMLElement,
    () => ({ x: 10, z: 8 }),
    (_p, height) => {
      heights.push(height);
      return point;
    },
    (meters) => {
      names.push(meters);
      return label + " " + meters;
    },
  );
  return {
    marker,
    point,
    heights,
    names,
    span,
    writes,
    update,
    move(d: number) {
      update({ x: 10 + d, z: 8 });
    },
    rename() {
      label = "Finish";
    },
  };
}

test("quiet HUD frames leave coordinates, visibility and text alone", () => {
  withDOM({ innerWidth: 512, innerHeight: 512 }, () => {
    const { writes, marker, move, point, update, heights, span, rename } = setup();
    update();
    expect(writes).toEqual([]);
    expect(heights).toEqual([]);
    move(12.49);
    expect(marker.hidden).toBe(false);
    expect(marker.style.left).toBe("256px");
    expect(marker.style.top).toBe("256px");
    expect(span.textContent).toBe("Turn 12");
    writes.length = 0;
    point.x = 0.001;
    point.y = -0.001;
    for (let i = 0; i < 15; i++) move(12.49);
    expect(writes).toEqual([]);
    point.x = 0.5 / 256;
    move(12.49);
    expect(writes).toEqual(["left"]);
    expect(marker.style.left).toBe("257px");
    writes.length = 0;
    rename();
    move(12.5);
    expect(span.textContent).toBe("Finish 13");
    expect(writes).toEqual(["text"]);
    update();
    update();
    expect(marker.hidden).toBe(true);
    expect(writes).toEqual(["text", "visibility"]);
    move(12.5);
    expect(marker.hidden).toBe(false);
    // The host may also hide the marker while clearing a journey.
    marker.hidden = true;
    move(12.5);
    expect(marker.hidden).toBe(false);
  });
});

test("clip before rounding at every edge and use the current viewport", () => {
  const { point, marker, move } = setup();
  withDOM({ innerWidth: 512, innerHeight: 256 }, () => {
    for (const [x, y, z, on] of [
      [65, 110, -1, true],
      [447, 201, 1, true],
      [64.99, 120, 0, false],
      [447.01, 120, 0, false],
      [200, 109.99, 0, false],
      [200, 201.01, 0, false],
      [128, 128, 1.01, false],
      [128, 128, -1.01, false],
    ] as const) {
      Object.assign(point, { x: x / 256 - 1, y: 1 - y / 128, z });
      move(25);
      expect(marker.hidden).toBe(!on);
      if (on) expect([marker.style.left, marker.style.top]).toEqual([x + "px", y + "px"]);
    }
  });
  Object.assign(point, { x: 0, y: 0, z: 0 });
  withDOM({ innerWidth: 390, innerHeight: 844 }, () => {
    move(25);
    expect([marker.style.left, marker.style.top]).toEqual(["195px", "422px"]);
  });
});

test("the height follows the local distance and nearby points suppress captions", () => {
  withDOM({ innerWidth: 512, innerHeight: 512 }, () => {
    const { heights, names, move, update } = setup();
    move(2.999);
    expect(names).toEqual([]);
    for (const d of [3, 35, 100, 175, 230]) move(d);
    update({ x: 13, z: 12 });
    expect(heights).toEqual([2.8, 2.8, 35 * 0.08, 8, 14, 14, 2.8]);
    expect(names).toEqual([3, 35, 100, 175, 230, 5]);
  });
});
