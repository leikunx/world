import {
  BoxGeometry,
  Group,
  InstancedMesh,
  LOD,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Scene,
} from "three";
import { cube } from "./campus";
import { haiyunCounter } from "./haiyun-table";
import { createNanguangTray } from "./nanguang-tray";
import { signMaterial } from "./signs";

const portions = { rice: "大众菜", noodle: "面食" } as const;

export function createHaiyunTray(scene: Pick<Scene, "add">, meal: keyof typeof portions) {
  const { mesh, portion } = createNanguangTray(scene, portions[meal]);
  mesh.name = "Haiyun · meal tray";
  return {
    mesh,
    portion(next: keyof typeof portions, eaten: boolean) {
      portion(portions[next], eaten);
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}

export function addHaiyunOrderWindow(scene: Scene) {
  const name = "Haiyun · simulated order window";
  if (scene.userData.recordLot || scene.userData.localSurvey || scene.getObjectByName(name)) return;

  // The serving counter in the first hall faces the aisle to its south.
  // Set the display on the existing ledge, clear of the kitchen partition.
  const { x, y, z } = haiyunCounter.surface;
  const window = new LOD();
  window.name = name;
  window.position.set(x, y, z);
  const details = new Group();
  window.addLevel(details, 0);
  window.addLevel(new Group(), 34, 0.1);

  const base = new Mesh(
    new BoxGeometry(1.08, 0.026, 0.15),
    new MeshBasicMaterial({ color: "#344640" }),
  );
  base.position.y = 0.013;
  const label = new Mesh(
    new PlaneGeometry(1.04, 0.29),
    signMaterial("游戏点餐", 1.04, 0.29, "#e6e7d9", "#23473b", false),
  );
  label.name = "游戏点餐";
  label.position.set(0, 0.164, 0.017);
  label.rotation.x = -0.23;
  details.add(base, label);

  const dish = [
    [0, 0.009, 0, 0.43, 0.018, 0.32],
    [-0.209, 0.024, 0, 0.012, 0.012, 0.32],
    [0.209, 0.024, 0, 0.012, 0.012, 0.32],
    [0, 0.024, -0.154, 0.406, 0.012, 0.012],
    [0, 0.024, 0.154, 0.406, 0.012, 0.012],
  ] as const;
  const tray = new InstancedMesh(cube, new MeshBasicMaterial({ color: "#68776b" }), dish.length);
  tray.name = "Haiyun · counter display tray";
  tray.position.x = 0.81;
  const matrix = new Matrix4();
  for (const [index, [x, y, z, width, height, depth]] of dish.entries()) {
    matrix.makeScale(width, height, depth).setPosition(x, y, z);
    tray.setMatrixAt(index, matrix);
  }
  details.add(tray);
  scene.add(window);
}
