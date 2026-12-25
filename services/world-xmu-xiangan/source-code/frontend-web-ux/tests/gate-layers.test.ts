import { test, expect } from "bun:test";
import { Group, Scene } from "three";
import { entrance, gateLayers } from "../entrance";
test("south gate signs remain in colour overview while late benches stay near-only", () => {
  const scene = new Scene();
  const { nearby, update } = gateLayers(scene);
  entrance(scene, new Group(), null);
  update(false, false);
  const bench = new Group();
  bench.name = "bench";
  nearby.add(bench);
  for (const [white, close] of [
    [false, false],
    [false, true],
    [true, true],
    [true, false],
    [false, false],
  ]) {
    update(white, close);
    const names: string[] = [];
    scene.traverseVisible((o) => names.push(o.name));
    for (const id of ["Gate_Plaque", "Gate_Campus", "Gate_Posts", "Gate_Lanterns"])
      expect(names.includes(id)).toBe(!white);
    expect(names.includes("bench")).toBe(!white && close);
    expect(update(white, close)).toBe(false);
  }
});
