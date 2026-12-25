// Test-only camera from the sealed 800 × 533 oblique. Use the native
// centre-of-projection in the full frame, including the lower margin.
import { Matrix4, PerspectiveCamera, Vector3 } from "three";
import frame from "../../../test/实景增补/S33-田径场树冠.json";

export function sportsPhoto() {
  const [a, d, distance, focal, x, y, roll] = frame.校准.参数 as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const [w, h] = frame.尺寸 as [number, number];
  const direction = a - frame.校准.场地旋转;
  const up = new Vector3(
    Math.sin(direction) * Math.sin(d),
    Math.cos(d),
    -Math.cos(direction) * Math.sin(d),
  );
  const right = new Vector3(Math.cos(direction), 0, Math.sin(direction));
  const back = right.clone().cross(up);
  const camera = new PerspectiveCamera(
    (360 / Math.PI) * Math.atan(h / (2 * focal)),
    w / h,
    0.12,
    1070,
  );
  camera.position
    .fromArray(frame.校准.中心)
    .addScaledVector(back, distance)
    .addScaledVector(right, ((w / 2 - x) * distance) / focal)
    .addScaledVector(up, ((y - h / 2) * distance) / focal);
  camera.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(right, up, back));
  camera.rotateZ(-roll);
  camera.updateMatrixWorld();
  return camera;
}

export function pixel(camera: PerspectiveCamera, x: number, y: number, z: number) {
  const v = new Vector3(x, y, z).project(camera);
  return [(1 + v.x) * 400, (1 - v.y) * 266.5] as const;
}
