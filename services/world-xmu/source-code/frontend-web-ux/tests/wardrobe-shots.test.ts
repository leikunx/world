import { expect, test } from "bun:test";
import { PerspectiveCamera, Vector3 } from "three";
import { furong, furongIslands, furongLevel, inside, map, span } from "../src/pages/home/geography";
import { auditorium, hallLift } from "../src/pages/home/hall-shell";
import { fieldLevel } from "../src/pages/home/heightmap";
import { terrainHeight } from "../src/pages/home/relief";
import { laneWidth, lanes, shangxian } from "../src/pages/home/track-plan";
import {
  type Shot,
  wardrobeShot,
  wardrobeShotMinimumAspect,
} from "../src/pages/home/wardrobe-shots";

const sampleAspect = 1152 / 720;
const lastFrame = 143;
const sampleFrames = [0, 36, 72, 108, lastFrame];
const camera = new PerspectiveCamera(44, sampleAspect, 0.72, 3200);
const up = new Vector3(0, 1, 0);

// Measured samples from the 144-frame game captures, rounded to six decimals.
const capture = {
  lake: {
    target: [-760, 25, -267],
    light: 1,
    samples: [
      [-514, 27, -222, 44],
      [-513.449551, 27.421472, -224.138385, 43.894632],
      [-511.715897, 29.026223, -232.363357, 43.493444],
      [-510.574471, 30.607754, -240.568462, 43.098062],
      [-510.379207, 31, -242.614148, 43],
    ],
  },
  field: {
    target: [-790, 19, 64],
    light: 0,
    samples: [
      [-574, 69, 152, 58],
      [-572.818672, 69.316104, 148.457007, 57.894632],
      [-569.043398, 70.519667, 134.751348, 57.493444],
      [-566.461096, 71.705815, 120.980848, 57.098062],
      [-565.997775, 72, 117.536087, 57],
    ],
  },
} as const;

function pose(id: Shot, phase: number, aspect: number) {
  const shot = wardrobeShot(id, phase, aspect);
  camera.position.fromArray(shot.eye);
  camera.lookAt(...shot.target);
  camera.aspect = aspect;
  camera.fov = shot.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return shot;
}

function inFrame(points: readonly Vector3[]) {
  for (const point of points) {
    const { x, y, z } = point.clone().project(camera);
    expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThan(0.95);
    expect(Math.abs(z)).toBeLessThan(1);
  }
}

const towers = map.buildings
  .filter(([id]) => id === 564921671 || id === 564921672)
  .flatMap(([, height, outline]) => {
    const { x, z } = span(outline);
    const foot = terrainHeight(x, z);
    // The faceted glazing extends beyond the mapped footprints.
    return [-38, 38].flatMap((east) =>
      [-38, 38].flatMap((south) => [
        new Vector3(x + east, foot, z + south),
        new Vector3(x + east, foot + height, z + south),
      ]),
    );
  });
const songenGround = terrainHeight(-757, -337);
const songen = [
  new Vector3(-757, songenGround, -337),
  new Vector3(-757, songenGround + 89, -337),
  new Vector3(-773, songenGround + 48, -337),
  new Vector3(-741, songenGround + 48, -337),
];
const reflectionSource = new Vector3(-757, songenGround + 48, -337);

function reflection(eye: Vector3) {
  const reflected = reflectionSource.clone();
  reflected.y = 2 * furongLevel - reflected.y;
  const fraction = (eye.y - furongLevel) / (eye.y - reflected.y);
  return reflected.lerpVectors(eye, reflected, fraction);
}

const track = [-1, 1].flatMap((direction) =>
  Array.from({ length: 37 }, (_, i) => {
    const angle = (Math.PI * i) / 36;
    const outer = shangxian.radius + lanes * laneWidth + 0.046;
    const { x, z } = shangxian.point(
      direction * (shangxian.length + Math.sin(angle) * outer),
      Math.cos(angle) * outer,
    );
    return new Vector3(x, fieldLevel + 0.042, z);
  }),
);

const hallRoof = auditorium.parts.flatMap((part) => {
  const [mode, , x, inward, top, width, depth, height, turn = 0] = part as [
    string,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number?,
  ];
  if (mode !== "hip" && mode !== "roof") return [];
  const [east, south, yaw] = auditorium.frame as [number, number, number, number];
  const roof = fieldLevel + hallLift + top + (mode === "hip" ? height : 0);
  return [-1, 1].flatMap((u) =>
    [-1, 1].map((v) =>
      new Vector3((width * u) / 2, roof, (depth * v) / 2)
        .applyAxisAngle(up, mode === "roof" ? turn : 0)
        .add(new Vector3(x, 0, -inward))
        .applyAxisAngle(up, yaw)
        .add(new Vector3(east, 0, south)),
    ),
  );
});

for (const id of ["lake", "field"] as const) {
  test(`${id} reproduces the captured six-second orbit`, () => {
    const expected = capture[id];
    for (const [index, frame] of sampleFrames.entries()) {
      const phase = frame / lastFrame;
      const shot = wardrobeShot(id, phase, sampleAspect);
      const [x, y, z, fov] = expected.samples[index]!;
      expect(shot.target).toEqual([...expected.target]);
      expect(shot.light).toBe(expected.light);
      expect(shot.eye[0]).toBeCloseTo(x, 6);
      expect(shot.eye[1]).toBeCloseTo(y, 6);
      expect(shot.eye[2]).toBeCloseTo(z, 6);
      expect(shot.fov).toBeCloseTo(fov, 6);
      expect(wardrobeShot(id, phase, 16 / 9)).toEqual(shot);
    }
    expect(wardrobeShot(id, -0.1, sampleAspect)).toEqual(wardrobeShot(id, 0, sampleAspect));
    expect(wardrobeShot(id, 1.1, sampleAspect)).toEqual(wardrobeShot(id, 1, sampleAspect));
  });

  test(`${id} keeps the required landmarks in the first frame and through the orbit`, () => {
    expect(towers).toHaveLength(16);
    expect(hallRoof.length).toBeGreaterThan(0);
    for (const aspect of [wardrobeShotMinimumAspect, sampleAspect, 16 / 9]) {
      for (let frame = 0; frame <= lastFrame; frame++) {
        pose(id, frame / lastFrame, aspect);
        inFrame(towers);
        if (id === "lake") {
          inFrame(songen);
          const eye = camera.position;
          expect(eye.y).toBeLessThanOrEqual(100);
          expect(Math.hypot(eye.x + 628, eye.z + 254)).toBeLessThanOrEqual(260);
          const mirror = reflection(eye);
          expect(inside(furong, mirror.x, mirror.z)).toBe(true);
          expect(furongIslands.some((island) => inside(island, mirror.x, mirror.z))).toBe(false);
          inFrame([mirror]);
        } else {
          inFrame(track);
          inFrame(hallRoof);
        }
      }
    }
  });

  test(`${id} preserves the sample horizontal framing on a narrow canvas`, () => {
    const points = [...towers, ...songen, ...hallRoof];
    for (const phase of [0, 0.5, 1]) {
      pose(id, phase, sampleAspect);
      const sample = points.map((point) => point.clone().project(camera).x);
      pose(id, phase, wardrobeShotMinimumAspect);
      for (const [index, point] of points.entries()) {
        expect(point.clone().project(camera).x).toBeCloseTo(sample[index]!, 10);
      }
    }
  });
}
