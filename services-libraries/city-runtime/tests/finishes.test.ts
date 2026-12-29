import { expect, test } from "bun:test";
import {
  applyFinishes,
  Bark,
  Earth,
  Flags,
  Glass,
  Grass,
  Lime,
  Rock,
  Tile,
  Wood,
} from "../src/finishes";

test("the finish attribute keeps the material IDs used by existing geometry", () => {
  expect([Lime, Flags, Rock, Wood, Tile, Grass, Glass, Bark, Earth]).toEqual([
    1, 2, 3, 4, 5, 6, 7, 8, 9,
  ]);
});

test("the local branch stays literal between the shared finishes and contact shading", () => {
  const begin = "#include <begin_vertex>";
  const color = "#include <color_fragment>";
  const shader = {
    vertexShader: begin + "\n" + begin,
    fragmentShader: color + "\n" + color,
  };
  const branch = "else if(kind>8.5){ shade=1.; } // $&";
  applyFinishes(shader, "uniform sampler2D paper,contactMap;uniform vec2 fieldOrigin;", branch);
  expect(shader.vertexShader.split(begin)).toHaveLength(3);
  expect(shader.vertexShader.split("kind=finish;")).toHaveLength(2);
  const parts = shader.fragmentShader.split(color);
  expect(parts).toHaveLength(3);
  const body = parts[1]!;
  const local = body.indexOf(branch);
  expect(local).toBeGreaterThan(0);
  expect(body.indexOf("vec4 bark=")).toBeGreaterThan(0);
  expect(body.indexOf("vec4 bark=")).toBeLessThan(local);
  expect(body.indexOf("texture2D(contactMap,localUV)")).toBeGreaterThan(local);
});
