import { expect, test } from "bun:test";
import { Box3, Mesh, Object3D, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const cases = [
  { id: "lingchuan", soles: ["ling_left_sole", "ling_right_sole"], scale: 1 },
  { id: "tingxue", soles: ["sole_L", "sole_R"], scale: 0.936 },
  { id: "lanyu", soles: ["pilot_contoured_tread_L", "pilot_contoured_tread_R"], scale: 1 },
] as const;

function part(scene: Object3D, name: string) {
  const child = scene.getObjectByName(name);
  if (!child) throw new Error(`Missing mesh or group ${name}`);
  return child;
}

const bounds = (part: Object3D) => new Box3().setFromObject(part, true);
const center = (part: Object3D) => bounds(part).getCenter(new Vector3());

for (const { id, soles, scale } of cases) {
  test(`Sculta ${id} imports at human scale with attached equipment`, async () => {
    const path = new URL(`../../../models/skyblade/${id}.glb`, import.meta.url);
    const bytes = await Bun.file(path).arrayBuffer();
    const { scene } = await new GLTFLoader().parseAsync(bytes, "");
    scene.updateMatrixWorld(true);
    const actor = part(scene, id);
    const box = bounds(actor);
    const head = part(actor, "Head");
    const face = part(head, "facial_planes");
    expect(box.max.y / scale).toBeGreaterThan(1.8);
    expect(box.max.y / scale).toBeLessThan(1.96);
    expect(center(face).y / scale).toBeCloseTo(1.7, 2);
    expect(bounds(face).min.y / scale).toBeCloseTo(1.582, 3);
    expect(part(actor, "Hands").children).toHaveLength(2);
    for (const side of ["L", "R"]) {
      const eye = center(part(head, "pupil_" + side));
      expect(eye.y / scale).toBeCloseTo(1.69, 2);
      expect(eye.z / scale).toBeGreaterThan(0.07);
      expect((side === "L" ? 1 : -1) * eye.x).toBeGreaterThan(0.025);
    }
    const [first, second] = soles.map((key) => bounds(part(actor, key))) as [Box3, Box3];
    expect(first.min.y).toBeCloseTo(0, 6);
    expect(second.min.y).toBeCloseTo(0, 6);
    expect(first.min.x).toBeGreaterThan(0);
    expect(second.max.x).toBeLessThan(0);

    if (id === "lanyu") {
      expect(actor.getObjectByName("Sword")).toBeUndefined();
      const pack = part(actor, "pilot_pack_outer_case");
      for (const side of ["L", "R"]) {
        const bracket = bounds(part(actor, "pilot_pack_mount_" + side));
        const hose = bounds(part(actor, "pilot_pack_return_line_" + side));
        const engine = bounds(part(actor, "pilot_engine_nacelle_" + side));
        expect(bracket.intersectsBox(engine)).toBe(true);
        expect(bracket.intersectsBox(bounds(pack))).toBe(true);
        expect(hose.intersectsBox(engine)).toBe(true);
        expect(hose.intersectsBox(bounds(pack))).toBe(true);
        expect(center(part(actor, "pilot_engine_exhaust_" + side)).z).toBeLessThan(-0.1);
      }
    } else {
      const sword = part(actor, "Sword");
      const blade = part(sword, "blade");
      expect(blade).toBeInstanceOf(Mesh);
      expect(bounds(blade).max.y).toBeCloseTo(0, 6);
      expect(bounds(sword).getSize(new Vector3()).x / scale).toBeGreaterThan(2.5);
      // Check the exported, transformed crown under each forefoot and heel.
      for (const sole of [first, second]) {
        const x = sole.getCenter(new Vector3()).x;
        for (const dx of [-0.022, 0, 0.022]) {
          for (const z of [-0.043, 0, 0.043]) {
            const probe = new Raycaster(
              new Vector3(x + dx * scale, 0.1, z * scale),
              new Vector3(0, -1, 0),
            );
            const hit = probe.intersectObject(blade)[0];
            expect(hit?.point.y).toBeCloseTo(sole.min.y, 6);
          }
        }
      }
    }
  });
}
