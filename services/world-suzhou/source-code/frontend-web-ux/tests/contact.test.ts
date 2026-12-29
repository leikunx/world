import { expect, test } from "bun:test";
import { contact, type Shade } from "../src/contact";
import { tea } from "../src/geography";

test("garden contact starts strictly west of the boundary and respects forced refresh", () => {
  const { texture, update } = contact();
  try {
    const p = { x: -240, z: -1200, level: 2, yaw: 0, pitch: 0 };
    const calls: Shade[] = [];
    const park = (s: Shade) => calls.push(s);
    update(p, park);
    expect(calls).toHaveLength(0);
    p.x -= 0.01;
    update(p, park);
    expect(calls).toHaveLength(0);
    update(p, park, true);
    expect(calls).toHaveLength(1);
    update({ ...p, x: -240 }, park, true);
    expect(calls).toHaveLength(1);
    expect(texture.version).toBe(3);
  } finally {
    texture.dispose();
  }
});

test("rotated footprints match the two local-axis falloffs in an independent contact field", () => {
  const a = contact();
  const b = contact();
  try {
    const p = { x: -4000, z: -4000, yaw: 0, pitch: 0 };
    const h = { ...tea, x: p.x + 49, z: p.z + 2 };
    a.update(p, ({ house }) => house(h, 0.57));
    const bytes = a.texture.image.data;
    if (!(bytes instanceof Uint8Array)) throw Error("Expected an eight-bit contact field");
    expect(bytes.some((v) => v !== 255)).toBeTrue();
    expect(b.texture.version).toBe(0);
    b.update(p, ({ spot }) => {
      spot(h.x, h.z, h.width * 0.84 + 1, 0.57, h.depth * 0.93 + 1, h.angle);
    });
    expect(b.texture.image.data).not.toBe(bytes);
    expect(b.texture.image.data).toEqual(bytes);
    b.update({ ...p, x: -3800 });
    expect(a.origin.toArray()).toEqual([-4050, -4050]);
    expect(bytes.some((v) => v !== 255)).toBeTrue();
  } finally {
    a.texture.dispose();
    b.texture.dispose();
  }
});
