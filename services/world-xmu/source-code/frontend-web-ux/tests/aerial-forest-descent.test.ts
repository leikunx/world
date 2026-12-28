import { expect, test } from "bun:test";
import * as T from "three";
import { aerialForest, planting } from "../src/pages/home/aerial-forest";
import { Campus } from "../src/pages/home/campus";
import { distanceToSegment, inside, type Outline } from "../src/pages/home/geography";
import { haiyunSouthCourt } from "../src/pages/home/haiyun-south-court";
import { haiyunSouthPaving } from "../src/pages/home/haiyun-south-paving";
import { Game } from "../src/pages/home/game";
import { grid, terrainHeight } from "../src/pages/home/relief";
import { overviewShade } from "../src/pages/home/terrain";

const width = (grid.cols * grid.step) / 2;
const height = (grid.rows * grid.step) / 2;

function surveyMask() {
  const data = new Uint8ClampedArray(width * height * 4);
  // A controlled extent around the fixed Haiyun view. The pre-existing
  // planting checks separately pin the actual seed stream and atlas variant.
  for (let z = 572; z < 682; z += 2) {
    for (let x = 1240; x < 1370; x += 2) {
      const pixel = Math.floor((x - grid.x) / 2) + Math.floor((z - grid.z) / 2) * width;
      data[pixel * 4] = 255;
    }
  }
  return data;
}

for (const high of [false, true]) {
  test(`Haiyun canopy maintains its placed crown during three flight cycles, high=${high}`, async () => {
    const globals = ["document", "window"] as const;
    const previous = globals.map((key) => Object.getOwnPropertyDescriptor(globalThis, key));
    const previousShade = overviewShade.siteWeight.value;
    const previousContact = overviewShade.siteContact.value;
    const previousMap = overviewShade.siteMap.value;
    const data = surveyMask();
    const rgba = new Uint8ClampedArray(data.length).fill(255);
    let read = 0;
    const canvas: { width: number; height: number; getContext: () => unknown } = {
      width,
      height,
      getContext: () => context,
    };
    const context = new Proxy(
      {
        canvas,
        getImageData: () => ({ data: read++ === 0 ? data : rgba }),
      },
      { get: (target, key) => Reflect.get(target, key) ?? (() => {}) },
    );
    Object.defineProperty(globalThis, "document", {
      value: { createElement: () => canvas },
      configurable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: { scheduler: { yield: async () => {} } },
      configurable: true,
    });
    try {
      const game = new Game();
      const colliderCount = game.obstacles.length;
      const scene = new T.Scene();
      const ground = new T.Scene();
      const campus = new Campus(ground, game, high);
      haiyunSouthCourt(campus);
      haiyunSouthPaving(campus);
      const outlines: Outline[] = ground.userData.pavedAreas;
      expect(outlines.length).toBeGreaterThan(2);
      scene.userData.haiyunPaths = outlines;
      const seeded = planting({ data, rgba, width, height }, high, outlines);
      let step = seeded.next();
      while (!step.done) step = seeded.next();
      const { centres, traits, count } = step.value;
      step.value.atlas.dispose();
      step.value.image.dispose();

      const forest = await aerialForest(scene, game, high, () => true);
      expect(forest?.count).toBe(count);
      expect(count).toBeGreaterThan(6);
      expect(scene.children).toHaveLength(1);
      const mesh = scene.children[0] as T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
      const sites = mesh.geometry.getAttribute("site");
      const planted = mesh.geometry.getAttribute("traits");
      expect(mesh.geometry.instanceCount).toBe(count);
      // The buffered mask removes stems at the court and path seams. Keep
      // the original random stream for every tree on unmodified lots.
      const all = planting({ data, rgba, width, height }, high);
      let scan = all.next();
      while (!scan.done) scan = all.next();
      const initial = scan.value;
      expect(initial.count).toBeGreaterThan(count);
      let retained = 0;
      for (let j = 0; j < initial.count; j++) {
        const x = initial.centres[j * 4]!,
          z = initial.centres[j * 4 + 2]!;
        const blocked = outlines.some(
          (p) =>
            inside(p, x, z) ||
            p.some((v, i) => distanceToSegment(x, z, v, p[(i + 1) % p.length]!) < 0.85),
        );
        if (blocked) continue;
        expect(centres.slice(retained * 4, retained * 4 + 4)).toEqual(
          initial.centres.slice(j * 4, j * 4 + 4),
        );
        expect(traits.slice(retained * 2, retained * 2 + 2)).toEqual(
          initial.traits.slice(j * 2, j * 2 + 2),
        );
        retained++;
      }
      expect(retained).toBe(count);
      initial.image.dispose();
      initial.atlas.dispose();
      expect(mesh.geometry.index!.count).toBe(6);
      expect(mesh.geometry.getAttribute("position").count).toBe(4);
      expect(sites.array).toEqual(centres);
      expect(planted.itemSize).toBe(3);
      for (let i = 0; i < count; i++) {
        expect(planted.getX(i)).toBe(traits[i * 2]!);
        expect(planted.getY(i)).toBe(traits[i * 2 + 1]!);
        expect(planted.getZ(i)).toBeCloseTo(terrainHeight(sites.getX(i), sites.getZ(i)), 4);
      }
      expect(Object.values(mesh.material.uniforms)).not.toContain(overviewShade.siteWeight);
      expect(mesh.material.vertexShader).toContain("cameraPosition.xz-site.xz");
      expect(mesh.material.vertexShader).not.toContain("cameraPosition.y");
      const camera = new T.PerspectiveCamera();
      camera.rotation.set(-0.40478, -4.372374, 0, "YXZ");
      const record = [70, 61, 55, 49, 44, 10, 44, 49, 55, 61, 70];
      const shade: number[] = [];
      for (let run = 0; run < 3; run++) {
        for (const y of record) {
          camera.position.set(1228, y, 598.75);
          forest!.update(camera);
          expect(mesh.visible).toBe(true);
          expect(mesh.geometry.instanceCount).toBe(count);
          shade.push(overviewShade.siteWeight.value);
        }
      }
      expect(shade[0]).toBeGreaterThan(shade[1]!);
      expect(shade[5]).toBe(0);
      expect(overviewShade.siteContact.value).toBeGreaterThan(0);
      expect(shade[4]).toBe(shade[6]!);
      expect(sites.array).toEqual(centres);
      expect(game.obstacles).toHaveLength(colliderCount);
      mesh.geometry.dispose();
      mesh.material.uniforms.atlas!.value.dispose();
      mesh.material.dispose();
    } finally {
      if (overviewShade.siteMap.value !== previousMap) overviewShade.siteMap.value?.dispose();
      overviewShade.siteContact.value = previousContact;
      overviewShade.siteMap.value = previousMap;
      overviewShade.siteWeight.value = previousShade;
      globals.forEach((key, i) => {
        const value = previous[i];
        if (value) Object.defineProperty(globalThis, key, value);
        else Reflect.deleteProperty(globalThis, key);
      });
    }
  });
}
