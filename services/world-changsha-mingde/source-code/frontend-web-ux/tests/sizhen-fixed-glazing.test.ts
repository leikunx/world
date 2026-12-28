import { expect, test } from "bun:test";
import { Box3, Vector3 } from "three";
import { revisedGround } from "../src/edition";
import { Builder, type Library } from "../src/kit";
import { allowed, cameraBlocked } from "../src/navigation";
import { hallLevel, hallX, northLobby, shurenSolids } from "../src/shuren-plan";
import { shurenCanopy } from "../src/shuren-shell";

const finishes = ["plain", "brick", "glass", "stone", "roof"];
const materials = Object.fromEntries(finishes.map((name, i) => [name, { id: -1 - i, name }]));
const library = { materials } as unknown as Library;
const cube = new Box3(new Vector3(-0.5, -0.5, -0.5), new Vector3(0.5, 0.5, 0.5));

if (revisedGround) {
  for (const low of [true, false]) {
    const detail = low ? "mobile" : "desktop";
    test(`north glazing and frame preserve the walking lanes (${detail})`, () => {
      const b = new Builder(library, low);
      shurenCanopy(b);
      const front = [...b.items.values()].flatMap(({ shape, mat, matrices, colors }) =>
        shape === "block"
          ? matrices.map((matrix, i) => ({
              x: matrix.elements[12]!,
              z: matrix.elements[14]!,
              bounds: cube.clone().applyMatrix4(matrix),
              finish: mat.name,
              color: colors[i]!,
            }))
          : [],
      );
      const { glazing, transom, sideLight, sideLightWidth } = northLobby;
      const doorHalf = sideLight - sideLightWidth / 2;
      const lintel = front.find(
        ({ x, z, finish, color }) =>
          x === hallX &&
          z === glazing - 0.061 &&
          finish === "north lobby polished metal" &&
          color.getHex() === 0xb2b5af,
      )!;
      expect(lintel.bounds.min.y).toBeCloseTo(transom, 8);

      const fixedCollisions = new Map<number, Box3>();
      shurenSolids(
        () => {},
        (x, z, w, d, hi, lo) => {
          if (z === glazing && w === sideLightWidth && hi === transom && lo === hallLevel) {
            fixedCollisions.set(
              x,
              new Box3(
                new Vector3(x - w / 2, lo, z - d / 2),
                new Vector3(x + w / 2, hi, z + d / 2),
              ).expandByScalar(1e-8),
            );
          }
        },
      );

      for (const side of [-1, 1]) {
        const window = hallX + side * sideLight;
        const collision = fixedCollisions.get(window)!;
        const panes = front.filter(
          ({ x, z, finish }) => x === window && z === glazing && finish === "glass",
        );
        expect(panes).toHaveLength(3);
        const rowHeight = (transom - hallLevel) / 3;
        for (const [row, pane] of panes.entries()) {
          expect(pane.bounds.min.y).toBeCloseTo(hallLevel + row * rowHeight, 8);
          expect(pane.bounds.max.y).toBeCloseTo(hallLevel + (row + 1) * rowHeight, 8);
          expect(collision.containsBox(pane.bounds)).toBeTrue();
        }
        expect(panes[0]!.color.g).toBeLessThan(panes[1]!.color.g);
        expect(panes[1]!.color.g).toBeLessThan(panes[2]!.color.g);

        const leaf = hallX + side * doorHalf;
        const jamb = front.find(
          ({ x, z, finish, color }) =>
            side * (x - leaf) > 0 &&
            side * (x - leaf) < 0.12 &&
            z === glazing &&
            finish === "north lobby polished metal" &&
            color.getHex() === 0xb2b5af,
        )!;
        const openingEdge = side < 0 ? jamb.bounds.max.x : jamb.bounds.min.x;
        const outerEdge = side < 0 ? jamb.bounds.min.x : jamb.bounds.max.x;
        expect(openingEdge).toBeCloseTo(leaf - (side * 0.071) / 2, 8);
        expect(outerEdge).toBeCloseTo(side < 0 ? lintel.bounds.min.x : lintel.bounds.max.x, 8);
        const addition = jamb.bounds.clone();
        if (side < 0) addition.max.x = leaf - 0.071 / 2;
        else addition.min.x = leaf + 0.071 / 2;
        expect(collision.containsBox(addition)).toBeTrue();

        const divider = front.find(
          ({ x, finish, bounds }) =>
            x === window &&
            finish === "plain" &&
            Math.abs(bounds.min.y - hallLevel) < 1e-8 &&
            Math.abs(bounds.max.y - transom) < 1e-8,
        )!;
        expect(divider.bounds.min.z).toBeCloseTo(glazing - 0.073, 8);
        const rails = front.filter(
          ({ finish, bounds }) =>
            finish === "plain" &&
            bounds.min.x >= collision.min.x &&
            bounds.max.x <= collision.max.x &&
            bounds.max.x - bounds.min.x > sideLightWidth / 2 &&
            bounds.min.y >= collision.min.y &&
            bounds.max.y < transom,
        );
        expect(rails).toHaveLength(3);
        const pane = panes[0]!.bounds;
        for (const { bounds } of [divider, ...rails]) {
          expect(bounds.min.z).toBeLessThan(pane.min.z - 0.008);
          expect(bounds.max.z).toBeGreaterThan(pane.max.z + 0.008);
          expect(collision.containsBox(bounds)).toBeTrue();
        }
        for (const [row, { bounds }] of rails.entries()) {
          expect(side < 0 ? bounds.max.x : bounds.min.x).toBeCloseTo(outerEdge, 8);
          if (row > 0)
            expect((bounds.min.y + bounds.max.y) / 2).toBeCloseTo(panes[row]!.bounds.min.y, 8);
        }
        expect(cameraBlocked(window, hallLevel + 1.65, glazing)).toBeTrue();
      }
      for (const x of [hallX - 3.7, hallX, hallX + 3.7]) {
        expect(allowed(x, glazing)).toBeTrue();
        expect(cameraBlocked(x, hallLevel + 1.65, glazing)).toBeFalse();
      }
    });
  }
}
