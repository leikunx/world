import { expect, test } from "bun:test";
import { InstancedMesh, Scene, Vector3 } from "three";
import { Campus } from "../src/pages/home/campus";
import { Game } from "../src/pages/home/game";
import { canopy } from "../src/pages/home/plants";
import { terrainHeight } from "../src/pages/home/relief";
import { wulaoPath } from "../src/pages/home/wulao-path";
import { graniteTread, wulaoScenery } from "../src/pages/home/wulao-scenery";

for (const high of [false, true]) {
  test(`Wulao ${high ? "high" : "low"} detail clears the stone and walking volume`, () => {
    const campus = new Campus(new Scene(), new Game(), high);
    campus.base = 0;
    const seed = campus.seed;
    wulaoPath(campus);

    const { stone, shrubs, crown } = wulaoScenery(high);
    const outcrops = campus.bins.get(stone)!;
    const plants = campus.bins.get(shrubs)!;
    const crowns = campus.bins.get(crown)!;
    expect(campus.seed).toBe(seed);
    expect(campus.bins.has(canopy)).toBe(false);
    expect(outcrops).toHaveLength(12);
    expect(plants.length).toBeGreaterThanOrEqual(high ? 40 : 28);
    expect(crowns).toHaveLength(3);

    const rocks = outcrops.map(({ matrix }) => stone.boundingBox!.clone().applyMatrix4(matrix));
    for (const { matrix } of plants) {
      const box = shrubs.boundingBox!.clone().applyMatrix4(matrix);
      expect(rocks.some((rock) => box.intersectsBox(rock))).toBe(false);
      expect(box.max.x < -850.675 || box.min.x > -847.325).toBe(true);
    }
    for (const { matrix } of crowns) {
      const positions = crown.getAttribute("position");
      let overWalk = 0;
      let clearance = Infinity;
      for (let i = 0; i < positions.count; i++) {
        const p = new Vector3().fromBufferAttribute(positions, i).applyMatrix4(matrix);
        if (Math.abs(p.x + 849) > 1.68) continue;
        const floor = campus.game.walks!.sample(p.x, p.z)?.y ?? terrainHeight(p.x, p.z);
        clearance = Math.min(clearance, p.y - floor);
        overWalk++;
      }
      expect(overWalk).toBeGreaterThan(20);
      expect(clearance).toBeGreaterThan(3);
    }
    const tops = campus.bins.get(graniteTread)!;
    expect(tops).toHaveLength(152);
    for (const { matrix } of tops) {
      const [x, y, z] = new Vector3().setFromMatrixPosition(matrix).toArray();
      expect(y - campus.game.walks!.sample(x, z)!.y).toBeCloseTo(0.006, 6);
    }
    campus.flush();
    const branchBatches = campus.scene.children.filter(
      (mesh): mesh is InstancedMesh => mesh instanceof InstancedMesh && mesh.geometry === crown,
    );
    expect(branchBatches.reduce((sum, batch) => sum + batch.count, 0)).toBe(3);
    expect(branchBatches.every((batch) => batch.castShadow && batch.receiveShadow)).toBe(true);
  });
}
