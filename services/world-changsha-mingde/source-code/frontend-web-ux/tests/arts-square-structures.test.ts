import { expect, test } from "bun:test";
import { Color, InstancedMesh, MeshLambertMaterial, Raycaster, Vector3 } from "three";
import { artReturn, artSquare } from "../src/arts-square";
import { artCorner, artFront, doorHalfWidth, rooftop, streetDoor } from "../src/arts-square-plan";
import { revisedGround } from "../src/edition";
import { offset } from "../src/fixtures";
import { artFloor } from "../src/hall-plan";
import { Builder, normalizedSolid, type Library } from "../src/kit";
import { cameraBlocked } from "../src/navigation";
import { scultaSolids } from "../src/sculta-solids";

const asset = new URL("../src/assets/architecture.glb", import.meta.url);
const direction = new Vector3(-Math.sin(artFront[2]), 0, -Math.cos(artFront[2]));
const soffit = artFloor + 2.31;
const inner = doorHalfWidth - 0.127 / 2;

async function structure(low: boolean) {
  const geometry = scultaSolids(await Bun.file(asset).arrayBuffer());
  for (const [name, solid] of geometry) geometry.set(name, normalizedSolid(solid));
  const names = ["plain", "brick", "foyerPane", "paving", "stone", "lantern", "roof", "glass"];
  const materials = Object.fromEntries(
    names.map((name) => [name, new MeshLambertMaterial({ name })]),
  );
  const b = new Builder({ geometry, materials } as unknown as Library, low);
  artSquare(b, () => "plain");
  artReturn(b, false);
  return b.build("arts").children;
}

for (const low of [true, false]) {
  test(`023 main entrance retains its clear opening in both layouts, low=${low}`, async () => {
    const parts = await structure(low);
    const entry = (u: number, y: number) => {
      const [x, z] = offset(artFront, u, streetDoor - artCorner.radius + 0.45);
      const ray = new Raycaster(new Vector3(x, y, z), direction, 0, 0.65);
      return ray.intersectObjects(parts)[0];
    };
    const offsets = revisedGround
      ? [-2 / 3, -1 / 3, 0, 1 / 3, 2 / 3]
      : [-0.75, -0.53, -0.25, 0, 0.25, 0.53, 0.75];
    const finishes = offsets.map((u) =>
      entry(u * doorHalfWidth, artFloor + 2.82)
        ?.object.name.split(" · ")
        .at(-1),
    );
    expect(finishes).toEqual(offsets.map((_, i) => (i % 2 === 0 ? "foyerPane" : "plain")));
    expect(entry(0, soffit - 0.014)).toBeUndefined();
    expect(entry(0, soffit + 0.014)).toBeDefined();
    for (const side of [-1, 1]) {
      expect(entry(side * (inner - 0.014), soffit - 0.014)).toBeUndefined();
      expect(entry(side * (inner + 0.014), soffit - 0.014)).toBeDefined();
    }
    if (!revisedGround) return;
    const color = new Color();
    for (const side of [-1, 1]) {
      const upper = entry(side * (inner + 0.05), soffit + 0.158)!;
      const lower = entry(side * (inner + 0.14), soffit + 0.158)!;
      expect(upper.object.name).toContain("gableSlope");
      expect(lower.object).toBe(upper.object);
      expect(upper.distance).toBeCloseTo(lower.distance, 5);
      (upper.object as InstancedMesh).getColorAt(upper.instanceId!, color);
      expect(color.getHex()).toBe(0xd0d1cb);
      (lower.object as InstancedMesh).getColorAt(lower.instanceId!, color);
      expect(color.getHex()).toBe(0xcacbc7);
    }
  });

  test(`023 rooftop frame matches the layout and retains two blue panels, low=${low}`, async () => {
    const parts = await structure(low);
    const { x, z, w, d, top } = rooftop;
    const frame = (u: number, y: number) => {
      const ray = new Raycaster(new Vector3(x + u, y, z + d), new Vector3(0, 0, -1), 0, 2 * d);
      return ray.intersectObjects(parts)[0];
    };
    if (revisedGround) expect(frame(0, top - 0.55)).toBeUndefined();
    else expect(frame(0, top - 0.55)?.object.name).toContain("brick");
    expect(frame(0, top - 0.14)?.object.name).toContain("stone");
    for (const side of [-1, 1])
      expect(frame(side * (w / 2 - 0.15), top - 1)?.object.name).toContain("brick");
    expect(cameraBlocked(x, top - 1, z)).toBeTrue();
    for (const z of [60.3, 71.32]) {
      const ray = new Raycaster(new Vector3(36.94, 20, z), new Vector3(0, -1, 0));
      expect(ray.intersectObjects(parts)[0]?.point.y).toBeCloseTo(15.54, 5);
    }
  });
}
