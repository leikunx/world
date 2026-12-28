import { expect, test } from "bun:test";
import { MeshLambertMaterial } from "three";
import { Builder, type Library } from "../src/kit";
import { flatCarving } from "../src/shuren-exhibition";
import { tablets } from "../src/sizhen";

type Strip = { center: number; y: number; width: number; height: number; opacity: number };

test("weathered carving ink tapers, wanders and breaks at irregular intervals in both detail levels", () => {
  const columns = new Map<number, Strip[]>();
  const context = {
    fillStyle: "",
    globalAlpha: 1,
    fillText() {
      expect(this.globalAlpha).toBe(1);
    },
    fillRect(x: number, y: number, width: number, height: number) {
      if (this.fillStyle !== "#83a68d68") return;
      const center = (x + width / 2) / canvas.width;
      const column = Math.round(((0.959 - center) * 27) / 0.9);
      const strip = {
        center,
        y: y / canvas.height,
        width: width / canvas.width,
        height: height / canvas.height,
        opacity: this.globalAlpha,
      };
      const strips = columns.get(column);
      if (strips) strips.push(strip);
      else columns.set(column, [strip]);
    },
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => canvas },
  });

  const library = { materials: { plain: new MeshLambertMaterial() } } as unknown as Library;
  try {
    for (const low of [false, true]) {
      columns.clear();
      flatCarving(new Builder(library, low), tablets[1]);
      for (const strips of columns.values()) {
        const fragments: Strip[][] = [];
        const gaps: number[] = [];
        for (const strip of strips) {
          const fragment = fragments.at(-1);
          const previous = fragment?.at(-1);
          const gap = previous ? strip.y - previous.y - previous.height : 0;
          if (fragment && gap < 1e-8) fragment.push(strip);
          else {
            fragments.push([strip]);
            if (previous) gaps.push(gap);
          }
        }

        expect(fragments.length).toBeGreaterThanOrEqual(3);
        expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.008);
        let tapered = 0;
        let wandering = 0;
        let faded = 0;
        for (const fragment of fragments) {
          const first = fragment[0]!;
          const last = fragment.at(-1)!;
          const widths = fragment.map(({ width }) => width);
          const centers = fragment.map(({ center }) => center);
          const opacities = fragment.map(({ opacity }) => opacity);
          if (Math.max(...widths) > Math.max(first.width, last.width)) tapered++;
          if (Math.max(...centers) - Math.min(...centers) > 0.0004) wandering++;
          if (Math.min(...opacities) < Math.max(...opacities) / 2) faded++;
        }
        expect(tapered).toBeGreaterThan(fragments.length / 2);
        expect(wandering).toBeGreaterThan(fragments.length / 2);
        expect(faded).toBeGreaterThan(fragments.length / 2);
      }
      expect(columns.size).toBeGreaterThan(0);
    }
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "document", descriptor);
    else Reflect.deleteProperty(globalThis, "document");
  }
});
