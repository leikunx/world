import { expect, test } from "bun:test";
import { Mesh, PerspectiveCamera, Scene, Vector3 } from "three";
import { decide, Lens, swanPhotoPreset, type Point } from "../src/pages/home/album-lens";
import { furongLevel } from "../src/pages/home/heightmap";
import { terrainHeight } from "../src/pages/home/relief";
import { crownStart, sailCourses, sailRing, sails } from "../src/pages/home/sail-profile";
import { lakeBirds } from "../src/pages/home/swans";

// The top of the pole over Song'en Hall's roof in songen.ts.
const hallRoof = new Vector3(-757, terrainHeight(-757, -337) + 88.195, -337);

function makeSwans() {
  const scene = new Scene();
  const swim = lakeBirds(scene);
  function bird(index: number) {
    const body = scene.getObjectByName(`Furong swan ${index}`);
    if (!(body instanceof Mesh)) throw new Error(`Missing Furong swan ${index}`);
    return body;
  }
  return {
    near: bird(0),
    far: bird(1),
    animate(seconds: number) {
      swim(seconds);
      scene.updateMatrixWorld();
    },
  };
}

test("the shore default fits both swans, both tower crowns and sky above the hall in the 3:2 photo", () => {
  const camera = new PerspectiveCamera(65, 1, 0.12, 2400);
  const lens = new Lens(camera);
  const { near, far, animate } = makeSwans();
  const vertex = new Vector3();
  lens.set(...swanPhotoPreset(false, furongLevel));

  const views = [
    [960, 568, 408],
    [390, 844, 234],
    [844, 390, 230],
  ] as const;
  for (const [width, height, printHeight] of views) {
    camera.aspect = width / height;
    lens.fit(height, printHeight);
    camera.updateProjectionMatrix();

    const roof = lens.project(hallRoof);
    expect(roof.inside).toBe(true);
    expect(roof.y).toBeLessThan(0.92); // Reserve at least 4% of the print above the roof.

    const crowns = sails.map((tower) => {
      const base = terrainHeight(tower.x, tower.z);
      return [crownStart, sailCourses].flatMap((course) =>
        sailRing(tower, course).map(([x, y, z]) =>
          lens.project(vertex.set(tower.x + x, base + y, tower.z + z)),
        ),
      );
    });
    for (const crown of crowns) {
      expect(crown.every((point) => point.inside && point.x < roof.x)).toBe(true);
    }
    expect(crowns).toHaveLength(2);
    expect(Math.max(...crowns[0]!.map((point) => point.x))).toBeLessThan(
      Math.min(...crowns[1]!.map((point) => point.x)),
    );

    for (const seconds of [0, 2.4]) {
      animate(seconds);
      for (const bird of [near, far]) {
        const count = bird.geometry.getAttribute("position").count;
        let visible = 0;
        for (let index = 0; index < count; index++) {
          bird.getVertexPosition(index, vertex).applyMatrix4(bird.matrixWorld);
          if (lens.project(vertex).inside) visible++;
        }
        expect(visible).toBe(count);
      }
    }
  }
});

test("shore and close remain adjustable and score the swan action after recentering", () => {
  const camera = new PerspectiveCamera(65, 960 / 568, 0.12, 2400);
  const lens = new Lens(camera);
  const { near, far, animate } = makeSwans();
  const bendOf = (bird: Mesh) => bird.morphTargetInfluences?.[0] ?? 0;
  const anchors = (bird: Mesh): [Point, Point] => {
    const bend = bendOf(bird);
    const head = bird.localToWorld(new Vector3(0.474 + 0.351 * bend, 0.73 - 0.519 * bend, 0));
    const back = bird.localToWorld(new Vector3(-0.37, 0.18, 0));
    return [lens.project(head), lens.project(back)];
  };
  const score = () => decide("lake", anchors(near), anchors(far), bendOf(near));
  const fit = () => lens.fit(568, 408);

  lens.set(...swanPhotoPreset(false, furongLevel));
  animate(0);
  fit();
  const initial = lens.project(hallRoof);
  expect(lens.zoom).toBe(1);
  expect(score()).toBe("pair");

  lens.zoom = 0.72;
  fit();
  expect(lens.project(hallRoof).y).toBeLessThan(initial.y);

  lens.zoom = 1 / 0.72;
  fit();
  expect(lens.project(hallRoof).inside).toBe(false);
  expect(score()).toBe("pair");

  lens.pan(-50, 10, 408);
  fit();
  expect(lens.project(hallRoof).x).toBeLessThan(initial.x);
  lens.reset();
  fit();
  expect(lens.project(hallRoof)).toEqual(initial);

  lens.set(...swanPhotoPreset(true, furongLevel));
  animate(2.4);
  fit();
  expect(camera.position.toArray()).toEqual([-545.34, furongLevel + 0.64, -246.04]);
  expect(score()).toBe("dip");

  lens.zoom = 2.35;
  fit();
  expect(score()).toBeUndefined();
  lens.reset();
  fit();
  expect(score()).toBe("dip");
});
