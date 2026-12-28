import { expect, test } from "bun:test";
import { Quaternion, Scene, Vector3 } from "three";
import { Campus, cube } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { terrainHeight } from "../src/pages/home/relief";
import { softwareArcadeDetails } from "../src/pages/home/software-arcade-details";
import { softwarePark } from "../src/pages/home/software-park";

for (const high of [false, true]) {
  test(`the west arcade details stay against the two facade planes (${high ? "high" : "low"})`, () => {
    const scene = new Scene();
    const game = new Game();
    const c = new Campus(scene, game, high);
    const yaw = -0.092;
    c.place(1014, 380, yaw);
    const base = terrainHeight(1014, 380);
    c.base = base;

    softwareArcadeDetails(c);

    const shapes = c.bins.get(cube)!;
    expect(c.bins.size).toBe(1);
    expect(shapes).toHaveLength(3);
    expect(scene.children).toHaveLength(0);
    expect(game.obstacles).toHaveLength(0);
    const parts = shapes.map(({ matrix }) => {
      const position = new Vector3();
      const size = new Vector3();
      matrix.decompose(position, new Quaternion(), size);
      const dx = position.x - 1014;
      const dz = position.z - 380;
      return {
        u: Math.cos(yaw) * dx - Math.sin(yaw) * dz,
        v: Math.sin(yaw) * dx + Math.cos(yaw) * dz,
        y: position.y - base,
        size,
      };
    });
    const mount = parts[0]!;
    const panel = parts[1]!;
    const fascia = parts[2]!;
    expect(mount.u + mount.size.x / 2).toBeGreaterThan(-11);
    expect(panel.u - panel.size.x / 2).toBeLessThan(mount.u - mount.size.x / 2);
    expect(panel.u + panel.size.x / 2).toBeGreaterThan(mount.u - mount.size.x / 2);
    expect(panel.u + panel.size.x / 2).toBeLessThan(-11.52);
    expect(panel.y - panel.size.y / 2).toBeGreaterThan(4.5);
    expect(panel.v + panel.size.z / 2).toBeLessThan(39.6);
    expect(fascia.y - fascia.size.y / 2).toBeGreaterThan(3.08);
    expect(fascia.y + fascia.size.y / 2).toBeLessThan(3.45);
    expect(fascia.v + fascia.size.z / 2).toBeGreaterThan(39.6);
    expect(fascia.v + fascia.size.z / 2).toBeLessThan(40);

    const park = new Campus(new Scene(), new Game(), high);
    softwarePark(park);
    const parkShapes = park.bins.get(cube)!;
    for (const { matrix, color } of shapes) {
      const matches = parkShapes.filter(
        (part) => part.matrix.equals(matrix) && part.color.equals(color),
      );
      expect(matches).toHaveLength(1);
    }
  });
}
