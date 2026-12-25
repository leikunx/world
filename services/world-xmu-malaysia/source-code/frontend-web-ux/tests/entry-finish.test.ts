import { expect, test } from "bun:test";
import { gatehouses } from "../src/gatehouses";
import { entrance } from "../src/entry";
import { Finish, Model, type Paint } from "../src/kit";
import { checkpoint, rise, stairReturn, upper, lower } from "../src/survey";

const shades = (color: Paint) => (typeof color === "number" ? [color] : [...color]);
const brightness = (color: number) => ((color >> 16) + ((color >> 8) & 255) + (color & 255)) / 3;

test("001 both roofs have a dark recess, two unequal pans and a divider towards the gate", () => {
  const pans = [[], []] as [number[], number[]];
  const ribs: number[] = [];
  const backgrounds: number[] = [];
  class Roof extends Model {
    override place(...args: Parameters<Model["place"]>) {
      const [, x, y, z, w, h, d, color] = args;
      if (Math.abs(Math.abs(x) - checkpoint.house) > 4.5 || y + rise < 4.38 || z !== 0) return;
      const maximum = Math.max(...shades(color).map(brightness));
      if (w > 8 && d > 5.5 && maximum < 98) backgrounds.push(x);
      if (d > 2.5 && d < 4 && w > 1.3) (x < 0 ? pans[0] : pans[1]).push(w);
      if (d > 3 && d < 4.3 && w < 0.4 && maximum > 145) ribs.push(x);
      expect(y + rise + h / 2).toBeLessThanOrEqual(4.63);
    }
  }
  gatehouses(new Roof());
  expect(backgrounds).toHaveLength(2);
  expect(ribs).toHaveLength(2);
  expect(ribs[0]).toBeCloseTo(-ribs[1]!, 4);
  expect(Math.abs(ribs[0]!)).toBeLessThan(checkpoint.house);
  expect(pans[0]).toEqual(pans[1]);
  expect(pans[0]).toHaveLength(2);
  expect(Math.max(...pans[0]) / Math.min(...pans[0])).toBeGreaterThan(1.5);
});

test("035 the sloping bed sits in shadow between pale stone returns", () => {
  const signs = new Set<number>();
  class Flight extends Model {
    override quad(...args: Parameters<Model["quad"]>) {
      const [a, b, c, , color, finish] = args;
      if (
        a[2] <= upper ||
        b[2] < lower ||
        Math.abs(a[0]) < stairReturn.inner ||
        Math.abs(a[0]) > stairReturn.inner + stairReturn.width ||
        c[0] - a[0] < 1 ||
        a[1] - b[1] < 3
      )
        return;
      expect(finish).toBe(Finish.HonedStone);
      for (const paint of shades(color)) expect(brightness(paint)).toBeLessThan(80);
      signs.add(Math.sign(a[0]));
    }
  }
  entrance(new Flight());
  expect([...signs].sort()).toEqual([-1, 1]);
});
