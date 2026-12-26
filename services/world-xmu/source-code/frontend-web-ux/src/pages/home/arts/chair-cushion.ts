import {
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type Object3D,
  type Scene,
} from "three";
import { frame } from "./axes";
import type { Chair } from "./chair-plan";

const lift = -0.122;
const hingeHeight = 0.355;
const hingeDistance = 0.0085;
const bracket = 0.078;

// A short offset bracket folds the pad around a horizontal pivot below
// its centre. The low closed profile leaves the back stitching visible.
// When down, the centre stays at the public seat address at 433 mm.
export function cushionPose(down: boolean) {
  const pitch = down ? -Math.PI / 2 : lift;
  return {
    y: hingeHeight + hingeDistance * Math.cos(pitch) - bracket * Math.sin(pitch),
    z: hingeDistance * (1 + Math.sin(pitch)) + bracket * Math.cos(pitch),
    pitch,
  };
}

function cushionMatrix(chair: Chair, down: boolean, scale: Vector3) {
  const pose = cushionPose(down);
  const position = frame(chair, 0, pose.z);
  return new Matrix4().compose(
    new Vector3(position.x, chair.y + pose.y, position.z),
    new Quaternion().setFromEuler(new Euler(pose.pitch, chair.yaw, 0, "YXZ")),
    scale,
  );
}

type Binding = { mesh: InstancedMesh; index: number; original: Matrix4 };
type Occupancy = {
  id: string;
  bindings: Binding[];
  attach: (event: { child: Object3D }) => void;
};
const occupied = new WeakMap<Scene, Occupancy>();

function bind(chair: Chair, root: Object3D, bindings: Binding[]) {
  const fold = cushionPose(false);
  const position = frame(chair, 0, fold.z);
  const closed = new Vector3(position.x, chair.y + fold.y, position.z);
  const matrix = new Matrix4();
  const worldPosition = new Vector3();
  root.traverse((node) => {
    if (
      !(node instanceof InstancedMesh) ||
      !node.geometry.userData.artsFoldingCushion ||
      bindings.some(({ mesh }) => mesh.instanceMatrix === node.instanceMatrix)
    )
      return;

    node.updateWorldMatrix(true, false);
    for (let index = 0; index < node.count; index++) {
      node.getMatrixAt(index, matrix);
      worldPosition.setFromMatrixPosition(matrix).applyMatrix4(node.matrixWorld);
      if (worldPosition.distanceToSquared(closed) > 0.000009) continue;
      const worldMatrix = new Matrix4().multiplyMatrices(node.matrixWorld, matrix);
      const opened = cushionMatrix(chair, true, new Vector3().setFromMatrixScale(worldMatrix));
      opened.premultiply(node.matrixWorld.clone().invert());
      bindings.push({ mesh: node, index, original: matrix.clone() });
      node.setMatrixAt(index, opened);
      node.instanceMatrix.needsUpdate = true;
      break;
    }
  });
}

export function setOccupied(scene: Scene, chair?: Chair): void {
  const previous = occupied.get(scene);
  if (previous && previous.id === chair?.id) return;
  if (previous) {
    scene.removeEventListener("childadded", previous.attach);
    for (const { mesh, index, original } of previous.bindings) {
      mesh.setMatrixAt(index, original);
      mesh.instanceMatrix.needsUpdate = true;
    }
    occupied.delete(scene);
  }
  if (!chair) return;

  const bindings: Binding[] = [];
  // Campus batches are attached at the scene root when a district arrives.
  // Distance proxies share the same transform buffer as the original pad.
  const attach = ({ child }: { child: Object3D }) => bind(chair, child, bindings);
  occupied.set(scene, { id: chair.id, bindings, attach });
  scene.addEventListener("childadded", attach);
  bind(chair, scene, bindings);
}
