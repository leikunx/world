import * as T from "three";
import { clockGallery, galleryLevel } from "./clock-gallery-plan";
import { type Builder, type FeatureRange, pi } from "./kit";

const count = 22;
const soilLevel = 0.215;

function potGeometry(low: boolean) {
  const profile = [
    [0, 0],
    [0.049, 0],
    [0.059, 0.151],
    [0.068, 0.213],
    [0.077, 0.215],
    [0.077, 0.237],
    [0.063, 0.237],
    [0.061, soilLevel],
    [0, soilLevel],
  ] as const;
  return new T.LatheGeometry(
    profile.map(([radius, y]) => new T.Vector2(radius, y)),
    low ? 10 : 12,
  );
}

function fernGeometry(low: boolean) {
  const positions: number[] = [];
  function triangle(a: number[], b: number[], c: number[]) {
    positions.push(...a, ...b, ...c);
  }
  const fronds = low ? 5 : 7;
  const pairs = low ? 4 : 6;
  for (let i = 0; i < fronds; i++) {
    const angle = (i * 2 * pi) / fronds;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const lowFrond = i % 3 === 0;
    const reach = lowFrond ? 0.121 : 0.093;
    const lift = lowFrond ? 0.325 : 0.417;
    const droop = lowFrond ? 0.177 : 0.157;
    function point(t: number, side = 0, raised = 0) {
      const r = 0.012 + reach * t;
      return [r * c - side * s, t * (lift - droop * t) + raised, r * s + side * c];
    }
    for (let j = 0; j < pairs; j++) {
      const start = j / pairs;
      const end = (j + 1) / pairs;
      const a = point(start, -0.002);
      const b = point(start, 0.002);
      triangle(a, b, point(end, 0.002));
      triangle(a, point(end, 0.002), point(end, -0.002));

      // Stems emerge from the recessed center. The broad leaflets start
      // above the rim, leaving the pots visible even where fronds overlap.
      const t = 0.23 + 0.68 * start;
      const span = 0.013 + 0.03 * Math.sin(t * pi);
      for (const side of [-1, 1]) {
        const root = point(t);
        const fold = point(t + 0.09, span * side * 0.43, 0.014);
        const tip = point(t + 0.12, span * side);
        triangle(root, fold, tip);
        triangle(root, tip, point(t + 0.16, span * side * 0.36, 0.003));
      }
    }
  }
  const fern = new T.BufferGeometry();
  fern.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  fern.computeVertexNormals();
  return fern;
}

export function clockPlanters(b: Builder) {
  const pots = new T.InstancedMesh(potGeometry(b.low), b.lib.materials.plain, count);
  const ferns = new T.InstancedMesh(
    fernGeometry(b.low),
    new T.MeshLambertMaterial({ side: T.DoubleSide }),
    count,
  );
  pots.name = "乐诚堂 · 展廊花盆";
  ferns.name = "乐诚堂 · 展廊盆栽";
  pots.castShadow = pots.receiveShadow = ferns.receiveShadow = true;
  if (b.lib.indexFeatures) {
    const ranges: FeatureRange[] = [["clock", 0, count]];
    pots.userData.ranges = ranges;
    ferns.userData.ranges = ranges;
  }
  const pose = new T.Object3D();
  const tint = new T.Color();
  for (let i = 0; i < count; i++) {
    const angle = (i * pi) / 11;
    const x = clockGallery.bronzeX + 0.546 * Math.sin(angle);
    const z = clockGallery.bronzeZ - 0.664 * Math.cos(angle);
    pose.position.set(x, galleryLevel, z);
    pose.rotation.y = pi / 2;
    pose.scale.set(1, 1, 1);
    pose.updateMatrix();
    pots.setMatrixAt(i, pose.matrix);
    pots.setColorAt(i, tint.setHex(i % 3 === 1 ? 0x78746a : 0x995231));

    pose.position.y += soilLevel;
    pose.rotation.y = i * 2.39996;
    pose.scale.y = 0.86 + 0.08 * (i % 3);
    pose.updateMatrix();
    ferns.setMatrixAt(i, pose.matrix);
    ferns.setColorAt(i, tint.setHex(i % 2 ? 0x426136 : 0x567643));
  }
  b.root.add(pots, ferns);
}
