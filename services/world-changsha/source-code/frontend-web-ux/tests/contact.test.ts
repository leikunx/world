import { expect, test } from "bun:test";
import { DataTexture, LinearFilter, RedFormat } from "three";
import { contact, type Shade } from "../src/contact";
import { gate } from "../src/site";

test("ground contact reuses the same field until an 11 m step or a frontage refresh", () => {
  const { texture, origin, update } = contact();
  try {
    const bytes = texture.image.data;
    if (!(bytes instanceof Uint8Array)) throw Error("Expected an eight-bit contact field");
    expect(texture).toBeInstanceOf(DataTexture);
    expect([texture.image.width, texture.image.height, texture.format]).toEqual([
      400,
      400,
      RedFormat,
    ]);
    expect([texture.minFilter, texture.magFilter]).toEqual([LinearFilter, LinearFilter]);
    const p = { x: -3999.125, z: -3999.875, yaw: 0, pitch: 0 };
    const calls: Shade[] = [];
    const front = (shade: Shade) => {
      calls.push(shade);
      shade.spot(p.x, p.z, 1, 0.5);
      shade.spot(p.x, p.z, 1, 0.5);
    };
    update(p, front);
    expect(origin.toArray()).toEqual([-4050, -4050]);
    expect(bytes[200 * 400 + 203]).toBe(64);
    update({ ...p, x: -3989.001, z: -4010.999 }, front);
    expect(texture.version).toBe(1);
    update({ ...p, x: -3989 }, front);
    expect(texture.version).toBe(2);
    expect(origin.toArray()).toEqual([-4039, -4050]);
    update({ ...p, x: -3989, z: -4011 }, front);
    expect(texture.version).toBe(3);
    expect(calls).toHaveLength(3);
    expect(calls[2]).toBe(calls[0]);
    update({ ...p, x: -3989, z: -4011 }, undefined, true);
    expect(texture.version).toBe(4);
    expect(texture.image.data).toBe(bytes);
    expect(bytes.every((v) => v === 255)).toBeTrue();
  } finally {
    texture.dispose();
  }
});

test("the gate casts both footprints before the optional frontage brush", () => {
  const { texture, origin, update } = contact();
  try {
    const bytes = texture.image.data;
    if (!(bytes instanceof Uint8Array)) throw Error("Expected an eight-bit contact field");
    const samples: number[] = [];
    update({ ...gate, yaw: 0, pitch: 0 }, () => {
      const row = Math.floor((gate.z - origin.y) * 4);
      for (const sign of [-1, 1]) {
        const col = Math.floor((gate.x + sign * 4.63 - origin.x) * 4);
        samples.push(bytes[row * 400 + col]!);
      }
    });
    expect(samples).toHaveLength(2);
    expect(Math.max(...samples)).toBeLessThan(70);
  } finally {
    texture.dispose();
  }
});

test("an extra brush can wrap spot without intercepting the next base pass", () => {
  const { texture, update } = contact();
  try {
    const p = { ...gate, yaw: 0, pitch: 0 };
    let draws = 0;
    update(p, (shade) => {
      const { spot } = shade;
      shade.spot = (...args) => {
        draws++;
        spot(...args);
      };
      shade.spot(p.x, p.z, 1, 0.5);
    });
    update(p, undefined, true);
    expect(draws).toBe(1);
    update(p, (shade) => shade.spot(p.x, p.z, 1, 0.5), true);
    expect(draws).toBe(2);
  } finally {
    texture.dispose();
  }
});
