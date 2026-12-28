import { expect, spyOn, test } from "bun:test";
import { Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Scene, Vector3 } from "three";
import { apartmentLettering } from "../src/pages/home/apartment-portal";
import { Campus } from "../src/pages/home/campus";
import { eastCampus } from "../src/pages/home/east-campus";
import { apartmentHall } from "../src/pages/home/east-plan";
import { Game } from "../src/pages/home/game";
import { haiyunLanes } from "../src/pages/home/haiyun-tour";
import { terrainHeight } from "../src/pages/home/relief";

for (const high of [false, true]) {
  test(`both Haiyun frontage views frame the single traced roof inscription (${high ? "high" : "low"})`, () => {
    const scene = new Scene();
    const campus = new Campus(scene, new Game(), high);
    const placeSign = spyOn(campus, "sign");
    const district = eastCampus(campus);
    district.next();
    district.next();

    const calls = placeSign.mock.calls.filter((call) => call[9] === "HaiyunHall");
    expect(calls.map(([reading]) => reading)).toEqual(["厦大学生公寓"]);
    expect(calls[0]?.[10]?.rings.length).toBeGreaterThan(6);
    const mounts = scene.children.filter(({ name }) => name === "HaiyunHall");
    expect(mounts).toHaveLength(1);
    const sign = mounts[0]!;
    const { x, z, yaw } = apartmentHall;
    const { y, z: face, w } = apartmentLettering;
    expect(sign.position.x).toBeCloseTo(x + Math.sin(yaw) * face, 6);
    expect(sign.position.y).toBeCloseTo(terrainHeight(x, z) + y, 6);
    expect(sign.position.z).toBeCloseTo(z + Math.cos(yaw) * face, 6);
    expect(sign.rotation.y).toBeCloseTo(yaw, 6);

    const material = new MeshBasicMaterial();
    const frontage = [...campus.bins].flatMap(([geometry, pieces]) =>
      pieces
        .filter(({ matrix }) => Math.hypot(matrix.elements[12]! - x, matrix.elements[14]! - z) < 45)
        .map(({ matrix }) => {
          const mesh = new Mesh(geometry, material);
          mesh.matrixWorld.copy(matrix);
          return mesh;
        }),
    );
    const camera = new PerspectiveCamera(45, 1440 / 900, 0.12, 2400);
    const ray = new Raycaster();
    const normal = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    for (const [px, py, pz, tx, ty, tz, fov] of haiyunLanes.views.slice(0, 2)) {
      camera.fov = fov;
      camera.position.set(px, py, pz);
      camera.lookAt(tx, ty, tz);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      for (const u of [-w / 2, 0, w / 2]) {
        const point = sign.localToWorld(new Vector3(u, 0, 0));
        const screen = point.clone().project(camera);
        expect(Math.abs(screen.x)).toBeLessThan(1);
        expect(Math.abs(screen.y)).toBeLessThan(1);
        const direction = point.sub(camera.position);
        expect(direction.dot(normal)).toBeLessThan(0);
        ray.far = direction.length() - 0.04;
        ray.set(camera.position, direction.normalize());
        expect(ray.intersectObjects(frontage, false)).toHaveLength(0);
      }
    }
  });
}
