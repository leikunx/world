import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { skyline } from "../src/pages/home/dusk-lights";
import { Game } from "../src/pages/home/game";
import { setLight } from "../src/pages/home/light-study";
import { terrainHeight } from "../src/pages/home/relief";
import { crownStart, sailCourses, sails } from "../src/pages/home/sail-profile";

function skylineView() {
  const scene = new T.Scene();
  const sun = new T.DirectionalLight();
  skyline(new Campus(scene, new Game()));
  const panes = scene.children.filter(
    (part): part is T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> =>
      part instanceof T.Mesh &&
      part.material instanceof T.MeshBasicMaterial &&
      part.material.blending === T.NormalBlending,
  );
  function at(x: number) {
    const mesh = panes.find((m) => {
      m.geometry.computeBoundingBox();
      const bounds = m.geometry.boundingBox!;
      return bounds.min.x < x && x < bounds.max.x;
    });
    if (!mesh) throw new Error("Missing skyline glazing at " + x);
    return mesh;
  }
  const towers = at(sails[0]!.x),
    hall = at(-757);
  function render(mode: number) {
    setLight(scene, sun, mode);
    for (const mesh of [towers, hall])
      mesh.material.onBeforeRender(
        {} as T.WebGLRenderer,
        scene,
        new T.Camera(),
        mesh.geometry,
        mesh,
        new T.Group(),
      );
    return Math.min(towers.geometry.drawRange.count, towers.geometry.index!.count);
  }
  return { towers, hall, render };
}

test("342 · both glass walls keep their blue arc and a separate white band on every crown course", () => {
  const { towers, render } = skylineView();
  const {
    index,
    attributes: { position, color },
  } = towers.geometry;
  const day = render(0);
  try {
    const night = render(2);
    for (const tower of sails) {
      const base = terrainHeight(tower.x, tower.z);
      const brightness: number[] = [];
      const bands = new Set<number>();
      let largestRoom = 0;
      for (let i = 0; i < night; i += 6) {
        const a = index!.getX(i),
          b = index!.getX(i + 1);
        if (Math.abs(position!.getX(a) - tower.x) > 45) continue;
        const course = Math.floor(((position!.getY(a) - base) * sailCourses) / tower.h + 0.001);
        const r = color!.getX(a),
          g = color!.getY(a),
          blue = color!.getZ(a);
        if (i < day) {
          if (!(blue > g && g > r)) throw Error("Non-blue glazing on course " + course);
          brightness.push(0.2126 * r + 0.7152 * g + 0.0722 * blue);
        } else if (course >= crownStart && Math.min(r, g, blue) >= 1) {
          bands.add(course);
        } else if (
          course < crownStart &&
          r > blue &&
          position!.getY(index!.getX(i + 2)) - position!.getY(a) > 1
        ) {
          largestRoom = Math.max(
            largestRoom,
            Math.hypot(
              position!.getX(a) - position!.getX(b),
              position!.getZ(a) - position!.getZ(b),
            ),
          );
        }
      }
      expect(brightness).toHaveLength((sailCourses - 5) * tower.p.length);
      brightness.sort((a, b) => a - b);
      // Broad linear-light limits allow glints but exclude the washed-out upper storeys.
      expect(brightness[Math.floor(brightness.length / 2)]).toBeLessThan(0.05);
      expect(brightness.at(-1)! - brightness[0]!).toBeGreaterThan(0.025);
      expect(bands.size).toBe(sailCourses - crownStart);
      expect(largestRoom).toBeGreaterThan(1);
      expect(largestRoom).toBeLessThan(2);
    }
  } finally {
    render(0);
  }
});

test("342 · day and cloud omit the lights after a night visit without changing Song'en Hall", () => {
  const { towers, hall, render } = skylineView();
  const day = render(0);
  try {
    expect(towers.material.depthWrite).toBe(false);
    expect(towers.material.opacity).toBeGreaterThan(0);
    expect(towers.material.opacity).toBeLessThan(0.6);
    for (const mode of [1, 2, 4]) {
      expect(render(mode)).toBeGreaterThan(day);
      if (mode !== 1) expect(towers.material.opacity).toBeGreaterThan(0.95);
      expect(hall.material.opacity).toBeCloseTo(
        mode === 1 ? 0.79 : mode === 2 ? 0.91 : 0.91 * 0.72,
        4,
      );
    }
    for (const mode of [3, 0]) {
      expect(render(mode)).toBe(day);
      expect(towers.material.opacity).toBeLessThan(0.6);
      expect(hall.material.opacity).toBe(0);
    }
  } finally {
    render(0);
  }
});

test("342 · from the city each tower has dark glass, distinct suites and landward light bands", () => {
  const { towers, render } = skylineView();
  const {
    index,
    attributes: { position, color },
  } = towers.geometry;
  const day = render(0);
  try {
    const night = render(2);
    expect(towers.material.color.getHex()).toBe(0xffffff);
    for (const tower of sails) {
      // A185 / west-51. At 1.1 km an entire tower is about 60 px wide.
      // Weight by projected area so a bright broad face cannot hide in
      // the median of all the edges, including those on the far side.
      const eye = new T.Vector2(-578 - tower.x, -611 - tower.z).normalize();
      const base = terrainHeight(tower.x, tower.z);
      const step = tower.h / sailCourses;
      const width = (a: number, b: number) =>
        (position!.getX(b) - position!.getX(a)) * eye.y -
        (position!.getZ(b) - position!.getZ(a)) * eye.x;
      const light = (a: number) =>
        0.2126 * color!.getX(a) + 0.7152 * color!.getY(a) + 0.0722 * color!.getZ(a);
      let wall = 0,
        energy = 0,
        rooms = 0,
        bands = 0,
        reverse = 0;
      for (let i = 0; i < night; i += 6) {
        const a = index!.getX(i),
          b = index!.getX(i + 1),
          c = index!.getX(i + 2),
          d = index!.getX(i + 5);
        if (Math.abs(position!.getX(a) - tower.x) > 45) continue;
        const course = Math.floor((position!.getY(a) - base) / step + 0.001);
        if (course >= crownStart) continue;
        const height = (position!.getY(c) - position!.getY(a)) / step;
        const area = (width(a, b) + width(d, c)) * 0.5 * height;
        if (i >= day && height > 0.95 && color!.getX(a) > color!.getZ(a)) {
          bands += Math.max(0, area);
          reverse += Math.max(0, -area);
        }
        if (area <= 0 || course < 32) continue;
        if (i < day) {
          wall += area;
          energy += (area * (light(a) + light(b))) / 2;
        } else if (height > 0.3 && height < 0.8 && light(a) > 0.12) {
          rooms += area;
        }
      }
      // Average linear glass luminance, then the projected fraction of
      // independently lit rooms. Full-height warm strips belong on the
      // city wall only. Measure their area in metres × glass courses.
      expect(energy / wall).toBeLessThan(0.05);
      expect(rooms / wall).toBeGreaterThan(0.06);
      expect(rooms / wall).toBeLessThan(0.2);
      expect(bands).toBeGreaterThan(100);
      expect(reverse).toBeCloseTo(0);
    }
  } finally {
    render(0);
  }
});
