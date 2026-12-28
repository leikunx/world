import { expect, test } from "bun:test";
import { ShaderLib, Vector4 } from "three";
import { clockGallery, eastLip } from "../src/clock-gallery-plan";
import { polishedPaving } from "../src/clock-paving";

test("the clock deck has continuous dark bands with pale squares at their intersections", () => {
  const material = polishedPaving();
  const shader = { ...ShaderLib.phong, uniforms: {} } as Parameters<
    typeof material.onBeforeCompile
  >[0];
  material.onBeforeCompile(shader, {} as Parameters<typeof material.onBeforeCompile>[1]);

  const layout = shader.uniforms.clockPavingLayout?.value;
  expect(layout).toBeInstanceOf(Vector4);
  const { x: frontRow, y: centerColumn, z: tile, w: halfBand } = layout as Vector4;
  const pitch = 2 * tile;
  expect(frontRow).toBeGreaterThan(clockGallery.bronzeX - clockGallery.wallX);
  expect(frontRow + halfBand).toBeLessThan(eastLip - clockGallery.wallX);
  expect(frontRow - 2 * pitch).toBeGreaterThan(0.14);
  expect(centerColumn).toBe(0);
  expect(2 * pitch + halfBand).toBeLessThan(clockGallery.width / 2);
  expect(3 * pitch - halfBand).toBeGreaterThan(clockGallery.width / 2);
  expect((2 * halfBand) / tile).toBeGreaterThan(0.1);
  expect((2 * halfBand) / tile).toBeLessThan(0.2);

  const fragment = shader.fragmentShader;
  expect(fragment).toContain("(point.xz-clockPavingLayout.xy)/clockPavingLayout.z");
  expect(fragment).toContain("fract(tile+.5)");
  expect(fragment).toContain("fract(tile*.5+.5)");
  expect(fragment).toContain("fwidth(point.xz)");
  expect(fragment).toContain("float inlay=slab*step(.14,point.x);");
  expect(fragment).toContain("float square=inlay*bands.x*bands.y;");
  expect(fragment).toContain("float stripe=inlay*(bands.x+bands.y)-square;");
  expect(fragment).toContain("square*.8");
  expect(fragment.indexOf("square*.8")).toBeLessThan(fragment.indexOf("castLight*"));
});
