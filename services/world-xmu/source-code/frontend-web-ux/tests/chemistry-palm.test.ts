import { expect, test } from "bun:test";
import * as T from "three";
import { Campus } from "../src/pages/home/campus";
import { chemistryPalmFrond } from "../src/pages/home/chemistry-palm";
import { chemistrySite } from "../src/pages/home/chemistry-site";
import { distantShapes } from "../src/pages/home/detail-shapes";
import { distanceDetail } from "../src/pages/home/distance-detail";
import { Game } from "../src/pages/home/game";
import { canopy, flowers, leaf } from "../src/pages/home/plants";

for (const high of [false, true]) {
  test(`060 changes only the six palm crowns and reuses the original distant frond (${high})`, () => {
    const scene = new T.Scene();
    const campus = new Campus(scene, new Game(), high);
    chemistrySite(campus);
    const survey = new Campus(new T.Scene(), new Game(), high);
    survey.scene.userData.localSurvey = true;
    chemistrySite(survey);

    const shape = chemistryPalmFrond();
    const instances = campus.bins.get(shape)!;
    const count = high ? 78 : 54;
    expect(survey.bins.get(leaf)).toEqual(instances);
    expect(instances).toHaveLength(count);
    expect(campus.bins.get(leaf)).toBeUndefined();
    const trunks = new Set<string>();
    for (const { matrix } of instances) {
      const x = matrix.elements[12]!,
        z = matrix.elements[14]!;
      trunks.add(`${x},${z}`);
      expect(campus.game.solid(x, z, 0.25)).toBe(true);
    }
    expect(trunks.size).toBe(6);

    const triangles = shape.index!.count / 3;
    expect(triangles).toBeLessThanOrEqual(504);
    expect(triangles * count).toBeLessThan(40_000);
    leaf.computeBoundingBox();
    const previousBounds = leaf.boundingBox!.clone();
    const sway = previousBounds.max.z ** 2 * 0.009;
    previousBounds.min.y -= sway;
    previousBounds.max.y += sway;
    expect(previousBounds.containsBox(shape.boundingBox!)).toBe(true);

    const placeholder = new T.MeshLambertMaterial();
    campus.flush(
      new Map([
        [canopy, placeholder],
        [flowers, placeholder],
      ]),
    );
    const batches = scene.children.filter(
      (child): child is T.InstancedMesh =>
        child instanceof T.InstancedMesh && child.geometry === shape,
    );
    expect(batches.reduce((n, mesh) => n + mesh.count, 0)).toBe(count);
    expect(batches.every((mesh) => mesh.castShadow && mesh.receiveShadow)).toBe(true);
    const farShape = distantShapes.get(shape)!;
    expect(farShape.index!.count / 3).toBe(48);
    const detail = distanceDetail();
    for (const mesh of batches) detail.add(mesh);
    const camera = new T.PerspectiveCamera(55, 1.69, 0.1, 1600);
    camera.position.set(-1047, 10, -385);
    detail.update(camera, 568);
    expect(
      scene.children.some((mesh) => mesh instanceof T.InstancedMesh && mesh.geometry === farShape),
    ).toBe(false);
    camera.position.x -= 600;
    detail.update(camera, 568);
    expect(batches.every((mesh) => !mesh.visible)).toBe(true);
    for (const mesh of batches) {
      const proxy = scene.children.find(
        (child): child is T.InstancedMesh =>
          child instanceof T.InstancedMesh &&
          child.geometry === farShape &&
          child.instanceMatrix === mesh.instanceMatrix,
      );
      expect(proxy?.visible).toBe(true);
      expect(proxy?.instanceColor).toBe(mesh.instanceColor);
    }
    camera.position.x += 600;
    detail.update(camera, 568);
    expect(batches.every((mesh) => mesh.visible)).toBe(true);
  });
}
