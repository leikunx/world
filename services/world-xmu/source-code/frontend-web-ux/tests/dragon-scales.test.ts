import { expect, test } from "bun:test";
import { Mesh, MeshStandardMaterial } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// A215 shows two rows of gold scales against a continuous orange hull.
// Inspect the immersed shell separately from the ochre head, drum and seats.
test("all three race hulls carry a staggered orange and gold flank on both sides", async () => {
  const bytes = await Bun.file(
    new URL("../public/assets/watersports.glb", import.meta.url),
  ).arrayBuffer();
  const { scene } = await new GLTFLoader().parseAsync(bytes, "");
  const boats = scene.children.filter((node) => node.name.includes("龙舟"));
  expect(boats).toHaveLength(3);
  for (const hull of boats) {
    for (const sign of [-1, 1]) {
      const flanks = { orange: new Set<number>(), gold: new Set<number>() };
      hull.traverse((part) => {
        if (!(part instanceof Mesh) || !(part.material instanceof MeshStandardMaterial)) return;
        const { r, g, b } = part.material.color;
        const color = r > 0.7 && b < 0.1 ? (g > 0.4 ? "gold" : "orange") : undefined;
        if (!color) return;
        const positions = part.geometry.getAttribute("position");
        for (let i = 0; i < positions.count; i++) {
          const x = positions.getX(i),
            y = positions.getY(i),
            z = positions.getZ(i);
          if (Math.abs(x) < 4 && y > 0 && y < 0.32 && z * sign > 0.35)
            flanks[color].add(Math.floor(x));
        }
      });
      expect(flanks.orange.size).toBe(8);
      expect(flanks.gold.size).toBe(8);
    }
  }
});
